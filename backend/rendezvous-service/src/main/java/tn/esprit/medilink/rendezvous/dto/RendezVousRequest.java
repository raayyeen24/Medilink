package tn.esprit.medilink.rendezvous.dto;

import jakarta.validation.constraints.*;
import tn.esprit.medilink.rendezvous.entity.StatutRendezVous;
import tn.esprit.medilink.rendezvous.entity.TypeConsultation;

import java.time.LocalDate;

public record RendezVousRequest(
        @NotNull(message = "L'identifiant du patient est requis")
        Long patientId,

        @NotBlank(message = "Le nom du patient est requis")
        String patientNom,

        @NotNull(message = "L'identifiant du praticien est requis")
        Long praticienId,

        @NotBlank(message = "Le nom du praticien est requis")
        String praticienNom,

        String specialite,
        String cabinetNom,

        @NotNull(message = "La date du rendez-vous est requise")
        LocalDate date,

        @NotBlank(message = "L'heure du rendez-vous est requise")
        @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "Format d'heure invalide (HH:mm attendu)")
        String heure,

        @Min(value = 10, message = "La durée minimale est de 10 minutes")
        @Max(value = 240, message = "La durée maximale est de 240 minutes")
        Integer dureeMinutes,

        TypeConsultation type,
        StatutRendezVous statut,

        @NotBlank(message = "Le motif de consultation est requis")
        String motif,

        String adresseDomicile,
        @DecimalMin(value = "-90.0", message = "Latitude invalide")
        @DecimalMax(value = "90.0", message = "Latitude invalide")
        Double latitude,
        @DecimalMin(value = "-180.0", message = "Longitude invalide")
        @DecimalMax(value = "180.0", message = "Longitude invalide")
        Double longitude,
        String notes
) {
}
