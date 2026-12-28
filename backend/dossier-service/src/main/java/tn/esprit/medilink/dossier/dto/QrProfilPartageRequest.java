package tn.esprit.medilink.dossier.dto;

import java.time.Instant;
import java.util.List;

public record QrProfilPartageRequest(
        String groupeSanguin,
        List<String> allergies,
        List<String> traitements,
        List<String> antecedents,
        String contactUrgence,
        boolean partagerGroupeSanguin,
        boolean partagerAllergies,
        boolean partagerTraitements,
        boolean partagerAntecedents,
        boolean partagerContactUrgence
) {
}
