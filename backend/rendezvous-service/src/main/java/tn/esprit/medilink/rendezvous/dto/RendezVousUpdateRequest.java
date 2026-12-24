package tn.esprit.medilink.rendezvous.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import tn.esprit.medilink.rendezvous.entity.StatutRendezVous;
import tn.esprit.medilink.rendezvous.entity.TypeConsultation;

import java.time.LocalDate;

public record RendezVousUpdateRequest(
        LocalDate date,

        @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "Format d'heure invalide (HH:mm attendu)")
        String heure,

        @Min(value = 10, message = "La durée minimale est de 10 minutes")
        @Max(value = 240, message = "La durée maximale est de 240 minutes")
        Integer dureeMinutes,

        TypeConsultation type,
        StatutRendezVous statut,
        String motif,
        String adresseDomicile,
        Double latitude,
        Double longitude,
        String notes
) {
}
