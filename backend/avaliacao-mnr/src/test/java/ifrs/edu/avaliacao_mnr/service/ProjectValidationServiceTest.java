package ifrs.edu.avaliacao_mnr.service;

import ifrs.edu.avaliacao_mnr.dto.ProjectImportDTO;
import ifrs.edu.avaliacao_mnr.enums.ValidationStatus;
import ifrs.edu.avaliacao_mnr.model.ProjectValidationResult;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProjectValidationServiceTest {

    @Mock
    private PdfPageValidationService pdfPageValidationService;

    @Mock
    private VideoAnalyzerService videoAnalyzerService;

    private ProjectValidationService validationService;

    @BeforeEach
    void setUp() {
        validationService = new ProjectValidationService(pdfPageValidationService, videoAnalyzerService);
    }

    @Test
    void returnsValidatedWhenBothPdfAndVideoMeetRequirements() {
        when(pdfPageValidationService.getPdfPages("https://example.com/ok.pdf")).thenReturn(2);
        when(pdfPageValidationService.validatePdfPages("n1", 2)).thenReturn(true);
        when(videoAnalyzerService.hasValidDuration("https://youtu.be/ok123456789")).thenReturn(true);

        ProjectValidationResult result = validationService.validate(
                "n1", "https://example.com/ok.pdf", "https://youtu.be/ok123456789", "Projeto OK");

        assertEquals(ValidationStatus.VALIDATED, result.validationStatus());
        assertEquals(ValidationStatus.VALIDATED, result.pdfValidationStatus());
        assertEquals(ValidationStatus.VALIDATED, result.videoValidationStatus());
        assertTrue(result.isValid());
        assertFalse(result.isMarkedForReview());
        assertNotNull(result.pdfValidationMessage());
        assertNotNull(result.videoValidationMessage());
    }

    @Test
    void returnsRejectedWhenVideoDurationIsOutOfBoundsEvenIfPdfIsValid() {
        when(pdfPageValidationService.getPdfPages("https://example.com/ok.pdf")).thenReturn(2);
        when(pdfPageValidationService.validatePdfPages("n1", 2)).thenReturn(true);
        when(videoAnalyzerService.hasValidDuration("https://youtu.be/short123456")).thenReturn(false);

        ProjectValidationResult result = validationService.validate(
                "n1", "https://example.com/ok.pdf", "https://youtu.be/short123456", "Video curto");

        assertEquals(ValidationStatus.REJECTED, result.validationStatus());
        assertEquals(ValidationStatus.VALIDATED, result.pdfValidationStatus());
        assertEquals(ValidationStatus.REJECTED, result.videoValidationStatus());
        assertFalse(result.isValid());
        assertTrue(result.isMarkedForReview());
    }

    @Test
    void returnsRejectedForBothStepsWhenPdfAndVideoViolateRules() {
        when(pdfPageValidationService.getPdfPages("https://example.com/long.pdf")).thenReturn(6);
        when(pdfPageValidationService.validatePdfPages("n1", 6)).thenReturn(false);
        when(videoAnalyzerService.hasValidDuration("https://youtu.be/long1234567")).thenReturn(false);

        ProjectValidationResult result = validationService.validate(
                "n1", "https://example.com/long.pdf", "https://youtu.be/long1234567", "Ambos reprovados");

        assertEquals(ValidationStatus.REJECTED, result.validationStatus());
        assertEquals(ValidationStatus.REJECTED, result.pdfValidationStatus());
        assertEquals(ValidationStatus.REJECTED, result.videoValidationStatus());
        assertTrue(result.pdfValidationMessage().contains("6 página(s)"));
    }

    @Test
    void returnsPendingWhenTechnicalErrorPreventsDeterminingDuration() {
        when(pdfPageValidationService.getPdfPages("https://example.com/ok.pdf")).thenReturn(2);
        when(pdfPageValidationService.validatePdfPages("n1", 2)).thenReturn(true);
        when(videoAnalyzerService.hasValidDuration("https://youtu.be/fail1234567"))
                .thenThrow(new IllegalArgumentException("Could not find video duration"));

        ProjectValidationResult result = validationService.validate(
                "n1", "https://example.com/ok.pdf", "https://youtu.be/fail1234567", "Erro scraping");

        assertEquals(ValidationStatus.PENDING, result.validationStatus());
        assertEquals(ValidationStatus.VALIDATED, result.pdfValidationStatus());
        assertEquals(ValidationStatus.PENDING, result.videoValidationStatus());
        assertFalse(result.isValid());
        assertTrue(result.isMarkedForReview());
    }

    @Test
    void returnsPendingWhenPdfCannotBeDownloaded() {
        when(pdfPageValidationService.getPdfPages("https://example.com/down.pdf"))
                .thenThrow(new IllegalArgumentException("Error loading PDF file"));
        when(videoAnalyzerService.hasValidDuration("https://youtu.be/ok123456789")).thenReturn(true);

        ProjectValidationResult result = validationService.validate(
                "n1", "https://example.com/down.pdf", "https://youtu.be/ok123456789", "PDF offline");

        assertEquals(ValidationStatus.PENDING, result.validationStatus());
        assertEquals(ValidationStatus.PENDING, result.pdfValidationStatus());
        assertEquals(ValidationStatus.VALIDATED, result.videoValidationStatus());
    }

    @Test
    void returnsRejectedOverallWhenOneStepIsRejectedAndAnotherIsPending() {
        when(pdfPageValidationService.getPdfPages("https://example.com/bad.pdf")).thenReturn(5);
        when(pdfPageValidationService.validatePdfPages("n1", 5)).thenReturn(false);
        when(videoAnalyzerService.hasValidDuration("https://youtu.be/fail1234567"))
                .thenThrow(new RuntimeException("YouTube timeout"));

        ProjectValidationResult result = validationService.validate(
                "n1", "https://example.com/bad.pdf", "https://youtu.be/fail1234567", "Misto");

        assertEquals(ValidationStatus.REJECTED, result.validationStatus());
        assertEquals(ValidationStatus.REJECTED, result.pdfValidationStatus());
        assertEquals(ValidationStatus.PENDING, result.videoValidationStatus());
    }

    @Test
    void returnsRejectedWhenLinksAreMissingAndPendingWhenLevelIsMissing() {
        ProjectValidationResult missingLinks = validationService.validate("n1", " ", null, "Sem links");
        assertEquals(ValidationStatus.REJECTED, missingLinks.validationStatus());
        assertEquals(ValidationStatus.REJECTED, missingLinks.pdfValidationStatus());
        assertEquals(ValidationStatus.REJECTED, missingLinks.videoValidationStatus());

        when(videoAnalyzerService.hasValidDuration("https://youtu.be/ok123456789")).thenReturn(true);
        ProjectValidationResult missingLevel = validationService.validate(
                null, "https://example.com/ok.pdf", "https://youtu.be/ok123456789", "Sem nivel");
        assertEquals(ValidationStatus.PENDING, missingLevel.validationStatus());
        assertEquals(ValidationStatus.PENDING, missingLevel.pdfValidationStatus());
        assertEquals(ValidationStatus.VALIDATED, missingLevel.videoValidationStatus());
    }

    @Test
    void returnsPendingWhenLevelIsNumericOutsideSupportedRangeOrUnrecognized() {
        when(videoAnalyzerService.hasValidDuration("https://youtu.be/ok123456789")).thenReturn(true);

        ProjectValidationResult unsupportedN5 = validationService.validate(
                "N5", "https://example.com/ok.pdf", "https://youtu.be/ok123456789", "Nivel N5");
        assertEquals(ValidationStatus.PENDING, unsupportedN5.validationStatus());
        assertEquals(ValidationStatus.PENDING, unsupportedN5.pdfValidationStatus());
        assertEquals(ValidationStatus.VALIDATED, unsupportedN5.videoValidationStatus());
        assertTrue(unsupportedN5.pdfValidationMessage().contains("N5"));

        ProjectValidationResult negativeLevel = validationService.validate(
                "-1", "https://example.com/ok.pdf", "https://youtu.be/ok123456789", "Nivel negativo");
        assertEquals(ValidationStatus.PENDING, negativeLevel.validationStatus());
        assertEquals(ValidationStatus.PENDING, negativeLevel.pdfValidationStatus());

        ProjectValidationResult textLevel = validationService.validate(
                "abc", "https://example.com/ok.pdf", "https://youtu.be/ok123456789", "Nivel invalido");
        assertEquals(ValidationStatus.PENDING, textLevel.validationStatus());
        assertEquals(ValidationStatus.PENDING, textLevel.pdfValidationStatus());
    }

    @Test
    void validateProjectPopulatesImportDtoWithPerStepStatusesAndMessages() {
        when(pdfPageValidationService.getPdfPages("https://example.com/ok.pdf")).thenReturn(2);
        when(pdfPageValidationService.validatePdfPages("n1", 2)).thenReturn(true);
        when(videoAnalyzerService.hasValidDuration("https://youtu.be/short123456")).thenReturn(false);

        ProjectImportDTO raw = new ProjectImportDTO(
                "Robo", "https://example.com/ok.pdf", "n1", "https://youtu.be/short123456",
                "Ana", null, "ana@ifrs.edu.br", "IFRS", false, false);

        ProjectImportDTO validated = validationService.validateProject(raw);

        assertEquals(ValidationStatus.REJECTED, validated.validationStatus());
        assertEquals(ValidationStatus.VALIDATED, validated.pdfValidationStatus());
        assertEquals(ValidationStatus.REJECTED, validated.videoValidationStatus());
        assertTrue(validated.markedForReview());
        assertFalse(validated.validated());
    }
}
