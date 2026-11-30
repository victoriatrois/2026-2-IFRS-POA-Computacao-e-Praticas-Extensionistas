package ifrs.edu.avaliacao_mnr.service;

import ifrs.edu.avaliacao_mnr.enums.EventStatus;
import ifrs.edu.avaliacao_mnr.model.Event;
import ifrs.edu.avaliacao_mnr.repository.EventRepository;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class EventServiceTest {

    private final EventRepository eventRepository = mock(EventRepository.class);
    private final EventService eventService = new EventService(eventRepository);

    @Test
    void selectsOpenEditionBeforePreviousClosedEdition() {
        Event openEdition = new Event("Edição atual", null, LocalDate.of(2026, 9, 10), EventStatus.OPEN);
        when(eventRepository.findAllByStatus(EventStatus.OPEN)).thenReturn(List.of(openEdition));

        assertSame(openEdition, eventService.findEventStatus().orElseThrow());
        verify(eventRepository, never()).findFirstByStatusOrderByDateDescIdDesc(EventStatus.CLOSED);
    }

    @Test
    void selectsMostRecentClosedEditionWhenThereIsNoOpenEdition() {
        Event previousEdition = new Event("Edição anterior", null, LocalDate.of(2025, 9, 10), EventStatus.CLOSED);
        when(eventRepository.findAllByStatus(EventStatus.OPEN)).thenReturn(List.of());
        when(eventRepository.findFirstByStatusOrderByDateDescIdDesc(EventStatus.CLOSED))
                .thenReturn(Optional.of(previousEdition));

        assertSame(previousEdition, eventService.findEventStatus().orElseThrow());
    }

    @Test
    void rejectsMultipleOpenEditions() {
        Event firstOpenEdition = new Event("Edição atual 1", null, LocalDate.of(2025, 9, 10), EventStatus.OPEN);
        Event secondOpenEdition = new Event("Edição atual 2", null, LocalDate.of(2026, 9, 10), EventStatus.OPEN);
        when(eventRepository.findAllByStatus(EventStatus.OPEN)).thenReturn(List.of(firstOpenEdition, secondOpenEdition));

        assertThrows(IllegalStateException.class, eventService::findEventStatus);
    }

}
