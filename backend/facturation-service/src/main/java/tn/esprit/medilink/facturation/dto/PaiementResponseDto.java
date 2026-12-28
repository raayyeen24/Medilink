package tn.esprit.medilink.facturation.dto;

import tn.esprit.medilink.facturation.entity.Paiement;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;

public record PaiementResponseDto(
        String id,
        String factureId,
        String factureNumero,
        String patientNom,
        LocalDate date,
        BigDecimal montant,
        String methode,
        String reference,
        String statut
) {
    public static PaiementResponseDto fromEntity(Paiement p) {
        BigDecimal montant = p.getMontant() != null
                ? BigDecimal.valueOf(p.getMontant()).setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        return new PaiementResponseDto(
                p.getId(),
                p.getFactureId(),
                p.getFactureNumero(),
                p.getPatientNom(),
                p.getDate(),
                montant,
                p.getMethode(),
                p.getReference(),
                p.getStatut()
        );
    }
}
