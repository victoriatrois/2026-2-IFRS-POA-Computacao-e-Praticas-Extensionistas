package ifrs.edu.avaliacao_mnr.service;

import ifrs.edu.avaliacao_mnr.enums.EventStatus;
import ifrs.edu.avaliacao_mnr.model.Event;
import ifrs.edu.avaliacao_mnr.repository.EventRepository;
import ifrs.edu.avaliacao_mnr.repository.ProjectRepository;
import ifrs.edu.avaliacao_mnr.repository.ProjectEvaluatorAssignmentRepository;
import ifrs.edu.avaliacao_mnr.repository.UserRepository;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class EventServiceTest {

    private final EventRepository eventRepository = mock(EventRepository.class);
    private final EventService eventService = new EventService(eventRepository, mock(EventTriageService.class),
            mock(ProjectRepository.class), mock(ProjectEvaluatorAssignmentRepository.class), mock(UserRepository.class),
            mock(jakarta.persistence.EntityManager.class));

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

    @Test
    void preservesEvaluationStartWhenUpdateDoesNotIncludeIt() {
        Event existing = new Event("Edição", null, LocalDate.of(2026, 9, 10), EventStatus.OPEN);
        OffsetDateTime start = OffsetDateTime.parse("2026-09-10T12:00:00Z");
        existing.setEvaluationStartAt(start);
        Event update = new Event("Edição atualizada", null, LocalDate.of(2026, 9, 10), EventStatus.OPEN);
        when(eventRepository.findById(1L)).thenReturn(Optional.of(existing));
        when(eventRepository.save(existing)).thenReturn(existing);

        assertEquals(start, eventService.updateEvent(1L, update).getEvaluationStartAt());
    }

    @Test
    void updatesEvaluationStartWhenProvided() {
        Event existing = new Event("Edição", null, LocalDate.of(2026, 9, 10), EventStatus.OPEN);
        Event update = new Event("Edição", null, LocalDate.of(2026, 9, 10), EventStatus.OPEN);
        OffsetDateTime start = OffsetDateTime.parse("2026-09-10T12:00:00Z");
        update.setEvaluationStartAt(start);
        when(eventRepository.findById(1L)).thenReturn(Optional.of(existing));
        when(eventRepository.save(existing)).thenReturn(existing);

        assertEquals(start, eventService.updateEvent(1L, update).getEvaluationStartAt());
    }
}
