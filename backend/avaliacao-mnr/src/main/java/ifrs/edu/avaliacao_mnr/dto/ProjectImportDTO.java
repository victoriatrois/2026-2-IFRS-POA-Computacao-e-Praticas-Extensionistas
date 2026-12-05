package ifrs.edu.avaliacao_mnr.dto;

import ifrs.edu.avaliacao_mnr.enums.ValidationStatus;
import ifrs.edu.avaliacao_mnr.model.ProjectValidationResult;

public record ProjectImportDTO(
        String projectName,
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
        String videoValidationMessage
) {
    public ProjectImportDTO(
            String projectName,
            String pdfUrl,
            String level,
            String videoUrl,
            String participantName,
            String participantCpf,
            String participantEmail,
            String institutionName,
            boolean markedForReview,
            boolean validated
    ) {
        this(
                projectName,
                pdfUrl,
                level,
                videoUrl,
                participantName,
                participantCpf,
                participantEmail,
                institutionName,
                markedForReview,
                validated,
                validated ? ValidationStatus.VALIDATED : ValidationStatus.PENDING,
                validated ? ValidationStatus.VALIDATED : ValidationStatus.PENDING,
                null,
                validated ? ValidationStatus.VALIDATED : ValidationStatus.PENDING,
                null
        );
    }

    public ProjectImportDTO withValidation(boolean markedForReview, boolean validated) {
        ValidationStatus status = validated ? ValidationStatus.VALIDATED : ValidationStatus.PENDING;
        return new ProjectImportDTO(
                projectName,
                pdfUrl,
                level,
                videoUrl,
                participantName,
                participantCpf,
                participantEmail,
                institutionName,
                markedForReview,
                validated,
                status,
                status,
                null,
                status,
                null
        );
    }

    public ProjectImportDTO withValidation(ProjectValidationResult result) {
        return new ProjectImportDTO(
                projectName,
                pdfUrl,
                level,
                videoUrl,
                participantName,
                participantCpf,
                participantEmail,
                institutionName,
                result.isMarkedForReview(),
                result.isValid(),
                result.validationStatus(),
                result.pdfValidationStatus(),
                result.pdfValidationMessage(),
                result.videoValidationStatus(),
                result.videoValidationMessage()
        );
    }
}

// === DATA NOT USED AT THE MOMENT ===
/*
String photoPath,
String onlyGirlsCategory,
String status,
String eventFullName,
String participantPassport,
String participantPhoneNumber,
String institutionClassificationName,
String institutionShippingZipCode,
String institutionShippingStateName,
String institutionShippingCityName,
String institutionShippingNeighborhood,
String institutionShippingAddress,
String institutionShippingNumber,
String institutionShippingComplement,
String institutionShippingAddressTypeName,
String countryName,
String stateName,
String cityName
*/
