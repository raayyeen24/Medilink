package tn.esprit.medilink.facturation.entity;

import jakarta.persistence.Embeddable;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Embeddable
@Data
@NoArgsConstructor
@AllArgsConstructor
public class LigneFacture {

    @NotBlank(message = "Le libellé de la ligne est obligatoire")
    private String libelle;

    @NotNull
    @Min(value = 1, message = "La quantité doit être au moins 1")
    private Integer quantite;

    @NotNull
    @DecimalMin(value = "0.0", inclusive = false, message = "Le prix unitaire doit être positif")
    private Double prixUnitaire;
}
