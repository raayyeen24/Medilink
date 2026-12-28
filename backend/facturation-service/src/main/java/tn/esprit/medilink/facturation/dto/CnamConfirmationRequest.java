package tn.esprit.medilink.facturation.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

import java.time.LocalDate;

public record CnamConfirmationRequest(
        @NotBlank(message = "Le statut CNAM est obligatoire")
        @Pattern(regexp = "EN_ATTENTE|CONFIRME|REJETE", message = "Statut CNAM invalide (EN_ATTENTE, CONFIRME, REJETE)")
        String statut,
        String reference,
        LocalDate dateConfirmation
) {
}
