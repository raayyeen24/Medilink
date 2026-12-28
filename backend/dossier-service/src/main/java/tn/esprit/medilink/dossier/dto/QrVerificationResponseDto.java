package tn.esprit.medilink.dossier.dto;

import java.time.Instant;
import java.util.List;

public record QrVerificationResponseDto(
        boolean valide,
        String statut,
        String identifiantMedical,
        Instant dateExpiration,
        boolean accesUrgence,
        String groupeSanguin,
        List<String> allergies,
        List<String> traitements,
        List<String> antecedents,
        String contactUrgence,
        String message
) {
}
