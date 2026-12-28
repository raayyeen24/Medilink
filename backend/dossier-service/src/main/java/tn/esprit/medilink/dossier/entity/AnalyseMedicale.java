package tn.esprit.medilink.dossier.entity;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "analyses_medicales")
public class AnalyseMedicale {

    @Id
    private String id;

    @NotNull(message = "L'identifiant patient est obligatoire")
    @Indexed
    private Long patientId;

    @NotBlank(message = "Le nom de l'analyse est obligatoire")
    private String nomAnalyse;

    @NotBlank(message = "La catégorie est obligatoire")
    private String categorie; // HEMATOLOGIE, BIOCHIMIE, HORMONOLOGIE, IMMUNOLOGIE, MICROBIOLOGIE, AUTRE

    private Double valeurNumerique;

    private String resultatTextuel;

    private String unite;

    private Double valeurMinRef;

    private Double valeurMaxRef;

    private LocalDate datePrelevement;

    private String laboratoire;

    private Long medecinId;

    private String documentId;

    private String fichierId;

    @Builder.Default
    private String statutValidation = "EN_ATTENTE_VALIDATION"; // EN_ATTENTE_VALIDATION, VALIDE, REJETE

    private boolean horsReference;

    @Builder.Default
    private String provenance = "MANUEL"; // MANUEL, OCR

    private Long validatedBy;

    private Instant validatedAt;

    private Instant createdAt;

    private Instant updatedAt;
}
