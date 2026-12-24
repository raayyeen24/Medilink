package tn.esprit.medilink.rendezvous.dto;

import tn.esprit.medilink.rendezvous.entity.RendezVous;

import java.time.LocalDate;
import java.util.List;

public record PatientRdvSummaryDto(
        Long patientId,
        String patientNom,
        int totalRdv,
        int enAttenteCount,
        int confirmeCount,
        int refuseCount,
        int annuleCount,
        int termineCount,
        LocalDate dernierRdvDate,
        LocalDate prochainRdvDate,
        boolean dossierAutorise,
        List<RendezVous> historique
) {}
