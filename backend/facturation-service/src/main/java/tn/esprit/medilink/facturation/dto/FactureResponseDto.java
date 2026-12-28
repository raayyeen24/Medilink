package tn.esprit.medilink.facturation.dto;

import tn.esprit.medilink.facturation.entity.Facture;
import tn.esprit.medilink.facturation.entity.LigneFacture;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;

public record FactureResponseDto(
        String id,
        String numero,
        Long patientId,
        String patientNom,
        String praticienNom,
        Long praticienId,
        String consultationId,
        String rendezVousId,
        String tarifId,
        String cabinetNom,
        String description,
        LocalDate dateEmission,
        LocalDate dateEcheance,
        BigDecimal montantHT,
        BigDecimal tva,
        BigDecimal montantTTC,
        Boolean cnamAffilie,
        BigDecimal tauxCnam,
        BigDecimal montantCnam,
        BigDecimal montantPatient,
        BigDecimal montantPayePatient,
        BigDecimal resteAPayerPatient,
        String cnamStatut,
        String cnamReferenceRemboursement,
        LocalDate cnamDateConfirmation,
        String statut,
        List<LigneFacture> lignes,
        String modePaiement
) {
    public static FactureResponseDto fromEntity(Facture f) {
        BigDecimal ht = toMoney(f.getMontantHT());
        BigDecimal tva = toMoney(f.getTva());
        BigDecimal ttc = toMoney(f.getMontantTTC());
        BigDecimal taux = f.getTauxCnam() != null ? f.getTauxCnam().setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal cnam = f.getMontantCnam() != null ? f.getMontantCnam().setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal partPatient = f.getMontantPatient() != null ? f.getMontantPatient().setScale(2, RoundingMode.HALF_UP) : ttc.subtract(cnam);
        BigDecimal paye = f.getMontantPayePatient() != null ? f.getMontantPayePatient().setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal reste = f.getResteAPayerPatient() != null ? f.getResteAPayerPatient().setScale(2, RoundingMode.HALF_UP) : partPatient.subtract(paye).max(BigDecimal.ZERO);
        return new FactureResponseDto(
                f.getId(),
                f.getNumero(),
                f.getPatientId(),
                f.getPatientNom(),
                f.getPraticienNom(),
                f.getPraticienId(),
                f.getConsultationId(),
                f.getRendezVousId(),
                f.getTarifId(),
                f.getCabinetNom(),
                f.getDescription(),
                f.getDateEmission(),
                f.getDateEcheance(),
                ht,
                tva,
                ttc,
                Boolean.TRUE.equals(f.getCnamAffilie()),
                taux,
                cnam,
                partPatient,
                paye,
                reste,
                f.getCnamStatut() != null ? f.getCnamStatut() : "NON_APPLICABLE",
                f.getCnamReferenceRemboursement(),
                f.getCnamDateConfirmation(),
                f.getStatut(),
                f.getLignes(),
                f.getModePaiement()
        );
    }

    private static BigDecimal toMoney(Double value) {
        if (value == null) return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        return BigDecimal.valueOf(value).setScale(2, RoundingMode.HALF_UP);
    }
}
