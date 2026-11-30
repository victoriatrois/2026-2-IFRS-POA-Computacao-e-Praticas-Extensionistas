package ifrs.edu.avaliacao_mnr.model;

import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.ScriptUtils;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class EventTriageMigrationTest {

    @Test
    void initializesExistingEditionsBasedOnImportedProjects() throws Exception {
        try (Connection connection = DriverManager.getConnection(
                "jdbc:h2:mem:triage_migration;MODE=PostgreSQL;DB_CLOSE_DELAY=-1", "sa", "");
             Statement statement = connection.createStatement()) {
            statement.execute("CREATE TABLE events (id BIGINT PRIMARY KEY)");
            statement.execute("CREATE TABLE projects (id BIGINT PRIMARY KEY, event_id BIGINT NOT NULL)");
            statement.execute("INSERT INTO events (id) VALUES (1), (2)");
            statement.execute("INSERT INTO projects (id, event_id) VALUES (1, 2)");

            ScriptUtils.executeSqlScript(connection,
                    new ClassPathResource("db/migration/V11__add_event_triage_and_evaluation_start.sql"));

            try (ResultSet result = statement.executeQuery(
                    "SELECT id, triage_status FROM events ORDER BY id")) {
                assertTrue(result.next());
                assertEquals("NOT_STARTED", result.getString("triage_status"));
                assertTrue(result.next());
                assertEquals("COMPLETED", result.getString("triage_status"));
            }
        }
    }
}
