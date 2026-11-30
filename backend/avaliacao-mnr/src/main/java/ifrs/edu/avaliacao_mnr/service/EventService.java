package ifrs.edu.avaliacao_mnr.service;

import ifrs.edu.avaliacao_mnr.dto.EditionPhase;
import ifrs.edu.avaliacao_mnr.dto.AutomaticAssignmentNotice;
import ifrs.edu.avaliacao_mnr.dto.HomeCounts;
import ifrs.edu.avaliacao_mnr.dto.ImportantDates;
import ifrs.edu.avaliacao_mnr.enums.EventPhase;
import ifrs.edu.avaliacao_mnr.enums.EventStatus;
import ifrs.edu.avaliacao_mnr.enums.TriageStatus;
import ifrs.edu.avaliacao_mnr.enums.Role;
import ifrs.edu.avaliacao_mnr.enums.PriorityAction;
import ifrs.edu.avaliacao_mnr.enums.HomeSection;
import ifrs.edu.avaliacao_mnr.model.Event;
import ifrs.edu.avaliacao_mnr.model.Project;
import ifrs.edu.avaliacao_mnr.model.ProjectEvaluatorAssignment;
import ifrs.edu.avaliacao_mnr.model.User;
import ifrs.edu.avaliacao_mnr.repository.EventRepository;
import ifrs.edu.avaliacao_mnr.repository.ProjectRepository;
import ifrs.edu.avaliacao_mnr.repository.ProjectEvaluatorAssignmentRepository;
import ifrs.edu.avaliacao_mnr.repository.UserRepository;
import jakarta.persistence.EntityNotFoundException;
import jakarta.persistence.EntityManager;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ifrs.edu.avaliacao_mnr.dto.EventResponseDTO;

import java.util.List;
import java.util.ArrayList;
import java.util.Optional;
import java.time.OffsetDateTime;

@Service
public class EventService {

    private final EventRepository eventRepository;
    private final EventTriageService triageService;
    private final ProjectRepository projectRepository;
    private final ProjectEvaluatorAssignmentRepository assignmentRepository;
    private final UserRepository userRepository;
    private final EntityManager entityManager;

    public EventService(EventRepository eventRepository, EventTriageService triageService,
                        ProjectRepository projectRepository, ProjectEvaluatorAssignmentRepository assignmentRepository,
                        UserRepository userRepository, EntityManager entityManager) {
        this.eventRepository = eventRepository;
        this.triageService = triageService;
        this.projectRepository = projectRepository;
        this.assignmentRepository = assignmentRepository;
        this.userRepository = userRepository;
        this.entityManager = entityManager;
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

    @Transactional
    public EditionPhase listEditionPhaseData(boolean administrator) {
        triageService.expire();
        Optional<Event> selectedEvent = findEventStatus();

        if (selectedEvent.isEmpty()) {
            return editionPhase(EventPhase.BETWEEN_EVENTS, null, new HomeCounts(0, 0, 0), administrator);
        }

        Event event = eventRepository.findByIdForUpdate(selectedEvent.get().getId())
                .orElseThrow(() -> new EntityNotFoundException("Event no longer exists"));
        entityManager.refresh(event);
        if (event.getStatus() == EventStatus.OPEN) {
            if (event.getTriageStatus() != TriageStatus.COMPLETED) {
                return editionPhase(EventPhase.SETUP, event, counts(event), administrator);
            }
            if (event.getEvaluationStartAt() != null
                    && !event.getEvaluationStartAt().isAfter(OffsetDateTime.now())) {
                distributeUnassignedProjects(event);
                long total = assignmentRepository.countByProjectEventId(event.getId());
                HomeCounts counts = counts(event);
                EventPhase phase = total > 0 && counts.pendingEvaluations() == 0
                        && counts.unassignedProjects() == 0
                        ? EventPhase.EVALUATION_COMPLETE : EventPhase.EVALUATION;
                return editionPhase(phase, event, counts, administrator);
            }
            return editionPhase(EventPhase.TRIAGE, event, counts(event), administrator);
        }

        return editionPhase(EventPhase.BETWEEN_EVENTS, event, counts(event), administrator);
    }

    private EditionPhase editionPhase(EventPhase phase, Event event, HomeCounts counts, boolean administrator) {
        List<PriorityAction> actions = new ArrayList<>();
        List<HomeSection> sections = switch (phase) {
            case BETWEEN_EVENTS -> {
                actions.add(PriorityAction.CREATE_NEXT_EVENT);
                if (event != null) {
                    actions.add(PriorityAction.EXPORT_RESULTS);
                    yield List.of(HomeSection.EVENT_SETUP, HomeSection.RESULTS);
                }
                yield List.of(HomeSection.EVENT_SETUP);
            }
            case SETUP -> {
                actions.add(PriorityAction.CONFIRM_EVALUATION_CRITERIA);
                actions.add(PriorityAction.GENERATE_EVALUATOR_INVITE);
                yield List.of(HomeSection.EVENT_SETUP, HomeSection.EVALUATOR_ASSIGNMENTS);
            }
            case TRIAGE -> {
                if (counts.pendingTriage() > 0) actions.add(PriorityAction.REVIEW_TRIAGE);
                if (counts.unassignedProjects() > 0) actions.add(PriorityAction.ASSIGN_EVALUATORS_TO_PROJECT);
                yield List.of(HomeSection.TRIAGE, HomeSection.EVALUATOR_ASSIGNMENTS);
            }
            case EVALUATION -> {
                if (counts.pendingTriage() > 0) actions.add(PriorityAction.REVIEW_TRIAGE);
                if (counts.unassignedProjects() > 0) actions.add(PriorityAction.ASSIGN_EVALUATORS_TO_PROJECT);
                yield List.of(HomeSection.TRIAGE, HomeSection.EVALUATIONS);
            }
            case EVALUATION_COMPLETE -> {
                actions.add(PriorityAction.EXPORT_RESULTS);
                actions.add(PriorityAction.SEND_FEEDBACK_TO_PARTICIPANTS);
                yield List.of(HomeSection.RESULTS);
            }
        };
        return new EditionPhase(phase, event == null ? null : event.getStatus(),
                event == null ? null : event.getTriageStatus(), event == null ? null : event.getName(),
                event == null ? null : event.getDate().getYear(), List.copyOf(actions), sections,
                new ImportantDates(event == null ? null : event.getEvaluationStartAt()), counts,
                event == null ? null : notice(event, administrator));
    }

    private HomeCounts counts(Event event) {
        Long eventId = event.getId();
        return new HomeCounts(projectRepository.countByEventIdAndMarkedForReviewTrue(eventId),
                projectRepository.countUnassignedByEventId(eventId),
                assignmentRepository.countPendingByEventId(eventId));
    }

    private AutomaticAssignmentNotice notice(Event event, boolean administrator) {
        return administrator && event.getAutoAssignedProjectCount() != null
                && event.getAutoAssignedProjectCount() > 0 && !event.isAutoAssignmentNoticeDismissed()
                ? new AutomaticAssignmentNotice(event.getId(), "PROJECTS_AUTO_ASSIGNED", event.getAutoAssignedProjectCount())
                : null;
    }

    private void distributeUnassignedProjects(Event event) {
        if (event.getAutoAssignedProjectCount() != null) {
            return;
        }
        List<Project> projects = projectRepository.findUnassignedByEventId(event.getId());
        if (!projects.isEmpty()) {
            List<User> administrators = userRepository.findByRoleAndActiveTrueOrderById(Role.ADMIN);
            if (administrators.isEmpty()) {
                throw new IllegalStateException("Cannot distribute projects: no active administrators");
            }
            for (int i = 0; i < projects.size(); i++) {
                ProjectEvaluatorAssignment assignment = new ProjectEvaluatorAssignment();
                assignment.setProject(projects.get(i));
                assignment.setEvaluator(administrators.get(i % administrators.size()));
                assignmentRepository.save(assignment);
            }
        }
        event.setAutoAssignedProjectCount(projects.size());
    }

    @Transactional
    public void dismissAutomaticAssignmentNotice(Long eventId) {
        Event event = eventRepository.findByIdForUpdate(eventId)
                .orElseThrow(() -> new EntityNotFoundException("Event not found: " + eventId));
        if (event.getAutoAssignedProjectCount() == null || event.getAutoAssignedProjectCount() == 0) {
            throw new EntityNotFoundException("Automatic assignment notice not found");
        }
        event.setAutoAssignmentNoticeDismissed(true);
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