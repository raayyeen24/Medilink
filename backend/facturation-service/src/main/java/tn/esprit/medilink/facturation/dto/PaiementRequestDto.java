package tn.esprit.medilink.facturation.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Requête de paiement patient.
 * Par sécurité (PCI-DSS), aucun numéro de carte ni CVV n'est accepté ou stocké.
 */
public record PaiementRequestDto(
        @NotBlank(message = "L'identifiant de la facture est obligatoire")
        String factureId,
        @NotNull(message = "Le montant est obligatoire")
        @DecimalMin(value = "0.01", message = "Le montant du paiement doit être strictement positif")
        BigDecimal montant,
        @NotBlank(message = "La méthode de paiement est obligatoire")
        @Pattern(regexp = "CARTE|VIREMENT|ESPECES|CHEQUE", message = "Méthode invalide (CARTE, VIREMENT, ESPECES, CHEQUE)")
        String methode,
        String reference,
        LocalDate date
) {
}
