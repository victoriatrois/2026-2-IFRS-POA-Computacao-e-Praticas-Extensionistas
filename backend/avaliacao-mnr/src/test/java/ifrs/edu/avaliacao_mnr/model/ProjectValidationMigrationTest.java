package ifrs.edu.avaliacao_mnr.model;

import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.ScriptUtils;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ProjectValidationMigrationTest {

    @Test
    void backfillsValidationDetailsAndEnforcesValidStatusConstraints() throws Exception {
        try (Connection connection = DriverManager.getConnection(
                "jdbc:h2:mem:project_validation_migration;MODE=PostgreSQL;DB_CLOSE_DELAY=-1", "sa", "");
             Statement statement = connection.createStatement()) {
            statement.execute("CREATE TABLE projects (id BIGINT PRIMARY KEY, validated BOOLEAN NOT NULL)");
            statement.execute("INSERT INTO projects (id, validated) VALUES (1, TRUE), (2, FALSE)");

            ScriptUtils.executeSqlScript(connection,
                    new ClassPathResource("db/migration/V15__add_project_validation_details.sql"));

            try (ResultSet result = statement.executeQuery(
                    "SELECT id, validation_status, pdf_validation_status, video_validation_status FROM projects ORDER BY id")) {
                assertTrue(result.next());
                assertEquals("VALIDATED", result.getString("validation_status"));
                assertEquals("VALIDATED", result.getString("pdf_validation_status"));
                assertEquals("VALIDATED", result.getString("video_validation_status"));

                assertTrue(result.next());
                assertEquals("PENDING", result.getString("validation_status"));
                assertEquals("PENDING", result.getString("pdf_validation_status"));
                assertEquals("PENDING", result.getString("video_validation_status"));
            }

            assertThrows(SQLException.class, () -> statement.execute(
                    "INSERT INTO projects (id, validated, validation_status, pdf_validation_status, video_validation_status) "
                            + "VALUES (3, FALSE, 'INVALID', 'PENDING', 'PENDING')"));
        }
    }
}
