package ifrs.edu.avaliacao_mnr.service;

import ifrs.edu.avaliacao_mnr.dto.EditionPhase;
import ifrs.edu.avaliacao_mnr.enums.EventPhase;
import ifrs.edu.avaliacao_mnr.enums.EventStatus;
import ifrs.edu.avaliacao_mnr.enums.TriageStatus;
import ifrs.edu.avaliacao_mnr.model.Event;
import ifrs.edu.avaliacao_mnr.repository.EventRepository;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ifrs.edu.avaliacao_mnr.dto.EventResponseDTO;

import java.util.List;
import java.util.Optional;
import java.time.OffsetDateTime;

@Service
public class EventService {

    private final EventRepository eventRepository;
    private final EventTriageService triageService;

    public EventService(EventRepository eventRepository, EventTriageService triageService) {
        this.eventRepository = eventRepository;
        this.triageService = triageService;
    }

    @Transactional
    public Event createEvent(Event event) {
        return eventRepository.save(event);
    }

    @Transactional(readOnly = true)
    public List<EventResponseDTO> listAll() {
        return eventRepository.findAll()
                .stream()
                .map(EventResponseDTO::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public EventResponseDTO findById(Long id) {
        return EventResponseDTO.fromEntity(findEventById(id));
    }

    @Transactional(readOnly = true)
    public EditionPhase listEditionPhaseData() {
        triageService.expire();
        Optional<Event> selectedEvent = findEventStatus();

        if (selectedEvent.isEmpty()) {
            return new EditionPhase(
                EventPhase.BETWEEN_EVENTS,
                null,
                null,
                null,
                null,
                List.of(),
                List.of());
        }

        Event event = selectedEvent.get();
        if (event.getStatus() == EventStatus.OPEN) {
            if (event.getTriageStatus() != TriageStatus.COMPLETED) {
                return new EditionPhase(EventPhase.SETUP, event.getStatus(), event.getTriageStatus(),
                        event.getName(), event.getDate().getYear(), List.of(), List.of());
            }
            if (event.getEvaluationStartAt() != null
                    && !event.getEvaluationStartAt().isAfter(OffsetDateTime.now())) {
                throw new UnsupportedOperationException("Edition phase is not yet implemented after evaluation starts");
            }
            return new EditionPhase(EventPhase.TRIAGE, event.getStatus(), event.getTriageStatus(),
                    event.getName(), event.getDate().getYear(), List.of(), List.of());
        }

        return new EditionPhase(
            EventPhase.BETWEEN_EVENTS,
            event.getStatus(),
            event.getTriageStatus(),
            event.getName(),
            event.getDate().getYear(),
            List.of(),
            List.of());
    }

    Optional<Event> findEventStatus() {
        List<Event> currentEvents = eventRepository.findAllByStatus(EventStatus.OPEN);
        if (currentEvents.size() > 1) {
            throw new IllegalStateException("Only one event may be open at a time");
        }
        if (!currentEvents.isEmpty()) {
            return Optional.of(currentEvents.get(0));
        }
        return eventRepository.findFirstByStatusOrderByDateDescIdDesc(EventStatus.CLOSED);
    }

    @Transactional
    public Event updateEvent(Long id, Event eventUpdated) {
        Event eventExistent = findEventById(id);
        eventExistent.setName(eventUpdated.getName());
        eventExistent.setDescription(eventUpdated.getDescription());
        eventExistent.setDate(eventUpdated.getDate());
        eventExistent.setStatus(eventUpdated.getStatus());
        if (eventUpdated.getEvaluationStartAt() != null) {
            eventExistent.setEvaluationStartAt(eventUpdated.getEvaluationStartAt());
        }
        return eventRepository.save(eventExistent);
    }

    @Transactional
    public void deleteEvent(Long id) {
        Event event = findEventById(id);
        eventRepository.delete(event);
    }

    private Event findEventById(Long id) {
        return eventRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException(
                        "Event not found: " + id));
    }
}