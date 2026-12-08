package ifrs.edu.avaliacao_mnr.service;

import ifrs.edu.avaliacao_mnr.dto.ProjectImportDTO;
import ifrs.edu.avaliacao_mnr.dto.ProjectImportResponseDTO;
import ifrs.edu.avaliacao_mnr.dto.ProjectResponseDTO;
import ifrs.edu.avaliacao_mnr.dto.ProjectDashboardDTO;
import ifrs.edu.avaliacao_mnr.enums.EventStatus;
import ifrs.edu.avaliacao_mnr.enums.ValidationStatus;
import ifrs.edu.avaliacao_mnr.model.Event;
import ifrs.edu.avaliacao_mnr.model.Project;
import ifrs.edu.avaliacao_mnr.repository.EventRepository;
import ifrs.edu.avaliacao_mnr.repository.ProjectRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.ScheduledFuture;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ProjectImportService {

    private static final Logger log = LoggerFactory.getLogger(ProjectImportService.class);
    private static final ZoneId EVALUATION_TIME_ZONE = ZoneId.of("America/Sao_Paulo");

    private final CsvParserService csvParserService;
    private final ExcelParserService excelParserService;
    private final EventRepository eventRepository;
    private final ProjectRepository projectRepository;
    private final EventTriageService triageService;
    private final TransactionTemplate transactions;

    public ProjectImportService(CsvParserService csvParserService,
                                ExcelParserService excelParserService,
                                EventRepository eventRepository,
                                ProjectRepository projectRepository,
                                EventTriageService triageService,
                                PlatformTransactionManager transactionManager) {
        this.csvParserService = csvParserService;
        this.excelParserService = excelParserService;
        this.eventRepository = eventRepository;
        this.projectRepository = projectRepository;
        this.triageService = triageService;
        this.transactions = new TransactionTemplate(transactionManager);
        this.transactions.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    public ProjectImportResponseDTO importProjects(MultipartFile file, Long eventId, String eventName,
                                                   LocalDate evaluationStartAt) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("File must not be empty.");
        }

        OffsetDateTime evaluationStart = toEvaluationStart(evaluationStartAt);
        ImportAttempt attempt = transactions.execute(status -> {
            Event event = resolveEvent(file, eventId, eventName, evaluationStart);
            return new ImportAttempt(event.getId(), triageService.begin(event.getId()));
        });

        ScheduledFuture<?> heartbeat = null;
        try {
            heartbeat = triageService.startHeartbeat(attempt.eventId(), attempt.token());
            List<ProjectImportDTO> parsedDtos;
            if (isExcel(file)) {
                if (excelParserService == null) {
                    throw new IllegalStateException("Excel parser service is not configured.");
                }
                parsedDtos = excelParserService.parseExcel(file);
            } else {
                parsedDtos = csvParserService.parseCsv(file);
            }
            return transactions.execute(status -> {
                Event event = eventRepository.findById(attempt.eventId())
                        .orElseThrow(() -> new IllegalStateException("Event no longer exists"));
                if (evaluationStart != null) {
                    event.setEvaluationStartAt(evaluationStart);
                }
                ProjectImportResponseDTO response = persistProjects(event, parsedDtos);
                triageService.complete(attempt.eventId(), attempt.token());
                return response;
            });
        } catch (RuntimeException e) {
            try {
                triageService.fail(attempt.eventId(), attempt.token());
            } catch (RuntimeException failure) {
                e.addSuppressed(failure);
                log.error("Could not persist failed triage for event {}", attempt.eventId(), failure);
            }
            throw e;
        } finally {
            if (heartbeat != null) {
                heartbeat.cancel(false);
            }
        }
    }

    private ProjectImportResponseDTO persistProjects(Event event, List<ProjectImportDTO> parsedDtos) {
        int totalProcessed = 0;
        int totalCreated = 0;
        int totalUpdated = 0;
        int totalMarkedForReview = 0;
        List<ProjectResponseDTO> resultProjects = new ArrayList<>();

        for (ProjectImportDTO dto : parsedDtos) {
            totalProcessed++;

            if (dto.markedForReview()) {
                totalMarkedForReview++;
            }

            Optional<Project> existingOpt = projectRepository.findByEventIdAndNameIgnoreCase(event.getId(), dto.projectName());
            Project project;
            if (existingOpt.isPresent()) {
                project = existingOpt.get();
                totalUpdated++;
            } else {
                project = new Project();
                project.setEvent(event);
                project.setName(dto.projectName());
                project.setCreatedAt(OffsetDateTime.now());
                totalCreated++;
            }

            project.setPdfUrl(dto.pdfUrl());
            project.setLevel(dto.level());
            project.setVideoUrl(dto.videoUrl());
            project.setParticipantName(dto.participantName());
            project.setParticipantCpf(dto.participantCpf());
            project.setParticipantEmail(dto.participantEmail());
            project.setInstitutionName(dto.institutionName());
            project.setMarkedForReview(dto.markedForReview());
            project.setValidated(dto.validated());
            ValidationStatus fallbackStatus = dto.validated() ? ValidationStatus.VALIDATED : ValidationStatus.PENDING;
            project.setValidationStatus(dto.validationStatus() != null ? dto.validationStatus() : fallbackStatus);
            project.setPdfValidationStatus(dto.pdfValidationStatus() != null ? dto.pdfValidationStatus() : fallbackStatus);
            project.setPdfValidationMessage(dto.pdfValidationMessage());
            project.setVideoValidationStatus(dto.videoValidationStatus() != null ? dto.videoValidationStatus() : fallbackStatus);
            project.setVideoValidationMessage(dto.videoValidationMessage());

            Project saved = projectRepository.save(project);
            resultProjects.add(ProjectResponseDTO.fromEntity(saved));
        }

        log.info("Import finished for event '{}' (ID: {}). Processed: {}, Created: {}, Updated: {}, Marked for review: {}",
                event.getName(), event.getId(), totalProcessed, totalCreated, totalUpdated, totalMarkedForReview);

        return new ProjectImportResponseDTO(
                event.getId(),
                event.getName(),
                totalProcessed,
                totalCreated,
                totalUpdated,
                totalMarkedForReview,
                resultProjects
        );
    }

    public ProjectImportResponseDTO importProjectsFromCsv(MultipartFile file, Long eventId, String eventName,
                                                          LocalDate evaluationStartAt) {
        return importProjects(file, eventId, eventName, evaluationStartAt);
    }

    @Transactional(readOnly = true)
    public List<ProjectResponseDTO> getAllProjects(Long eventId) {
        List<Project> projects;
        if (eventId != null) {
            projects = projectRepository.findByEventId(eventId);
        } else {
            projects = projectRepository.findAll();
        }
        return projects.stream()
                .map(ProjectResponseDTO::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ProjectDashboardDTO> getDashboardProjects() {
        return projectRepository.findAll()
                .stream()
                .map(ProjectDashboardDTO::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public Page<ProjectResponseDTO> getProjectsByEvent(Long eventId, Pageable pageable) {
        if (!eventRepository.existsById(eventId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Event not found");
        }
        return projectRepository.findByEventId(eventId, pageable)
                .map(ProjectResponseDTO::fromEntity);
    }

    @Transactional(readOnly = true)
    public ProjectResponseDTO getProjectById(Long id) {
        return projectRepository.findById(id)
                .map(ProjectResponseDTO::fromEntity)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Project not found"));
    }

    private boolean isExcel(MultipartFile file) {
        if (file == null) return false;
        String filename = file.getOriginalFilename() != null ? file.getOriginalFilename().toLowerCase() : "";
        String contentType = file.getContentType() != null ? file.getContentType().toLowerCase() : "";
        return filename.endsWith(".xlsx") || filename.endsWith(".xls")
                || contentType.contains("spreadsheet") || contentType.contains("excel");
    }

    private OffsetDateTime toEvaluationStart(LocalDate date) {
        if (date == null) {
            return null;
        }
        LocalDateTime localDateTime = date.atStartOfDay();
        List<ZoneOffset> offsets = EVALUATION_TIME_ZONE.getRules().getValidOffsets(localDateTime);
        if (offsets.size() != 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Evaluation start must have an unambiguous midnight in America/Sao_Paulo");
        }
        return OffsetDateTime.of(localDateTime, offsets.get(0));
    }

    private Event resolveEvent(MultipartFile file, Long eventId, String eventName, OffsetDateTime evaluationStart) {
        if (eventId != null) {
            return eventRepository.findById(eventId)
                    .orElseThrow(() -> new IllegalArgumentException("Event not found with ID: " + eventId));
        }

        String targetName = eventName;
        if (targetName == null || targetName.isBlank()) {
            if (isExcel(file) && excelParserService != null) {
                targetName = excelParserService.extractEventName(file);
            } else if (csvParserService != null) {
                targetName = csvParserService.extractEventName(file);
            }
        }

        if (targetName == null || targetName.isBlank()) {
            targetName = "Evento Padrão";
        }

        final String finalName = targetName.trim();
        return eventRepository.findByNameIgnoreCase(finalName)
                .orElseGet(() -> {
                    if (evaluationStart == null) {
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                                "Evaluation start is required when creating an event");
                    }
                    Event newEvent = new Event();
                    newEvent.setName(finalName);
                    newEvent.setDescription("Criado automaticamente via importação");
                    newEvent.setDate(LocalDate.now());
                    newEvent.setStatus(EventStatus.OPEN);
                    newEvent.setEvaluationStartAt(evaluationStart);
                    newEvent.setCreatedAt(OffsetDateTime.now());
                    return eventRepository.saveAndFlush(newEvent);
                });
    }

    private record ImportAttempt(Long eventId, String token) {}
}
