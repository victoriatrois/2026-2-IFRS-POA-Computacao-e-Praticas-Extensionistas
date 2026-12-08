package ifrs.edu.avaliacao_mnr.controller;

import ifrs.edu.avaliacao_mnr.enums.EventStatus;
import ifrs.edu.avaliacao_mnr.enums.Role;
import ifrs.edu.avaliacao_mnr.model.Event;
import ifrs.edu.avaliacao_mnr.model.Project;
import ifrs.edu.avaliacao_mnr.model.ProjectEvaluatorAssignment;
import ifrs.edu.avaliacao_mnr.model.User;
import ifrs.edu.avaliacao_mnr.repository.EventRepository;
import ifrs.edu.avaliacao_mnr.repository.ProjectEvaluatorAssignmentRepository;
import ifrs.edu.avaliacao_mnr.repository.ProjectRepository;
import ifrs.edu.avaliacao_mnr.repository.UserRepository;
import ifrs.edu.avaliacao_mnr.security.AuthenticatedUser;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
@Transactional
class EvaluatorProjectPostgresTest {
    @Autowired MockMvc mvc;
    @Autowired EventRepository events;
    @Autowired ProjectRepository projects;
    @Autowired ProjectEvaluatorAssignmentRepository assignments;
    @Autowired UserRepository users;

    @Test
    void listsProjectsWithAndWithoutOptionalFilters() throws Exception {
        Event event = events.save(new Event("Test event", null, LocalDate.of(2026, 12, 7), EventStatus.OPEN));
        User evaluator = new User();
        evaluator.setName("Test");
        evaluator.setSurname("Evaluator");
        evaluator.setEmail("evaluator@example.com");
        evaluator.setCpf("12345678901");
        evaluator.setPasswordHash("test-hash");
        evaluator.setRole(Role.EVALUATOR);
        evaluator = users.save(evaluator);

        Project project = new Project();
        project.setEvent(event);
        project.setName("Science Project");
        project.setLevel("N1");
        project = projects.save(project);
        ProjectEvaluatorAssignment assignment = new ProjectEvaluatorAssignment();
        assignment.setProject(project);
        assignment.setEvaluator(evaluator);
        assignments.saveAndFlush(assignment);

        AuthenticatedUser principal = new AuthenticatedUser(evaluator);
        mvc.perform(get("/api/events/{eventId}/evaluator/projects", event.getId())
                        .param("page", "0").param("size", "200").with(user(principal)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.totals.assigned").value(1));

        mvc.perform(get("/api/events/{eventId}/evaluator/projects", event.getId())
                        .param("search", "sCiEnCe").param("level", "N1").param("status", "PENDING")
                        .with(user(principal)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.totals.assigned").value(1));

        mvc.perform(get("/api/events/{eventId}/evaluator/projects", event.getId())
                        .param("search", "other").with(user(principal)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(0))
                .andExpect(jsonPath("$.totals.assigned").value(1));
    }
}
