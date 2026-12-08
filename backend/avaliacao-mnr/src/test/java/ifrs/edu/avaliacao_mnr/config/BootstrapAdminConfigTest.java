package ifrs.edu.avaliacao_mnr.config;

import ifrs.edu.avaliacao_mnr.enums.Role;
import ifrs.edu.avaliacao_mnr.model.User;
import ifrs.edu.avaliacao_mnr.repository.UserRepository;
import ifrs.edu.avaliacao_mnr.service.UserService;
import org.mockito.ArgumentCaptor;
import org.junit.jupiter.api.Test;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.DefaultApplicationArguments;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class BootstrapAdminConfigTest {

    private final BootstrapAdminConfig config = new BootstrapAdminConfig();
    private final UserRepository userRepository = mock(UserRepository.class);
    private final UserService userService = mock(UserService.class);
    private final ApplicationArguments arguments = new DefaultApplicationArguments();

    @Test
    void createsConfiguredAdminWhenNoAdminExists() throws Exception {
        when(userRepository.existsByRole(Role.ADMIN)).thenReturn(false);
        ApplicationRunner runner = runner(true, "Ana", "Silva", "ANA@example.com", "123.456.789-00",
                "secure-password-123");

        runner.run(arguments);

        ArgumentCaptor<User> adminCaptor = ArgumentCaptor.forClass(User.class);
        verify(userService).createUser(adminCaptor.capture(), eq("secure-password-123"));
        User createdAdmin = adminCaptor.getValue();
        assertEquals("Ana", createdAdmin.getName());
        assertEquals("Silva", createdAdmin.getSurname());
        assertEquals("ANA@example.com", createdAdmin.getEmail());
        assertEquals("123.456.789-00", createdAdmin.getCpf());
        assertEquals(Role.ADMIN, createdAdmin.getRole());
    }

    @Test
    void doesNotCreateAdminWhenAnyAdminAlreadyExists() throws Exception {
        when(userRepository.existsByRole(Role.ADMIN)).thenReturn(true);
        ApplicationRunner runner = runner(true, "Ana", "Silva", "ana@example.com", "123.456.789-00",
                "secure-password-123");

        runner.run(arguments);

        verify(userRepository).existsByRole(Role.ADMIN);
        verifyNoInteractions(userService);
    }

    @Test
    void validatesBootstrapValuesWhenAdminAlreadyExists() {
        when(userRepository.existsByRole(Role.ADMIN)).thenReturn(true);
        ApplicationRunner runner = runner(true, "", "", "", "", "");

        assertThrows(IllegalStateException.class, () -> runner.run(arguments));

        verifyNoInteractions(userService);
    }

    @Test
    void validatesBootstrapValuesWhenNoAdminExists() {
        when(userRepository.existsByRole(Role.ADMIN)).thenReturn(false);
        ApplicationRunner runner = runner(true, "Ana", "Silva", "ana@example.com", "123.456.789-00", "short");

        assertThrows(IllegalStateException.class, () -> runner.run(arguments));

        verify(userService, never()).createUser(any(), any());
    }

    @Test
    void doesNotCheckDatabaseWhenBootstrapIsDisabled() throws Exception {
        ApplicationRunner runner = runner(false, "", "", "", "", "");

        runner.run(arguments);

        verifyNoInteractions(userRepository, userService);
    }

    private ApplicationRunner runner(boolean enabled, String name, String surname, String email, String cpf,
            String password) {
        return config.bootstrapAdmin(userRepository, userService, enabled, name, surname, email, cpf, password);
    }
}
