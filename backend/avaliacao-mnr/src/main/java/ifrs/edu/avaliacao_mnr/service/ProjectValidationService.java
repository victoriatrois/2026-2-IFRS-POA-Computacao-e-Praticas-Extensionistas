package ifrs.edu.avaliacao_mnr.service;

import ifrs.edu.avaliacao_mnr.dto.ProjectImportDTO;
import ifrs.edu.avaliacao_mnr.enums.ValidationStatus;
import ifrs.edu.avaliacao_mnr.model.ProjectValidationResult;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service
public class ProjectValidationService {

    private static final Logger log = LoggerFactory.getLogger(ProjectValidationService.class);

    private final PdfPageValidationService pdfPageValidationService;
    private final VideoAnalyzerService videoAnalyzerService;

    public ProjectValidationService(PdfPageValidationService pdfPageValidationService,
                                    VideoAnalyzerService videoAnalyzerService) {
        this.pdfPageValidationService = pdfPageValidationService;
        this.videoAnalyzerService = videoAnalyzerService;
    }

    public ProjectValidationResult validate(String level, String pdfUrl, String videoUrl) {
        return validate(level, pdfUrl, videoUrl, null);
    }

    public ProjectValidationResult validate(String level, String pdfUrl, String videoUrl, String projectName) {
        StepResult pdfStep = validatePdfStep(level, pdfUrl, projectName);
        StepResult videoStep = validateVideoStep(videoUrl, projectName);

        ValidationStatus overallStatus;
        if (pdfStep.status() == ValidationStatus.REJECTED || videoStep.status() == ValidationStatus.REJECTED) {
            overallStatus = ValidationStatus.REJECTED;
        } else if (pdfStep.status() == ValidationStatus.PENDING || videoStep.status() == ValidationStatus.PENDING) {
            overallStatus = ValidationStatus.PENDING;
        } else {
            overallStatus = ValidationStatus.VALIDATED;
        }

        return new ProjectValidationResult(
                pdfStep.status(),
                pdfStep.message(),
                videoStep.status(),
                videoStep.message(),
                overallStatus
        );
    }

    public ProjectImportDTO validateProject(ProjectImportDTO dto) {
        if (dto == null) {
            return null;
        }

        ProjectValidationResult result = validate(dto.level(), dto.pdfUrl(), dto.videoUrl(), dto.projectName());
        return dto.withValidation(result);
    }

    public boolean isValid(String level, String pdfUrl, String videoUrl) {
        return validate(level, pdfUrl, videoUrl).isValid();
    }

    public boolean isValid(ProjectImportDTO dto) {
        if (dto == null) {
            return false;
        }
        return validate(dto.level(), dto.pdfUrl(), dto.videoUrl(), dto.projectName()).isValid();
    }

    private StepResult validatePdfStep(String level, String pdfUrl, String projectName) {
        if (pdfUrl == null || pdfUrl.isBlank()) {
            return new StepResult(
                    ValidationStatus.REJECTED,
                    "Nenhum link de PDF foi informado na submissão do projeto."
            );
        }
        if (level == null || level.isBlank()) {
            return new StepResult(
                    ValidationStatus.PENDING,
                    "Não foi possível validar a quantidade de páginas do PDF porque o nível do projeto não foi informado."
            );
        }
        if (!PdfPageValidationService.isSupportedLevel(level)) {
            return new StepResult(
                    ValidationStatus.PENDING,
                    "Não foi possível validar a quantidade de páginas do PDF porque o nível informado ("
                            + level.trim()
                            + ") não possui regra configurada. Confira o documento manualmente."
            );
        }

        try {
            int pages = pdfPageValidationService.getPdfPages(pdfUrl);
            boolean validPages = pdfPageValidationService.validatePdfPages(level, pages);
            if (validPages) {
                return new StepResult(
                        ValidationStatus.VALIDATED,
                        "O documento submetido atende ao critério de quantidade de páginas exigido (" + pages + " página(s))."
                );
            }
            return new StepResult(
                    ValidationStatus.REJECTED,
                    "O documento submetido possui " + pages + " página(s), fora do limite exigido para o nível informado."
            );
        } catch (Exception e) {
            log.warn("PDF validation inconclusive for project '{}': {}", projectName != null ? projectName : "unnamed", e.getMessage());
            return new StepResult(
                    ValidationStatus.PENDING,
                    "Não foi possível verificar automaticamente o PDF submetido. Confira o documento manualmente."
            );
        }
    }

    private StepResult validateVideoStep(String videoUrl, String projectName) {
        if (videoUrl == null || videoUrl.isBlank()) {
            return new StepResult(
                    ValidationStatus.REJECTED,
                    "Nenhum link de vídeo foi informado na submissão do projeto."
            );
        }

        try {
            boolean validDuration = videoAnalyzerService.hasValidDuration(videoUrl);
            if (validDuration) {
                return new StepResult(
                        ValidationStatus.VALIDATED,
                        "O vídeo submetido atende ao critério de duração estabelecido pelo regulamento (3 a 5 minutos)."
                );
            }
            return new StepResult(
                    ValidationStatus.REJECTED,
                    "O vídeo submetido não atende ao critério de duração estabelecido pelo regulamento (3 a 5 minutos)."
            );
        } catch (Exception e) {
            log.warn("Video validation inconclusive for project '{}': {}", projectName != null ? projectName : "unnamed", e.getMessage());
            String message = "Invalid YouTube URL".equals(e.getMessage())
                    ? "Não foi possível reconhecer o link do YouTube para verificar a duração automaticamente. Confira o vídeo manualmente."
                    : "Não foi possível obter automaticamente a duração do vídeo submetido. Confira o vídeo manualmente.";
            return new StepResult(ValidationStatus.PENDING, message);
        }
    }

    private record StepResult(ValidationStatus status, String message) {
    }
}
