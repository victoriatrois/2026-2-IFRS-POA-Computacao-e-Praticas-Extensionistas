package ifrs.edu.avaliacao_mnr.controller;

import ifrs.edu.avaliacao_mnr.enums.ValidationStatus;
import ifrs.edu.avaliacao_mnr.model.Event;
import ifrs.edu.avaliacao_mnr.model.Project;
import ifrs.edu.avaliacao_mnr.repository.EventRepository;
import ifrs.edu.avaliacao_mnr.repository.ProjectRepository;
import ifrs.edu.avaliacao_mnr.service.PdfPageValidationService;
import ifrs.edu.avaliacao_mnr.service.VideoAnalyzerService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.core.io.ClassPathResource;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.web.servlet.MockMvc;

import java.io.InputStream;
import java.time.OffsetDateTime;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ProjectControllerIntegrationTest {

        @Autowired
        private MockMvc mockMvc;

        @Autowired
        private EventRepository eventRepository;

        @Autowired
        private ProjectRepository projectRepository;

        @MockitoBean
        private PdfPageValidationService pdfPageValidationService;

        @MockitoBean
        private VideoAnalyzerService videoAnalyzerService;

        @BeforeEach
        void setUp() {
                projectRepository.deleteAll();
                eventRepository.deleteAll();
        }

        // #44: removed old /api/projects route; auth test now targets the new nested
        // route.
        @Test
        void shouldRejectProjectReadsWithoutAuthentication() throws Exception {
                mockMvc.perform(get("/api/events/{eventId}/projects", 1L))
                                .andExpect(status().isUnauthorized());
        }

        @Test
        void shouldForbidEvaluatorFromAccessingDashboardProjects() throws Exception {
                mockMvc.perform(get("/api/projects/dashboard")
                                .with(SecurityMockMvcRequestPostProcessors.user("evaluator")
                                        .roles("EVALUATOR")))
                                .andExpect(status().isForbidden());
}

        @Test
        void shouldImportProjectsFromInscricoesTesteCsvSuccessfully() throws Exception {
                when(pdfPageValidationService.getPdfPages(anyString())).thenReturn(2);
                when(pdfPageValidationService.validatePdfPages(anyString(), anyInt())).thenReturn(true);
                when(videoAnalyzerService.hasValidDuration(anyString())).thenReturn(true);

                InputStream csvStream = new ClassPathResource("inscricoes_teste.csv").getInputStream();
                byte[] csvBytes = csvStream.readAllBytes();

                MockMultipartFile file = new MockMultipartFile(
                                "file",
                                "inscricoes_teste.csv",
                                "text/csv",
                                csvBytes);

                mockMvc.perform(multipart("/api/projects/import")
                                .file(file)
                                .param("evaluationStartAt", "2090-09-10")
                                .with(SecurityMockMvcRequestPostProcessors.user("admin")
                                                .authorities(() -> "PROJECT_IMPORT", () -> "PROJECT_READ",
                                                                () -> "EVENT_READ")))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.eventName", is("Etapa Nacional")))
                                .andExpect(jsonPath("$.totalProcessed", greaterThan(0)))
                                .andExpect(jsonPath("$.totalCreated", greaterThan(0)))
                                .andExpect(jsonPath("$.projects", hasSize(greaterThan(0))))
                                .andExpect(jsonPath("$.projects[0].name", notNullValue()));

                assertEquals(1, eventRepository.count());

                Long eventId = eventRepository.findAll().get(0).getId();
                assertEquals(OffsetDateTime.parse("2090-09-10T00:00:00-03:00").toInstant(),
                        eventRepository.findById(eventId).orElseThrow().getEvaluationStartAt().toInstant());
                long projectCount = projectRepository.count();
                assertEquals(projectCount, projectRepository.findByEventId(eventId).size());

                // Test idempotency: re-running the same import should not duplicate projects
                mockMvc.perform(multipart("/api/projects/import")
                                .file(file)
                                .param("evaluationStartAt", "2090-10-11")
                                .with(SecurityMockMvcRequestPostProcessors.user("admin")
                                                .authorities(() -> "PROJECT_IMPORT", () -> "PROJECT_READ",
                                                                () -> "EVENT_READ")))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.totalCreated", is(0)))
                                .andExpect(jsonPath("$.totalUpdated", is((int) projectCount)));

                assertEquals(projectCount, projectRepository.count());
                assertEquals(OffsetDateTime.parse("2090-10-11T00:00:00-03:00").toInstant(),
                        eventRepository.findById(eventId).orElseThrow().getEvaluationStartAt().toInstant());

                mockMvc.perform(get("/api/events/edition")
                                .with(SecurityMockMvcRequestPostProcessors.user("admin")
                                                .authorities(() -> "EVENT_READ")))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.phase", is("TRIAGE")))
                                .andExpect(jsonPath("$.importantDates.evaluationStartAt", notNullValue()));

                // Listing is now nested by event and paginated: response is a Page object with
                // items in "content"
                mockMvc.perform(get("/api/events/{eventId}/projects?size=100", eventId)
                                .with(SecurityMockMvcRequestPostProcessors.user("admin")
                                                .authorities(() -> "PROJECT_IMPORT", () -> "PROJECT_READ",
                                                                () -> "EVENT_READ")))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.content", hasSize((int) projectCount)))
                                .andExpect(jsonPath("$.content[0].name", notNullValue()));

                mockMvc.perform(multipart("/api/projects/import").file(file)
                                .param("eventId", eventId.toString())
                                .param("evaluationStartAt", "2018-01-10")
                                .with(SecurityMockMvcRequestPostProcessors.user("admin")
                                                .authorities(() -> "PROJECT_IMPORT")))
                                .andExpect(status().isOk());
                assertEquals(OffsetDateTime.parse("2018-01-10T00:00:00-02:00").toInstant(),
                        eventRepository.findById(eventId).orElseThrow().getEvaluationStartAt().toInstant());

                mockMvc.perform(multipart("/api/projects/import").file(file)
                                .param("eventId", eventId.toString())
                                .with(SecurityMockMvcRequestPostProcessors.user("admin")
                                                .authorities(() -> "PROJECT_IMPORT")))
                                .andExpect(status().isOk());
                assertEquals(OffsetDateTime.parse("2018-01-10T00:00:00-02:00").toInstant(),
                        eventRepository.findById(eventId).orElseThrow().getEvaluationStartAt().toInstant());
        }

        @Test
        void shouldRejectMissingOrInvalidEvaluationStartForNewEvent() throws Exception {
                MockMultipartFile file = new MockMultipartFile("file", "projects.csv", "text/csv", new byte[]{1});
                mockMvc.perform(multipart("/api/projects/import").file(file)
                                .param("eventName", "Novo evento")
                                .with(SecurityMockMvcRequestPostProcessors.user("admin")
                                                .authorities(() -> "PROJECT_IMPORT")))
                                .andExpect(status().isBadRequest());
                for (String value : new String[]{"", "not-a-date", "2027-01-01T00:00", "2027-01-01T00:00Z", "2018-11-04"}) {
                        mockMvc.perform(multipart("/api/projects/import").file(file)
                                        .param("eventName", "Novo evento")
                                        .param("evaluationStartAt", value)
                                        .with(SecurityMockMvcRequestPostProcessors.user("admin")
                                                        .authorities(() -> "PROJECT_IMPORT")))
                                        .andExpect(status().isBadRequest());
                }
                assertEquals(0, eventRepository.count());
        }

        // Non-existent eventId returns 404, not an empty list
        @Test
        void shouldReturn404WhenEventDoesNotExistForProjectListing() throws Exception {
                mockMvc.perform(get("/api/events/{eventId}/projects", 999_999L)
                                .with(SecurityMockMvcRequestPostProcessors.user("admin")
                                                .authorities(() -> "PROJECT_READ", () -> "EVENT_READ")))
                                .andExpect(status().isNotFound());
        }

        // New GET /api/projects/{id} endpoint with non-existent id
        @Test
        void shouldReturn404WhenProjectDoesNotExist() throws Exception {
                mockMvc.perform(get("/api/projects/{id}", 999_999L)
                                .with(SecurityMockMvcRequestPostProcessors.user("admin")
                                                .authorities(() -> "PROJECT_READ", () -> "EVENT_READ")))
                                .andExpect(status().isNotFound());

        }

        @Test
        void shouldReturnPerStepValidationDetailsInProjectAndDashboardEndpoints() throws Exception {
                Event event = new Event();
                event.setName("MNR 2026");
                event.setDate(java.time.LocalDate.of(2026, 10, 15));
                event.setStatus(ifrs.edu.avaliacao_mnr.enums.EventStatus.OPEN);
                event = eventRepository.save(event);

                Project project = new Project();
                project.setEvent(event);
                project.setName("Projeto Reprovado");
                project.setLevel("N1");
                project.setPdfUrl("https://example.com/doc.pdf");
                project.setVideoUrl("https://youtu.be/abc12345678");
                project.setValidated(false);
                project.setMarkedForReview(true);
                project.setValidationStatus(ValidationStatus.REJECTED);
                project.setPdfValidationStatus(ValidationStatus.VALIDATED);
                project.setPdfValidationMessage("PDF aprovado (2 páginas).");
                project.setVideoValidationStatus(ValidationStatus.REJECTED);
                project.setVideoValidationMessage("Duração fora do limite de 3 a 5 minutos.");
                project = projectRepository.save(project);

                mockMvc.perform(get("/api/projects/{id}", project.getId())
                                .with(SecurityMockMvcRequestPostProcessors.user("admin")
                                                .authorities(() -> "PROJECT_READ")))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.validationStatus", is("REJECTED")))
                                .andExpect(jsonPath("$.pdfValidationStatus", is("VALIDATED")))
                                .andExpect(jsonPath("$.pdfValidationMessage", is("PDF aprovado (2 páginas).")))
                                .andExpect(jsonPath("$.videoValidationStatus", is("REJECTED")))
                                .andExpect(jsonPath("$.videoValidationMessage", is("Duração fora do limite de 3 a 5 minutos.")));

                mockMvc.perform(get("/api/projects/dashboard")
                                .with(SecurityMockMvcRequestPostProcessors.user("admin")
                                                .authorities(() -> "ROLE_ADMIN", () -> "PROJECT_READ")))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$[0].validationStatus", is("REJECTED")));
        }
}
