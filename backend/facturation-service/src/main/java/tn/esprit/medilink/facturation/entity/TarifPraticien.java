package tn.esprit.medilink.facturation.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "tarifs_praticien")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TarifPraticien {

    @Id
    @Column(length = 64)
    private String id;

    @Column(nullable = false)
    private Long praticienId;

    @NotBlank(message = "Le nom du tarif est obligatoire")
    @Size(max = 120, message = "Le nom ne doit pas dépasser 120 caractères")
    @Column(nullable = false, length = 120)
    private String nom;

    @Size(max = 40)
    @Column(length = 40)
    private String typeConsultation;

    @Size(max = 500)
    @Column(length = 500)
    private String description;

    @NotNull(message = "Le montant HT est obligatoire")
    @DecimalMin(value = "0.01", message = "Le montant HT doit être strictement positif")
    @Column(nullable = false)
    private Double montantHT;

    @DecimalMin(value = "0.0", message = "La TVA doit être positive")
    @DecimalMax(value = "100.0", message = "La TVA ne peut pas dépasser 100%")
    @Column(nullable = false)
    @Builder.Default
    private Double tva = 7.0;

    @Column(nullable = false)
    @Builder.Default
    private Boolean actif = true;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        if (this.id == null || this.id.isBlank()) {
            this.id = "TAR-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        }
        if (this.tva == null) {
            this.tva = 7.0;
        }
        if (this.actif == null) {
            this.actif = true;
        }
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
    }
}
