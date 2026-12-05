package ifrs.edu.avaliacao_mnr.dto;

import ifrs.edu.avaliacao_mnr.enums.ValidationStatus;
import ifrs.edu.avaliacao_mnr.model.Project;
import java.time.OffsetDateTime;

public record ProjectResponseDTO(
        Long id,
        Long eventId,
        String name,
        String pdfUrl,
        String level,
        String videoUrl,
        String participantName,
        String participantCpf,
        String participantEmail,
        String institutionName,
        boolean markedForReview,
        boolean validated,
        ValidationStatus validationStatus,
        ValidationStatus pdfValidationStatus,
        String pdfValidationMessage,
        ValidationStatus videoValidationStatus,
        String videoValidationMessage,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {
    public static ProjectResponseDTO fromEntity(Project project) {
        ValidationStatus fallback = project.isValidated() ? ValidationStatus.VALIDATED : ValidationStatus.PENDING;
        return new ProjectResponseDTO(
                project.getId(),
                project.getEvent() != null ? project.getEvent().getId() : null,
                project.getName(),
                project.getPdfUrl(),
                project.getLevel(),
                project.getVideoUrl(),
                project.getParticipantName(),
                project.getParticipantCpf(),
                project.getParticipantEmail(),
                project.getInstitutionName(),
                project.isMarkedForReview(),
                project.isValidated(),
                project.getValidationStatus() != null ? project.getValidationStatus() : fallback,
                project.getPdfValidationStatus() != null ? project.getPdfValidationStatus() : fallback,
                project.getPdfValidationMessage(),
                project.getVideoValidationStatus() != null ? project.getVideoValidationStatus() : fallback,
                project.getVideoValidationMessage(),
                project.getCreatedAt(),
                project.getUpdatedAt()
        );
    }
}
