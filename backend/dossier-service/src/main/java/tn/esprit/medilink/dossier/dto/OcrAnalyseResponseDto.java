package tn.esprit.medilink.dossier.dto;

import java.time.LocalDate;

public record OcrAnalyseResponseDto(
        String fichierId,
        String nomFichier,
        String contentType,
        boolean ocrDisponible,
        String moteurOcr,
        String message,
        String texteExtrait,
        String categorieProposee,
        LocalDate dateDetectee,
        String laboratoireDetecte,
        String nomAnalyseDetecte,
        Double valeurDetectee,
        String uniteDetectee,
        String statutValidation
) {
}
