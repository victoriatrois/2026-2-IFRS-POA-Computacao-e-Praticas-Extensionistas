package ifrs.edu.avaliacao_mnr.dto;

import ifrs.edu.avaliacao_mnr.enums.ValidationStatus;
import ifrs.edu.avaliacao_mnr.model.Project;
import java.time.OffsetDateTime;

public record ProjectDashboardDTO(
        Long id,
        String name,
        String level,
        String participantName,
        String institutionName,
        boolean markedForReview,
        boolean validated,
        ValidationStatus validationStatus,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {
    public static ProjectDashboardDTO fromEntity(Project project) {
        ValidationStatus status = project.getValidationStatus() != null
                ? project.getValidationStatus()
                : (project.isValidated() ? ValidationStatus.VALIDATED : ValidationStatus.PENDING);
        return new ProjectDashboardDTO(
                project.getId(),
                project.getName(),
                project.getLevel(),
                project.getParticipantName(),
                project.getInstitutionName(),
                project.isMarkedForReview(),
                project.isValidated(),
                status,
                project.getCreatedAt(),
                project.getUpdatedAt()
        );
    }
}
