package tn.esprit.medilink.dossier.dto;

import java.time.Instant;
import java.time.LocalDate;

public record TimelineEventDto(
        String id,
        Long patientId,
        LocalDate date,
        Instant timestamp,
        String type,
        String titre,
        String description,
        Long auteurId,
        String referenceId,
        String fichierId,
        String source,
        String statut
) {
}
