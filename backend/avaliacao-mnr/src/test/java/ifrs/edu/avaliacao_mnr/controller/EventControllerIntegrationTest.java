package ifrs.edu.avaliacao_mnr.controller;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ifrs.edu.avaliacao_mnr.enums.EventStatus;
import ifrs.edu.avaliacao_mnr.enums.TriageStatus;
import ifrs.edu.avaliacao_mnr.model.Event;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import ifrs.edu.avaliacao_mnr.repository.EventRepository;

import jakarta.inject.Inject;

import java.time.LocalDate;
import java.time.OffsetDateTime;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DirtiesContext(classMode = DirtiesContext.ClassMode.BEFORE_CLASS)
@Transactional

public class EventControllerIntegrationTest {

    @Inject
    MockMvc mvc;

    @Inject EventRepository eventRepository;

    @BeforeEach
    void clearDatabase() {
        eventRepository.deleteAll();
    }

    @Test
    public void shouldReturnBetweenEventsWhenNoEditionExists() throws Exception{
        ResultActions response = mvc.perform(get("/api/events/edition")
            .with(user("ADMIN")
            .authorities(() -> "EVENT_READ")));

        response
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.phase", is("BETWEEN_EVENTS")))
        .andExpect(jsonPath("$.eventStatus", is(nullValue())))
        .andExpect(jsonPath("$.triageStatus", is(nullValue())))
        .andExpect(jsonPath("$.eventName", is(nullValue())))
        .andExpect(jsonPath("$.editionYear", is(nullValue())))
        .andExpect(jsonPath("$.counts.pendingTriage", is(0)))
        .andExpect(jsonPath("$.counts.unassignedProjects", is(0)))
        .andExpect(jsonPath("$.counts.pendingEvaluations", is(0)))
        .andExpect(jsonPath("$.importantDates.evaluationStartAt", is(nullValue())))
        .andExpect(jsonPath("$.priorityActions", contains("CREATE_NEXT_EVENT")))
        .andExpect(jsonPath("$.homeSections", contains("EVENT_SETUP")));

    }

    @Test
    public void shouldReturnBetweenEventsWithPreviousEdition()  throws Exception {
        eventRepository.save(new Event(
            "Rascunho futuro",
            null,
            LocalDate.of(2027, 9, 10),
            EventStatus.DRAFT));
        Event event = new Event(
            "Mostra Nacional de Robótica",
            "I'm an event :)",
            LocalDate.of(2025, 9, 10),
            EventStatus.CLOSED);
        event.setEvaluationStartAt(OffsetDateTime.parse("2025-09-10T09:30:00-03:00"));
        eventRepository.save(event);
        eventRepository.save(new Event(
            "Edição fechada mais antiga",
            null,
            LocalDate.of(2024, 9, 10),
            EventStatus.CLOSED));

        ResultActions response = mvc.perform(get("/api/events/edition")
            .with(user("ADMIN")
                .authorities(() -> "EVENT_READ")));

        response
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.phase", is("BETWEEN_EVENTS")))
            .andExpect(jsonPath("$.eventStatus", is("CLOSED")))
            .andExpect(jsonPath("$.eventName", is("Mostra Nacional de Robótica")))
            .andExpect(jsonPath("$.editionYear", is(2025)))
            .andExpect(jsonPath("$.priorityActions", contains("CREATE_NEXT_EVENT", "EXPORT_RESULTS")))
            .andExpect(jsonPath("$.homeSections", contains("EVENT_SETUP", "RESULTS")));
        String timestamp = com.jayway.jsonpath.JsonPath.read(
                response.andReturn().getResponse().getContentAsString(), "$.importantDates.evaluationStartAt");
        assertEquals(OffsetDateTime.parse("2025-09-10T09:30:00-03:00").toInstant(),
                OffsetDateTime.parse(timestamp).toInstant());
    }

    @Test
    public void shouldReturnSetupForUnfinishedOrFailedTriageAndTriageWhenComplete() throws Exception {
        Event event = eventRepository.save(new Event("Edição atual", null, LocalDate.of(2026, 9, 10), EventStatus.OPEN));
        for (TriageStatus triageStatus : TriageStatus.values()) {
            event.setTriageStatus(triageStatus);
            eventRepository.saveAndFlush(event);
            mvc.perform(get("/api/events/edition")
                    .with(user("ADMIN").authorities(() -> "EVENT_READ")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.phase", is(triageStatus == TriageStatus.COMPLETED ? "TRIAGE" : "SETUP")))
                .andExpect(jsonPath("$.triageStatus", is(triageStatus.name())))
                .andExpect(jsonPath("$.homeSections", triageStatus == TriageStatus.COMPLETED
                        ? contains("TRIAGE", "EVALUATOR_ASSIGNMENTS")
                        : contains("EVENT_SETUP", "EVALUATOR_ASSIGNMENTS")));
            if (triageStatus != TriageStatus.COMPLETED) {
                mvc.perform(get("/api/events/edition").with(user("ADMIN").authorities(() -> "EVENT_READ")))
                        .andExpect(jsonPath("$.priorityActions",
                                contains("CONFIRM_EVALUATION_CRITERIA", "GENERATE_EVALUATOR_INVITE")));
            }
        }
    }

    @Test
    public void shouldReturnSetupWhenTriageFailedEvenAfterScheduledStart() throws Exception {
        Event event = new Event("Edição atual", null, LocalDate.of(2026, 9, 10), EventStatus.OPEN);
        event.setTriageStatus(TriageStatus.FAILED);
        event.setEvaluationStartAt(OffsetDateTime.now().minusDays(1));
        eventRepository.save(event);

        mvc.perform(get("/api/events/edition").with(user("ADMIN").authorities(() -> "EVENT_READ")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.phase", is("SETUP")))
                .andExpect(jsonPath("$.triageStatus", is("FAILED")));
    }

}
