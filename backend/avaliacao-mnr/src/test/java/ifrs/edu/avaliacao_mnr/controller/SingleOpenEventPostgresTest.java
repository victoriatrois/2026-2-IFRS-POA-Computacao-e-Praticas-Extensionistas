package ifrs.edu.avaliacao_mnr.controller;

import ifrs.edu.avaliacao_mnr.enums.EventStatus;
import ifrs.edu.avaliacao_mnr.model.Event;
import ifrs.edu.avaliacao_mnr.repository.EventRepository;
import ifrs.edu.avaliacao_mnr.service.EventService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.ScriptUtils;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;
import javax.sql.DataSource;
import java.sql.SQLException;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

// Set TEST_POSTGRES_URL only to an empty, disposable PostgreSQL database.
@EnabledIfEnvironmentVariable(named = "TEST_POSTGRES_URL", matches = ".+")
@SpringBootTest(properties = {
        "spring.datasource.url=${TEST_POSTGRES_URL}",
        "spring.datasource.username=${TEST_POSTGRES_USER}",
        "spring.datasource.password=${TEST_POSTGRES_PASSWORD:}",
        "spring.datasource.driver-class-name=org.postgresql.Driver",
        "spring.flyway.enabled=true",
        "spring.jpa.hibernate.ddl-auto=validate"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SingleOpenEventPostgresTest {
    @Autowired MockMvc mvc;
    @Autowired EventRepository events;
    @Autowired EventService service;
    @Autowired DataSource dataSource;

    @Test
    void migrationClosesOlderEventsAndEnforcesUniqueness() throws Exception {
        try (var connection = dataSource.getConnection()) {
            connection.setAutoCommit(false);
            try (var statement = connection.createStatement()) {
                statement.execute("CREATE TEMP TABLE events (id bigint PRIMARY KEY, date date NOT NULL, status varchar(50) NOT NULL)");
                statement.execute("INSERT INTO events VALUES (1,'2025-01-01','OPEN'), (2,'2026-01-01','OPEN'),"
                        + " (3,'2026-01-01','OPEN'), (4,'2028-01-01','DRAFT'), (5,'2027-01-01','CLOSED')");
                ScriptUtils.executeSqlScript(connection,
                        new ClassPathResource("db/migration/V14__enforce_single_open_event.sql"));
                try (var result = statement.executeQuery("SELECT id FROM events WHERE status = 'OPEN'")) {
                    org.junit.jupiter.api.Assertions.assertTrue(result.next());
                    assertEquals(3L, result.getLong(1));
                    org.junit.jupiter.api.Assertions.assertFalse(result.next());
                }
                assertThrows(SQLException.class,
                        () -> statement.execute("INSERT INTO events VALUES (6, '2029-01-01', 'OPEN')"));
            } finally {
                connection.rollback();
            }
        }
    }

    @Test
    void enforcesUniquenessForAllEndpointsAndConcurrentRequests() throws Exception {
        Event open = events.saveAndFlush(new Event("Aberta", null, LocalDate.of(2026, 1, 1), EventStatus.OPEN));
        Event draft = events.saveAndFlush(new Event("Rascunho", null, LocalDate.of(2027, 1, 1), EventStatus.DRAFT));
        String body = "{\"name\":\"Nova\",\"date\":\"2028-01-01\",\"status\":\"OPEN\"}";

        mvc.perform(post("/api/events").with(user("admin").authorities(() -> "EVENT_MANAGE"))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.error").value("event_already_open"));
        mvc.perform(put("/api/events/{id}", draft.getId())
                        .with(user("admin").authorities(() -> "EVENT_MANAGE"))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.error").value("event_already_open"));
        mvc.perform(multipart("/api/projects/import").file(
                        new MockMultipartFile("file", "projects.csv", "text/csv", new byte[]{1}))
                        .param("eventName", "Outra")
                        .param("evaluationStartAt", "2029-01-01")
                        .with(user("admin").authorities(() -> "PROJECT_IMPORT")))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.error").value("event_already_open"));
        assertEquals(1, events.findAllByStatus(EventStatus.OPEN).size());

        open.setStatus(EventStatus.CLOSED);
        events.saveAndFlush(open);
        CountDownLatch start = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var first = executor.submit(() -> tryCreate(start, "Concorrente 1"));
            var second = executor.submit(() -> tryCreate(start, "Concorrente 2"));
            start.countDown();
            assertEquals(1, (first.get(10, TimeUnit.SECONDS) ? 1 : 0)
                    + (second.get(10, TimeUnit.SECONDS) ? 1 : 0));
        }
        assertEquals(1, events.findAllByStatus(EventStatus.OPEN).size());
    }

    private boolean tryCreate(CountDownLatch start, String name) throws InterruptedException {
        start.await();
        try {
            service.createEvent(new Event(name, null, LocalDate.of(2029, 1, 1), EventStatus.OPEN));
            return true;
        } catch (RuntimeException exception) {
            assertInstanceOf(DataIntegrityViolationException.class, exception);
            return false;
        }
    }
}
