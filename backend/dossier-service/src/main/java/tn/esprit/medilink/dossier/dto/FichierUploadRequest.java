package tn.esprit.medilink.dossier.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FichierUploadRequest {

    @NotNull(message = "patientId est obligatoire")
    @Positive(message = "patientId doit être positif")
    private Long patientId;

    private String documentId;

    @Size(max = 255, message = "La description ne doit pas dépasser 255 caractères")
    private String description;
}
