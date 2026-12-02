package ifrs.edu.avaliacao_mnr.controller;

import ifrs.edu.avaliacao_mnr.service.EventService;
import ifrs.edu.avaliacao_mnr.service.ProjectImportService;
import org.hibernate.exception.ConstraintViolationException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.sql.SQLException;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class OpenEventConflictIntegrationTest {
    @Autowired MockMvc mvc;
    @MockitoBean EventService eventService;
    @MockitoBean ProjectImportService importService;

    @Test
    void returnsConflictForCreationUpdateAndImport() throws Exception {
        DataIntegrityViolationException failure = new DataIntegrityViolationException("database failure",
                new ConstraintViolationException("constraint failed", new SQLException(), "ux_events_single_open"));
        when(eventService.createEvent(any())).thenThrow(failure);
        when(eventService.updateEvent(anyLong(), any())).thenThrow(failure);
        when(importService.importProjects(any(), isNull(), isNull(), isNull())).thenThrow(failure);

        mvc.perform(post("/api/events").with(user("admin").authorities(() -> "EVENT_MANAGE"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"OPEN\"}"))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.error").value("event_already_open"));
        mvc.perform(put("/api/events/1").with(user("admin").authorities(() -> "EVENT_MANAGE"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"OPEN\"}"))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.error").value("event_already_open"));
        mvc.perform(multipart("/api/projects/import")
                        .file(new MockMultipartFile("file", "projects.csv", "text/csv", new byte[]{1}))
                        .with(user("admin").authorities(() -> "PROJECT_IMPORT")))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.error").value("event_already_open"));
    }
}
