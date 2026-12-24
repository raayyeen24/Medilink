package tn.esprit.medilink.cabinet.entity;

import jakarta.persistence.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "cabinets")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Cabinet {

    @Id
    @Column(length = 64)
    private String id;

    @NotBlank(message = "Le nom du cabinet est obligatoire")
    @Size(min = 2, max = 150, message = "Le nom doit contenir entre 2 et 150 caractères")
    @Column(nullable = false, length = 150)
    private String nom;

    @NotBlank(message = "Le type d'établissement est obligatoire")
    @Pattern(regexp = "CABINET|CLINIQUE|CENTRE_MEDICAL", message = "Type invalide (CABINET, CLINIQUE ou CENTRE_MEDICAL)")
    @Column(nullable = false, length = 32)
    private String type;

    @NotBlank(message = "L'adresse est obligatoire")
    @Size(max = 255, message = "L'adresse ne doit pas dépasser 255 caractères")
    @Column(nullable = false)
    private String adresse;

    @NotBlank(message = "La ville est obligatoire")
    @Size(max = 100, message = "La ville ne doit pas dépasser 100 caractères")
    @Column(nullable = false, length = 100)
    private String ville;

    @NotBlank(message = "Le téléphone est obligatoire")
    @Pattern(regexp = "^[+0-9\\s.-]{8,20}$", message = "Format de téléphone invalide")
    @Column(nullable = false, length = 32)
    private String telephone;

    @NotBlank(message = "L'email est obligatoire")
    @Email(message = "Format d'email invalide")
    @Column(nullable = false, length = 150)
    private String email;

    @Size(max = 120)
    private String horaires;

    private Long proprietaireId;

    private Double latitude;

    private Double longitude;

    @Size(max = 1000)
    private String description;

    @Min(value = 0, message = "Le nombre de praticiens doit être positif")
    private Integer nbPraticiens;

    @Min(value = 0, message = "Le nombre de locaux doit être positif")
    private Integer nbLocaux;

    @Min(value = 0)
    @Max(value = 100)
    private Integer tauxOccupation;

    @Pattern(regexp = "ACTIF|EN_RENOVATION|INACTIF", message = "Statut invalide")
    @Column(nullable = false, length = 32)
    private String statut;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "cabinet_specialites", joinColumns = @JoinColumn(name = "cabinet_id"))
    @Column(name = "specialite")
    @Builder.Default
    private List<String> specialites = new ArrayList<>();

    @Valid
    @OneToMany(cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    @JoinColumn(name = "cabinet_id")
    @Builder.Default
    private List<LocalCabinet> locaux = new ArrayList<>();

    @PrePersist
    public void prePersist() {
        if (this.id == null || this.id.isBlank()) {
            this.id = "CAB-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        }
        if (this.statut == null || this.statut.isBlank()) {
            this.statut = "ACTIF";
        }
        if (this.nbPraticiens == null) {
            this.nbPraticiens = 1;
        }
        if (this.nbLocaux == null) {
            this.nbLocaux = this.locaux != null ? this.locaux.size() : 0;
        }
        if (this.tauxOccupation == null) {
            this.tauxOccupation = 0;
        }
    }
}
