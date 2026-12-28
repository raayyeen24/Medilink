package tn.esprit.medilink.dossier.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

public record OcrValidationRequestDto(
        @NotNull(message = "L'identifiant patient est obligatoire")
        Long patientId,
        String fichierId,
        @NotBlank(message = "La catégorie est obligatoire")
        String categorie,
        @NotBlank(message = "Le titre est obligatoire")
        String titre,
        LocalDate date,
        String laboratoire,
        String nomAnalyse,
        Double valeurNumerique,
        String unite,
        Double valeurMinRef,
        Double valeurMaxRef,
        String texteExtrait,
        boolean creerAnalyse
) {
}
