package tn.esprit.medilink.facturation.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record UpdateCnamConfigRequest(
        @NotNull(message = "Le taux de remboursement CNAM est obligatoire")
        @DecimalMin(value = "0.00", message = "Le taux CNAM doit être compris entre 0% et 100%")
        @DecimalMax(value = "100.00", message = "Le taux CNAM doit être compris entre 0% et 100%")
        BigDecimal tauxRemboursement
) {
}
