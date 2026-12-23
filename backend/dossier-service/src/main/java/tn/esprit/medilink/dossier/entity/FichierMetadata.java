package tn.esprit.medilink.dossier.entity;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FichierMetadata {
    private Long patientId;
    private String documentId;
    private String description;
    private String originalFilename;
    private String contentType;
    private long size;
    private Instant uploadedAt;
}
