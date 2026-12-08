package ifrs.edu.avaliacao_mnr.config;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "CORS_ALLOWED_ORIGINS=https://first.example, ,  https://second.example ,")
@AutoConfigureMockMvc
@ActiveProfiles({"test", "local"})
class CorsOverrideIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void configuredOriginsReplaceDefaults() throws Exception {
        for (String origin : new String[] {"https://first.example", "https://second.example"}) {
            mockMvc.perform(options("/auth/login")
                            .header(HttpHeaders.ORIGIN, origin)
                            .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST"))
                    .andExpect(status().isOk())
                    .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, origin));
        }

        mockMvc.perform(options("/auth/login")
                        .header(HttpHeaders.ORIGIN, "https://mnr.poa.ifrs.edu.br")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST"))
                .andExpect(status().isForbidden());
    }
}
