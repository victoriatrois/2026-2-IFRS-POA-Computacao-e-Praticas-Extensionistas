package ifrs.edu.avaliacao_mnr.service;

import ifrs.edu.avaliacao_mnr.dto.ProjectImportDTO;
import ifrs.edu.avaliacao_mnr.enums.EventStatus;
import ifrs.edu.avaliacao_mnr.enums.TriageStatus;
import ifrs.edu.avaliacao_mnr.model.Event;
import ifrs.edu.avaliacao_mnr.repository.EventRepository;
import ifrs.edu.avaliacao_mnr.repository.ProjectRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.hamcrest.Matchers.is;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class EventTriageIntegrationTest {
    @jakarta.inject.Inject EventRepository events;
    @jakarta.inject.Inject ProjectRepository projects;
    @jakarta.inject.Inject ProjectImportService imports;
    @jakarta.inject.Inject EventTriageService triage;
    @jakarta.inject.Inject JdbcTemplate jdbc;
    @jakarta.inject.Inject MockMvc mvc;
    @jakarta.inject.Inject PlatformTransactionManager transactionManager;
    @MockitoBean CsvParserService parser;

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private Event event;

    @BeforeEach
    void setUp() {
        projects.deleteAll();
        events.deleteAll();
        event = events.save(new Event("Edição", null, LocalDate.of(2026, 9, 10), EventStatus.OPEN));
    }

    @AfterEach
    void tearDown() {
        executor.shutdownNow();
    }

    @Test
    void processingIsVisibleAndConcurrentImportReturnsConflict() throws Exception {
        CountDownLatch entered = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        when(parser.parseCsv(any())).thenAnswer(invocation -> {
            entered.countDown();
            if (!release.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Test timed out");
            return List.of(project());
        });

        Future<?> first = executor.submit(() -> imports.importProjects(file(), event.getId(), null, null));
        try {
            assertTrue(entered.await(10, TimeUnit.SECONDS));
            assertEquals(TriageStatus.PROCESSING, events.findById(event.getId()).orElseThrow().getTriageStatus());
            mvc.perform(multipart("/api/projects/import").file(file())
                    .param("eventId", event.getId().toString())
                    .with(user("admin").authorities(() -> "PROJECT_IMPORT")))
                .andExpect(status().isConflict());
        } finally {
            release.countDown();
        }
        first.get(10, TimeUnit.SECONDS);
        assertEquals(TriageStatus.COMPLETED, events.findById(event.getId()).orElseThrow().getTriageStatus());
        assertEquals(1, projects.findByEventId(event.getId()).size());
        assertTrue(projects.findByEventId(event.getId()).get(0).isMarkedForReview());
    }

    @Test
    void failurePersistsAndAllowsRetry() {
        when(parser.parseCsv(any())).thenThrow(new IllegalArgumentException("Invalid CSV"))
                .thenReturn(List.of(project()));
        assertThrows(IllegalArgumentException.class, () -> imports.importProjects(file(), event.getId(), null, null));
        assertEquals(TriageStatus.FAILED, events.findById(event.getId()).orElseThrow().getTriageStatus());
        assertTrue(projects.findByEventId(event.getId()).isEmpty());
        imports.importProjects(file(), event.getId(), null, null);
        assertEquals(TriageStatus.COMPLETED, events.findById(event.getId()).orElseThrow().getTriageStatus());
    }

    @Test
    void failedReimportDoesNotChangeEvaluationStart() {
        OffsetDateTime original = OffsetDateTime.parse("2027-01-10T09:00:00-03:00");
        event.setEvaluationStartAt(original);
        events.saveAndFlush(event);
        when(parser.parseCsv(any())).thenThrow(new IllegalArgumentException("Invalid CSV"));

        assertThrows(IllegalArgumentException.class, () -> imports.importProjects(
                file(), event.getId(), null, LocalDate.parse("2027-02-10")));
        assertEquals(original.toInstant(), events.findById(event.getId()).orElseThrow().getEvaluationStartAt().toInstant());
    }

    @Test
    void expiredAttemptCannotCommitAfterAnotherAttemptStarts() throws Exception {
        CountDownLatch entered = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        when(parser.parseCsv(any())).thenAnswer(invocation -> {
            entered.countDown();
            if (!release.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Test timed out");
            return List.of(project());
        });
        Future<?> first = executor.submit(() -> imports.importProjects(file(), event.getId(), null, null));
        try {
            assertTrue(entered.await(10, TimeUnit.SECONDS));
            jdbc.update("update events set triage_heartbeat_at = ? where id = ?",
                    OffsetDateTime.now(ZoneOffset.UTC).minusMinutes(10).minusSeconds(1), event.getId());
            triage.expire();
            assertEquals(TriageStatus.FAILED, events.findById(event.getId()).orElseThrow().getTriageStatus());
            String nextAttempt = triage.begin(event.getId());
            release.countDown();
            ExecutionException failure = assertThrows(ExecutionException.class, () -> first.get(10, TimeUnit.SECONDS));
            assertInstanceOf(IllegalStateException.class, failure.getCause());
            assertTrue(projects.findByEventId(event.getId()).isEmpty());
            assertEquals(TriageStatus.PROCESSING, events.findById(event.getId()).orElseThrow().getTriageStatus());
            triage.complete(event.getId(), nextAttempt);
        } finally {
            release.countDown();
        }
    }

    @Test
    void freshHeartbeatPreventsExpiryAndSecondAttempt() {
        String attempt = triage.begin(event.getId());
        triage.expire();
        assertEquals(TriageStatus.PROCESSING, events.findById(event.getId()).orElseThrow().getTriageStatus());
        assertThrows(ResponseStatusException.class, () -> triage.begin(event.getId()));
        triage.complete(event.getId(), attempt);
    }

    @Test
    void homeExpiresAbandonedTriageAndReportsFailure() throws Exception {
        triage.begin(event.getId());
        jdbc.update("update events set triage_heartbeat_at = ? where id = ?",
                OffsetDateTime.now(ZoneOffset.UTC).minusMinutes(10).minusSeconds(1), event.getId());
        mvc.perform(get("/api/events/edition").with(user("admin").authorities(() -> "EVENT_READ")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.phase", is("SETUP")))
                .andExpect(jsonPath("$.triageStatus", is("FAILED")));
        assertEquals(TriageStatus.FAILED, events.findById(event.getId()).orElseThrow().getTriageStatus());
    }

    @Test
    void heartbeatOlderThanFiveMinutesRemainsValid() throws Exception {
        String attempt = triage.begin(event.getId());
        jdbc.update("update events set triage_heartbeat_at = ? where id = ?",
                OffsetDateTime.now(ZoneOffset.UTC).minusMinutes(6), event.getId());
        mvc.perform(get("/api/events/edition").with(user("admin").authorities(() -> "EVENT_READ")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.triageStatus", is("PROCESSING")));
        assertThrows(ResponseStatusException.class, () -> triage.begin(event.getId()));
        triage.complete(event.getId(), attempt);
        assertEquals(TriageStatus.COMPLETED, events.findById(event.getId()).orElseThrow().getTriageStatus());
    }

    @Test
    void startingNewImportExpiresHeartbeatOlderThanTenMinutes() {
        String oldAttempt = triage.begin(event.getId());
        jdbc.update("update events set triage_heartbeat_at = ? where id = ?",
                OffsetDateTime.now(ZoneOffset.UTC).minusMinutes(10).minusSeconds(1), event.getId());
        assertThrows(IllegalStateException.class, () -> triage.complete(event.getId(), oldAttempt));
        String newAttempt = triage.begin(event.getId());
        assertThrows(IllegalStateException.class, () -> triage.complete(event.getId(), oldAttempt));
        triage.complete(event.getId(), newAttempt);
    }

    @Test
    void expiryIncludesHeartbeatAtCutoff() {
        triage.begin(event.getId());
        OffsetDateTime cutoff = OffsetDateTime.parse("2026-01-01T00:00:00Z");
        jdbc.update("update events set triage_heartbeat_at = ? where id = ?", cutoff.plusNanos(1000000), event.getId());
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        int notExpired = tx.execute(status -> events.expireTriage(TriageStatus.PROCESSING, TriageStatus.FAILED, cutoff));
        assertEquals(0, notExpired);
        jdbc.update("update events set triage_heartbeat_at = ? where id = ?", cutoff, event.getId());
        int expired = tx.execute(status -> events.expireTriage(TriageStatus.PROCESSING, TriageStatus.FAILED, cutoff));
        assertEquals(1, expired);
        assertEquals(TriageStatus.FAILED, events.findById(event.getId()).orElseThrow().getTriageStatus());
    }

    @Test
    void expiredHeartbeatCannotRenewOrFinishBeforeExpiryIsMarked() {
        String attempt = triage.begin(event.getId());
        OffsetDateTime cutoff = OffsetDateTime.parse("2026-01-01T00:00:00Z");
        jdbc.update("update events set triage_heartbeat_at = ? where id = ?", cutoff, event.getId());
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        assertEquals(0, tx.execute(status -> events.heartbeatTriage(event.getId(), attempt, cutoff.plusMinutes(10),
                cutoff, TriageStatus.PROCESSING)).intValue());
        assertEquals(0, tx.execute(status -> events.finishTriage(event.getId(), attempt, TriageStatus.COMPLETED,
                cutoff, TriageStatus.PROCESSING)).intValue());
        jdbc.update("update events set triage_heartbeat_at = ? where id = ?", cutoff.plusNanos(1000000), event.getId());
        assertEquals(1, tx.execute(status -> events.heartbeatTriage(event.getId(), attempt, cutoff.plusMinutes(10),
                cutoff, TriageStatus.PROCESSING)).intValue());
        assertEquals(1, tx.execute(status -> events.finishTriage(event.getId(), attempt, TriageStatus.COMPLETED,
                cutoff, TriageStatus.PROCESSING)).intValue());
    }

    @Test
    void heartbeatRenewsLeaseDuringLongValidation() throws Exception {
        CountDownLatch entered = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        when(parser.parseCsv(any())).thenAnswer(invocation -> {
            entered.countDown();
            if (!release.await(45, TimeUnit.SECONDS)) throw new IllegalStateException("Test timed out");
            return List.of(project());
        });
        Future<?> first = executor.submit(() -> imports.importProjects(file(), event.getId(), null, null));
        try {
            assertTrue(entered.await(10, TimeUnit.SECONDS));
            OffsetDateTime oldHeartbeat = OffsetDateTime.now(ZoneOffset.UTC).minusMinutes(6);
            jdbc.update("update events set triage_heartbeat_at = ? where id = ?", oldHeartbeat, event.getId());
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(40);
            OffsetDateTime heartbeat;
            do {
                Thread.sleep(250);
                heartbeat = jdbc.queryForObject("select triage_heartbeat_at from events where id = ?",
                        OffsetDateTime.class, event.getId());
            } while (!heartbeat.isAfter(oldHeartbeat) && System.nanoTime() < deadline);
            assertTrue(heartbeat.isAfter(oldHeartbeat), "Heartbeat was not renewed");
            triage.expire();
            assertEquals(TriageStatus.PROCESSING, events.findById(event.getId()).orElseThrow().getTriageStatus());
        } finally {
            release.countDown();
        }
        first.get(10, TimeUnit.SECONDS);
        assertEquals(TriageStatus.COMPLETED, events.findById(event.getId()).orElseThrow().getTriageStatus());
    }

    @Test
    void failedProjectWriteRollsBackAllProjectsAndMarksTriageFailed() {
        ProjectImportDTO invalid = new ProjectImportDTO("Outro projeto", null, "n1", null, "Aluno",
                "123456789012345678901", null, null, true, false);
        when(parser.parseCsv(any())).thenReturn(List.of(project(), invalid));
        assertThrows(RuntimeException.class, () -> imports.importProjects(file(), event.getId(), null, null));
        assertTrue(projects.findByEventId(event.getId()).isEmpty());
        assertEquals(TriageStatus.FAILED, events.findById(event.getId()).orElseThrow().getTriageStatus());
    }

    private MockMultipartFile file() {
        return new MockMultipartFile("file", "projects.csv", "text/csv", "data".getBytes(StandardCharsets.UTF_8));
    }

    private ProjectImportDTO project() {
        return new ProjectImportDTO("Projeto", null, "n1", null, "Aluno", null, null, null, true, false);
    }
}
