package tn.esprit.medilink.facturation.entity;

import jakarta.persistence.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "factures")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Facture {

    @Id
    @Column(length = 64)
    private String id;

    @Column(nullable = false, unique = true, length = 64)
    private String numero;

    @NotNull(message = "L'identifiant du patient est obligatoire")
    @Column(nullable = false)
    private Long patientId;

    @NotBlank(message = "Le nom du patient est obligatoire")
    @Column(nullable = false, length = 150)
    private String patientNom;

    @NotBlank(message = "Le nom du praticien est obligatoire")
    @Column(nullable = false, length = 150)
    private String praticienNom;

    private Long praticienId;

    @Column(length = 64)
    private String consultationId;

    @Column(length = 64)
    private String rendezVousId;

    @Column(length = 64)
    private String tarifId;

    @Column(length = 150)
    private String cabinetNom;

    @Column(length = 500)
    private String description;

    @Column(nullable = false)
    private LocalDate dateEmission;

    @Column(nullable = false)
    private LocalDate dateEcheance;

    @DecimalMin(value = "0.0", message = "Le montant HT doit être positif")
    @Column(nullable = false)
    private Double montantHT;

    @DecimalMin(value = "0.0", message = "La TVA doit être positive")
    @Column(nullable = false)
    private Double tva;

    @DecimalMin(value = "0.0", message = "Le montant TTC doit être positif")
    @Column(nullable = false)
    private Double montantTTC;

    @Pattern(regexp = "PAYEE|EN_ATTENTE|NON_PAYEE|EN_RETARD|ANNULEE", message = "Statut de facture invalide")
    @Column(nullable = false, length = 32)
    private String statut;

    @Valid
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "facture_lignes", joinColumns = @JoinColumn(name = "facture_id"))
    @Builder.Default
    private List<LigneFacture> lignes = new ArrayList<>();

    private String modePaiement;

    @PrePersist
    public void prePersist() {
        if (this.id == null || this.id.isBlank()) {
            this.id = "FAC-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        }
        if (this.numero == null || this.numero.isBlank()) {
            this.numero = "ML-" + LocalDate.now().getYear() + "-" + UUID.randomUUID().toString().substring(0, 5).toUpperCase();
        }
        if (this.dateEmission == null) {
            this.dateEmission = LocalDate.now();
        }
        if (this.dateEcheance == null) {
            this.dateEcheance = this.dateEmission.plusDays(15);
        }
        if (this.statut == null || this.statut.isBlank()) {
            this.statut = "EN_ATTENTE";
        }
        if (this.tva == null) {
            this.tva = 19.0;
        }
    }
}
