package ifrs.edu.avaliacao_mnr.auth;

import com.jayway.jsonpath.JsonPath;
import ifrs.edu.avaliacao_mnr.enums.Role;
import ifrs.edu.avaliacao_mnr.model.User;
import ifrs.edu.avaliacao_mnr.repository.AuditEventRepository;
import ifrs.edu.avaliacao_mnr.repository.RefreshTokenRepository;
import ifrs.edu.avaliacao_mnr.repository.UserRepository;
import ifrs.edu.avaliacao_mnr.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles({"test", "prod"})
@Import(ErrorDispatchSecurityTest.FailingTestController.class)
class ErrorDispatchSecurityTest {

    private static final String PASSWORD = "integration-password-2026";
    private final HttpClient httpClient = HttpClient.newHttpClient();

    @LocalServerPort
    private int port;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @Autowired
    private AuditEventRepository auditEventRepository;

    @Autowired
    private UserService userService;

    @TestConfiguration
    @RestController
    static class FailingTestController {
        @GetMapping("/api/events/test-boom")
        public String boom() {
            throw new IllegalStateException("Simulated server failure");
        }
    }

    @BeforeEach
    void setUp() {
        refreshTokenRepository.deleteAll();
        userRepository.deleteAll();
        auditEventRepository.deleteAll();
        User admin = new User();
        admin.setName("Admin");
        admin.setSurname("Tester");
        admin.setEmail("admin-error@example.com");
        admin.setCpf("529.982.247-25");
        admin.setRole(Role.ADMIN);
        userService.createUser(admin, PASSWORD);
    }

    @Test
    void preserves404And500StatusesOverRealServletContainerWithoutMaskingAs401() throws Exception {
        String token = loginAsAdmin();

        // 1. ResponseStatusException(404) on /api/evaluations/by-assignment/{id} must return 404, not 401
        HttpResponse<String> notFound = sendGet("/api/evaluations/by-assignment/999999", token);
        assertEquals(404, notFound.statusCode());
        assertTrue(notFound.body().contains("Evaluation not found"));

        // 2. Unhandled 500 triggering Tomcat DispatcherType.ERROR -> /error must return 500, not 401
        HttpResponse<String> serverError = sendGet("/api/events/test-boom", token);
        assertEquals(500, serverError.statusCode());

        // 3. Direct unauthenticated calls to protected endpoints and /error must still return 401
        assertEquals(401, sendGet("/api/evaluations/by-assignment/999999", null).statusCode());
        assertEquals(401, sendGet("/error", null).statusCode());
    }

    private String loginAsAdmin() throws Exception {
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("http://localhost:" + port + "/auth/login"))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(
                        "{\"email\":\"admin-error@example.com\",\"password\":\"" + PASSWORD + "\"}"))
                .build();
        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        assertEquals(200, response.statusCode());
        return JsonPath.read(response.body(), "$.accessToken");
    }

    private HttpResponse<String> sendGet(String path, String bearerToken) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder()
                .uri(URI.create("http://localhost:" + port + path))
                .GET();
        if (bearerToken != null) {
            builder.header("Authorization", "Bearer " + bearerToken);
        }
        return httpClient.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }
}
