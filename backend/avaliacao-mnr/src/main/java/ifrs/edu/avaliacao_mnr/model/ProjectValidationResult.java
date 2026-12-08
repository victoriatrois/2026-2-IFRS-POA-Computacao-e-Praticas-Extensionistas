package ifrs.edu.avaliacao_mnr.model;

import ifrs.edu.avaliacao_mnr.enums.ValidationStatus;

public record ProjectValidationResult(
        ValidationStatus pdfValidationStatus,
        String pdfValidationMessage,
        ValidationStatus videoValidationStatus,
        String videoValidationMessage,
        ValidationStatus validationStatus
) {
    public boolean isPdfValid() {
        return pdfValidationStatus == ValidationStatus.VALIDATED;
    }

    public boolean isVideoValid() {
        return videoValidationStatus == ValidationStatus.VALIDATED;
    }

    public boolean isValid() {
        return validationStatus == ValidationStatus.VALIDATED;
    }

    public boolean isMarkedForReview() {
        return !isValid();
    }
}
