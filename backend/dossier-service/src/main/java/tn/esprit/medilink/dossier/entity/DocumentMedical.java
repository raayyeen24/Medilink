package tn.esprit.medilink.dossier.entity;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDate;

@Data
@Document(collection = "documents")
public class DocumentMedical {
    @Id
    private String id;
    @NotNull
    private Long patientId;
    @NotBlank
    private String type;      // ORDONNANCE, ANALYSE, COMPTE_RENDU
    @NotBlank
    private String titre;
    private Long auteurId;
    private LocalDate date;
    private String fichier;   // ID du fichier stocké dans GridFS
}
