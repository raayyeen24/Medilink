package tn.esprit.medilink.facturation.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import tn.esprit.medilink.facturation.entity.LigneFacture;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record FactureRequestDto(
        String numero,
        @NotNull(message = "L'identifiant du patient est obligatoire")
        Long patientId,
        @NotBlank(message = "Le nom du patient est obligatoire")
        String patientNom,
        @NotBlank(message = "Le nom du praticien est obligatoire")
        String praticienNom,
        Long praticienId,
        String consultationId,
        String rendezVousId,
        String tarifId,
        String cabinetNom,
        String description,
        LocalDate dateEmission,
        LocalDate dateEcheance,
        @DecimalMin(value = "0.00", message = "Le montant HT doit être positif")
        BigDecimal montantHT,
        @DecimalMin(value = "0.00", message = "La TVA doit être positive")
        BigDecimal tva,
        Boolean cnamAffilie,
        @Valid
        List<LigneFacture> lignes
) {
}
