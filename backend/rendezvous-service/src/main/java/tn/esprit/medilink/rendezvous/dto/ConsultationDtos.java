package tn.esprit.medilink.rendezvous.dto;

import jakarta.validation.constraints.*;
import java.time.LocalDate;

public class ConsultationDtos {

    public record ConsultationCreateRequest(
            String rendezVousId,
            @NotNull(message = "L'identifiant du patient est requis") Long patientId,
            @NotBlank(message = "Le nom du patient est requis") @Size(max = 150) String patientNom,
            String cabinetNom,
            LocalDate dateConsultation,
            @NotBlank(message = "Le motif est requis") @Size(max = 500) String motif,
            @Size(max = 1500) String symptomes,
            @Size(max = 2000) String observations,
            @Size(max = 1500) String diagnostic,
            @Size(max = 3000) String compteRendu,
            @Size(max = 2000) String prescriptions,
            @DecimalMin(value = "0.0", message = "Le tarif doit être positif") Double tarifMontant,
            @Size(max = 500) String documentIds,
            String praticienNom
    ) {}

    public record ConsultationUpdateRequest(
            LocalDate dateConsultation,
            @Size(max = 500) String motif,
            @Size(max = 1500) String symptomes,
            @Size(max = 2000) String observations,
            @Size(max = 1500) String diagnostic,
            @Size(max = 3000) String compteRendu,
            @Size(max = 2000) String prescriptions,
            @DecimalMin(value = "0.0", message = "Le tarif doit être positif") Double tarifMontant,
            @Size(max = 500) String documentIds
    ) {}
}
