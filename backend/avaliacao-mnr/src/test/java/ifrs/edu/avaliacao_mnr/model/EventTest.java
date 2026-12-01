package ifrs.edu.avaliacao_mnr.model;

import ifrs.edu.avaliacao_mnr.enums.EventStatus;
import ifrs.edu.avaliacao_mnr.enums.TriageStatus;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;

class EventTest {

    @Test
    void newEventsStartWithTriageNotStarted() {
        assertEquals(TriageStatus.NOT_STARTED, new Event().getTriageStatus());
        assertEquals(TriageStatus.NOT_STARTED,
                new Event("Edição", null, LocalDate.of(2026, 9, 10), EventStatus.OPEN).getTriageStatus());
    }

    @Test
    void triageStatusCanBeChangedIndependentlyOfEventStatus() {
        Event event = new Event("Edição", null, LocalDate.of(2026, 9, 10), EventStatus.OPEN);
        for (TriageStatus status : TriageStatus.values()) {
            event.setTriageStatus(status);
            assertEquals(status, event.getTriageStatus());
            assertEquals(EventStatus.OPEN, event.getStatus());
        }
    }
}
