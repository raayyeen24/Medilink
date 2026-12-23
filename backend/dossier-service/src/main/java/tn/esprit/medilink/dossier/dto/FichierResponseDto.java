package tn.esprit.medilink.dossier.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FichierResponseDto {
    private String id;
    private String nomFichier;
    private String contentType;
    private long tailleOctets;
    private Long patientId;
    private String documentId;
    private String description;
    private Instant dateUpload;
}
