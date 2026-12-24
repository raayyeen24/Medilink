package tn.esprit.medilink.rendezvous.dto;

import tn.esprit.medilink.rendezvous.entity.StatutRendezVous;

public record CreneauOccupeDto(
        String id,
        String heure,
        Integer dureeMinutes,
        StatutRendezVous statut
) {
}
