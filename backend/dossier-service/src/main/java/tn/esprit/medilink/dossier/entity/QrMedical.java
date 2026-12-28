package tn.esprit.medilink.dossier.entity;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "qr_medicaux")
public class QrMedical {

    @Id
    private String id;

    @Indexed(unique = true)
    private Long patientId;

    @Indexed(unique = true)
    private String identifiantMedical;

    @Indexed
    private String tokenHash; // SHA-256 hex (jamais le token brut ni les données médicales)

    @Builder.Default
    private String statut = "ACTIF"; // ACTIF, REVOQUE

    private Instant dateCreation;

    private Instant dateExpiration;

    // Informations médicales d'urgence explicitement renseignées par le patient / médecin
    private String groupeSanguin;
    private boolean groupeSanguinVerifie;

    @Builder.Default
    private List<String> allergies = new ArrayList<>();

    @Builder.Default
    private List<String> traitements = new ArrayList<>();

    @Builder.Default
    private List<String> antecedents = new ArrayList<>();

    private String contactUrgence;

    // Consentements granulaires de partage lors du scan QR
    private boolean partagerGroupeSanguin;
    private boolean partagerAllergies;
    private boolean partagerTraitements;
    private boolean partagerAntecedents;
    private boolean partagerContactUrgence;
}
