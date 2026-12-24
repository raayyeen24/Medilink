package tn.esprit.medilink.rendezvous.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import tn.esprit.medilink.rendezvous.entity.DisponibilitePraticien;
import tn.esprit.medilink.rendezvous.entity.IndisponibilitePraticien;
import tn.esprit.medilink.rendezvous.entity.TypeConsultation;

import java.time.LocalDate;
import java.util.List;

public class DisponibiliteDtos {

    public record RuleRequest(
            @NotNull @Min(1) @Max(7) Integer jourIndex,
            String jourSemaine,
            @NotBlank @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "Format HH:mm requis") String debut,
            @NotBlank @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "Format HH:mm requis") String fin,
            @Pattern(regexp = "^$|^([01]\\d|2[0-3]):[0-5]\\d$", message = "Format HH:mm requis") String pauseDebut,
            @Pattern(regexp = "^$|^([01]\\d|2[0-3]):[0-5]\\d$", message = "Format HH:mm requis") String pauseFin,
            @NotNull @Min(10) @Max(120) Integer dureeMinutes,
            @NotNull TypeConsultation type,
            @NotNull Boolean actif
    ) {}

    public record SaveRulesRequest(
            @NotEmpty(message = "Au moins un jour doit être configuré")
            List<@Valid RuleRequest> regles
    ) {}

    public record IndisponibiliteRequest(
            @NotNull(message = "Date de début requise") LocalDate dateDebut,
            @NotNull(message = "Date de fin requise") LocalDate dateFin,
            @NotNull Boolean journeeEntiere,
            @Pattern(regexp = "^$|^([01]\\d|2[0-3]):[0-5]\\d$", message = "Format HH:mm requis") String heureDebut,
            @Pattern(regexp = "^$|^([01]\\d|2[0-3]):[0-5]\\d$", message = "Format HH:mm requis") String heureFin,
            @NotBlank @Pattern(regexp = "CONGE|BLOCAGE|PAUSE_EXCEPTIONNELLE") String type,
            @Size(max = 255) String motif
    ) {}

    public record DisponibiliteMeResponse(
            List<DisponibilitePraticien> regles,
            List<IndisponibilitePraticien> indisponibilites
    ) {}

    public record SlotItem(
            String heure,
            boolean disponible,
            String statut
    ) {}

    public record SlotsDayResponse(
            Long praticienId,
            LocalDate date,
            boolean disponible,
            Integer dureeMinutes,
            String raison,
            List<SlotItem> slots
    ) {}
}
