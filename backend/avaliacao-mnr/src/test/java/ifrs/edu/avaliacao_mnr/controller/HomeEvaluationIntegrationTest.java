package ifrs.edu.avaliacao_mnr.controller;

import ifrs.edu.avaliacao_mnr.enums.EvaluationStatus;
import ifrs.edu.avaliacao_mnr.enums.EventStatus;
import ifrs.edu.avaliacao_mnr.enums.Role;
import ifrs.edu.avaliacao_mnr.enums.TriageStatus;
import ifrs.edu.avaliacao_mnr.model.Evaluation;
import ifrs.edu.avaliacao_mnr.model.Event;
import ifrs.edu.avaliacao_mnr.model.Project;
import ifrs.edu.avaliacao_mnr.model.ProjectEvaluatorAssignment;
import ifrs.edu.avaliacao_mnr.model.User;
import ifrs.edu.avaliacao_mnr.repository.EvaluationRepository;
import ifrs.edu.avaliacao_mnr.repository.EventRepository;
import ifrs.edu.avaliacao_mnr.repository.ProjectEvaluatorAssignmentRepository;
import ifrs.edu.avaliacao_mnr.repository.ProjectRepository;
import ifrs.edu.avaliacao_mnr.repository.UserRepository;
import ifrs.edu.avaliacao_mnr.security.AuthenticatedUser;
import ifrs.edu.avaliacao_mnr.service.EventService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.http.MediaType;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DirtiesContext(classMode = DirtiesContext.ClassMode.BEFORE_EACH_TEST_METHOD)
class HomeEvaluationIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired EventRepository events;
    @Autowired ProjectRepository projects;
    @Autowired ProjectEvaluatorAssignmentRepository assignments;
    @Autowired EvaluationRepository evaluations;
    @Autowired UserRepository users;
    @Autowired EventService service;
    Event event;

    @BeforeEach
    void setUp() {
        event = new Event("Edição", null, LocalDate.of(2026, 9, 10), EventStatus.OPEN);
        event.setTriageStatus(TriageStatus.COMPLETED);
        event.setEvaluationStartAt(OffsetDateTime.now().minusMinutes(1));
        event = events.save(event);
    }

    @Test
    void distributesOnlyUnassignedAndPersistsAdminOnlyNoticeUntilDismissed() throws Exception {
        User first = createUser("a", Role.ADMIN, true);
        User second = createUser("b", Role.ADMIN, true);
        User inactive = createUser("c", Role.ADMIN, false);
        User evaluator = createUser("d", Role.EVALUATOR, true);
        Project alreadyAssigned = project("Assigned", false);
        Project review = project("Review", true);
        Project unassigned = project("Unassigned", false);
        assign(alreadyAssigned, evaluator);

        mvc.perform(get("/api/events/edition").with(user("admin").roles("ADMIN").authorities(
                        () -> "ROLE_ADMIN", () -> "EVENT_READ")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.phase").value("EVALUATION"))
                .andExpect(jsonPath("$.priorityActions[0]").value("REVIEW_TRIAGE"))
                .andExpect(jsonPath("$.homeSections[0]").value("TRIAGE"))
                .andExpect(jsonPath("$.homeSections[1]").value("EVALUATIONS"))
                .andExpect(jsonPath("$.counts.pendingTriage").value(1))
                .andExpect(jsonPath("$.counts.unassignedProjects").value(0))
                .andExpect(jsonPath("$.counts.pendingEvaluations").value(3))
                .andExpect(jsonPath("$.automaticAssignmentNotice.type").value("PROJECTS_AUTO_ASSIGNED"))
                .andExpect(jsonPath("$.automaticAssignmentNotice.eventId").value(event.getId()))
                .andExpect(jsonPath("$.automaticAssignmentNotice.projectCount").value(2));

        assertEquals(3, assignments.countByProjectEventId(event.getId()));
        assertTrue(assignments.findByProjectIdAndEvaluatorId(alreadyAssigned.getId(), evaluator.getId()).isPresent());
        assertTrue(assignments.findByProjectIdAndEvaluatorId(review.getId(), inactive.getId()).isEmpty());
        assertTrue(assignments.findByProjectIdAndEvaluatorId(unassigned.getId(), inactive.getId()).isEmpty());
        assertEquals(1, assignments.findForEvaluator(event.getId(), first.getId(), null, null, null,
                org.springframework.data.domain.Pageable.unpaged()).getTotalElements());
        assertEquals(1, assignments.findForEvaluator(event.getId(), second.getId(), null, null, null,
                org.springframework.data.domain.Pageable.unpaged()).getTotalElements());
        ProjectEvaluatorAssignment adminAssignment = assignments.findForEvaluator(event.getId(), first.getId(),
                null, null, null, org.springframework.data.domain.Pageable.unpaged()).getContent().get(0);
        mvc.perform(get("/api/events/{id}/evaluator/projects", event.getId())
                        .with(user(new AuthenticatedUser(first))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1));
        mvc.perform(post("/api/evaluations").with(user(new AuthenticatedUser(first)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"assignment\":{\"id\":" + adminAssignment.getId() + "},\"status\":\"IN_PROGRESS\"}"))
                .andExpect(status().isOk());

        mvc.perform(get("/api/events/edition").with(user("evaluator").roles("EVALUATOR").authorities(
                        () -> "ROLE_EVALUATOR", () -> "EVENT_READ")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.automaticAssignmentNotice").doesNotExist());
        mvc.perform(delete("/api/events/{id}/automatic-assignment-notice", event.getId())
                        .with(user("evaluator").roles("EVALUATOR").authorities(
                                () -> "ROLE_EVALUATOR", () -> "EVENT_MANAGE")))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/events/edition").with(user("admin").authorities(
                        () -> "ROLE_ADMIN", () -> "EVENT_READ")))
                .andExpect(jsonPath("$.automaticAssignmentNotice.projectCount").value(2));
        mvc.perform(delete("/api/events/{id}/automatic-assignment-notice", event.getId())
                        .with(user("admin").authorities(() -> "ROLE_ADMIN", () -> "EVENT_MANAGE")))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/events/edition").with(user("other-admin").authorities(
                        () -> "ROLE_ADMIN", () -> "EVENT_READ")))
                .andExpect(jsonPath("$.automaticAssignmentNotice").doesNotExist());
        assertEquals(3, assignments.countByProjectEventId(event.getId()));
    }

    @Test
    void submittedAssignmentsCompleteEvaluationButNoAssignmentsDoNot() {
        assertEquals("EVALUATION", service.listEditionPhaseData(true).phase().name());
        User evaluator = createUser("e", Role.EVALUATOR, true);
        ProjectEvaluatorAssignment assignment = assign(project("Project", false), evaluator);
        Evaluation evaluation = new Evaluation();
        evaluation.setAssignment(assignment);
        evaluation.setEvaluator(evaluator);
        evaluation.setStatus(EvaluationStatus.IN_PROGRESS);
        evaluation = evaluations.save(evaluation);
        assertEquals("EVALUATION", service.listEditionPhaseData(true).phase().name());
        evaluation.setStatus(EvaluationStatus.SUBMITTED);
        evaluations.save(evaluation);
        var complete = service.listEditionPhaseData(true);
        assertEquals("EVALUATION_COMPLETE", complete.phase().name());
        assertEquals(java.util.List.of(ifrs.edu.avaliacao_mnr.enums.PriorityAction.EXPORT_RESULTS,
                ifrs.edu.avaliacao_mnr.enums.PriorityAction.SEND_FEEDBACK_TO_PARTICIPANTS), complete.priorityActions());
        assertEquals(java.util.List.of(ifrs.edu.avaliacao_mnr.enums.HomeSection.RESULTS), complete.homeSections());
        project("Unassigned after start", false);
        assertEquals("EVALUATION", service.listEditionPhaseData(true).phase().name());
    }

    @Test
    void missingActiveAdministratorsRollsBackDistribution() {
        project("Project", false);
        createUser("inactive", Role.ADMIN, false);
        assertThrows(IllegalStateException.class, () -> service.listEditionPhaseData(true));
        assertEquals(0, assignments.countByProjectEventId(event.getId()));
        assertNull(events.findById(event.getId()).orElseThrow().getAutoAssignedProjectCount());
    }

    @Test
    void futureStartDoesNotDistributeProjects() {
        event.setEvaluationStartAt(OffsetDateTime.now().plusDays(1));
        events.save(event);
        createUser("admin", Role.ADMIN, true);
        project("Project", false);
        var result = service.listEditionPhaseData(true);
        assertEquals("TRIAGE", result.phase().name());
        assertNull(result.automaticAssignmentNotice());
        assertEquals(0, assignments.countByProjectEventId(event.getId()));
        assertNull(events.findById(event.getId()).orElseThrow().getAutoAssignedProjectCount());
    }

    @Test
    void countsOnlySelectedEditionAndPendingAssignments() throws Exception {
        event.setEvaluationStartAt(OffsetDateTime.now().plusDays(1));
        events.save(event);
        User first = createUser("first", Role.EVALUATOR, true);
        User second = createUser("second", Role.EVALUATOR, true);
        User third = createUser("third", Role.EVALUATOR, true);
        Project reviewed = project("In review", true);
        project("Unassigned", false);
        ProjectEvaluatorAssignment pending = assign(reviewed, first);
        ProjectEvaluatorAssignment inProgress = assign(reviewed, second);
        ProjectEvaluatorAssignment submitted = assign(reviewed, third);
        Evaluation evaluation = new Evaluation();
        evaluation.setAssignment(inProgress);
        evaluation.setEvaluator(second);
        evaluation.setStatus(EvaluationStatus.IN_PROGRESS);
        evaluations.save(evaluation);
        Evaluation completed = new Evaluation();
        completed.setAssignment(submitted);
        completed.setEvaluator(third);
        completed.setStatus(EvaluationStatus.SUBMITTED);
        evaluations.save(completed);

        Event previous = events.save(new Event("Anterior", null, LocalDate.of(2025, 1, 1), EventStatus.CLOSED));
        Project other = new Project();
        other.setEvent(previous);
        other.setName("Outra edição");
        other.setMarkedForReview(true);
        projects.save(other);

        mvc.perform(get("/api/events/edition").with(user("admin").authorities(() -> "EVENT_READ")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.phase").value("TRIAGE"))
                .andExpect(jsonPath("$.priorityActions[0]").value("REVIEW_TRIAGE"))
                .andExpect(jsonPath("$.priorityActions[1]").value("ASSIGN_EVALUATORS_TO_PROJECT"))
                .andExpect(jsonPath("$.counts.pendingTriage").value(1))
                .andExpect(jsonPath("$.counts.unassignedProjects").value(1))
                .andExpect(jsonPath("$.counts.pendingEvaluations").value(2));

        assignments.delete(pending);
        reviewed.setMarkedForReview(false);
        projects.save(reviewed);
        mvc.perform(get("/api/events/edition").with(user("admin").authorities(() -> "EVENT_READ")))
                .andExpect(jsonPath("$.counts.pendingEvaluations").value(1))
                .andExpect(jsonPath("$.counts.pendingTriage").value(0));
    }

    @Test
    void betweenEventsCountsReferToLatestClosedEdition() throws Exception {
        event.setStatus(EventStatus.CLOSED);
        events.save(event);
        project("Unassigned", true);
        Event older = events.save(new Event("Anterior", null, LocalDate.of(2025, 1, 1), EventStatus.CLOSED));
        Project previous = new Project();
        previous.setEvent(older);
        previous.setName("Outra edição");
        previous.setMarkedForReview(true);
        projects.save(previous);
        mvc.perform(get("/api/events/edition").with(user("admin").authorities(() -> "EVENT_READ")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.phase").value("BETWEEN_EVENTS"))
                .andExpect(jsonPath("$.counts.pendingTriage").value(1))
                .andExpect(jsonPath("$.counts.unassignedProjects").value(1))
                .andExpect(jsonPath("$.counts.pendingEvaluations").value(0));
    }

    @Test
    void concurrentHomeRequestsDistributeOnlyOnce() throws Exception {
        createUser("admin", Role.ADMIN, true);
        project("Project", false);
        CountDownLatch start = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var first = executor.submit(() -> { start.await(); return service.listEditionPhaseData(true); });
            var second = executor.submit(() -> { start.await(); return service.listEditionPhaseData(true); });
            start.countDown();
            assertEquals(1, first.get(10, TimeUnit.SECONDS).automaticAssignmentNotice().projectCount());
            assertEquals(1, second.get(10, TimeUnit.SECONDS).automaticAssignmentNotice().projectCount());
        }
        assertEquals(1, assignments.countByProjectEventId(event.getId()));
    }

    private User createUser(String suffix, Role role, boolean active) {
        User user = new User();
        user.setName(suffix);
        user.setSurname("Test");
        user.setEmail(suffix + "@example.com");
        user.setCpf(suffix);
        user.setPasswordHash("test");
        user.setRole(role);
        user.setActive(active);
        return users.save(user);
    }

    private Project project(String name, boolean review) {
        Project project = new Project();
        project.setEvent(event);
        project.setName(name);
        project.setMarkedForReview(review);
        return projects.save(project);
    }

    private ProjectEvaluatorAssignment assign(Project project, User user) {
        ProjectEvaluatorAssignment assignment = new ProjectEvaluatorAssignment();
        assignment.setProject(project);
        assignment.setEvaluator(user);
        return assignments.save(assignment);
    }
}
