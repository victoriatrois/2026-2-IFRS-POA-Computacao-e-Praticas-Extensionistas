package ifrs.edu.avaliacao_mnr.config;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;

class CorsConfigTest {

    @Test
    void ignoresBlankEntriesFromTrailingAndDuplicateCommas() {
        assertArrayEquals(
                new String[] {"https://first.example", "https://second.example"},
                CorsConfig.parseAllowedOrigins(" , https://first.example , , https://second.example , "));
    }

    @Test
    void returnsEmptyArrayForNullOrBlankInput() {
        assertArrayEquals(new String[0], CorsConfig.parseAllowedOrigins(null));
        assertArrayEquals(new String[0], CorsConfig.parseAllowedOrigins("   "));
        assertArrayEquals(new String[0], CorsConfig.parseAllowedOrigins(", , ,"));
    }
}
