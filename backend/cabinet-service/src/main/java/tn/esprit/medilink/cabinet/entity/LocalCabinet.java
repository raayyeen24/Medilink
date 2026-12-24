package tn.esprit.medilink.cabinet.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "locaux_cabinet")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LocalCabinet {

    @Id
    @Column(length = 64)
    private String id;

    @NotBlank(message = "Le nom du local est obligatoire")
    @Column(nullable = false, length = 120)
    private String nom;

    @Pattern(regexp = "CONSULTATION|IMAGERIE|ANALYSES|SOINS", message = "Type de local invalide")
    @Column(nullable = false, length = 32)
    private String type;

    private String etage;

    @Min(value = 1, message = "La superficie doit être positive")
    private Integer superficieM2;

    @Pattern(regexp = "DISPONIBLE|OCCUPE|MAINTENANCE", message = "Statut de local invalide")
    @Column(nullable = false, length = 32)
    private String statut;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "local_equipements", joinColumns = @JoinColumn(name = "local_id"))
    @Column(name = "equipement")
    @Builder.Default
    private List<String> equipements = new ArrayList<>();

    @PrePersist
    public void prePersist() {
        if (this.id == null || this.id.isBlank()) {
            this.id = "LOC-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        }
        if (this.statut == null || this.statut.isBlank()) {
            this.statut = "DISPONIBLE";
        }
        if (this.type == null || this.type.isBlank()) {
            this.type = "CONSULTATION";
        }
    }
}
