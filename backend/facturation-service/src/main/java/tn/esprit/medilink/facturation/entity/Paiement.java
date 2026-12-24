package tn.esprit.medilink.facturation.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "paiements")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Paiement {

    @Id
    @Column(length = 64)
    private String id;

    @NotBlank(message = "L'identifiant de la facture est obligatoire")
    @Column(nullable = false, length = 64)
    private String factureId;

    private String factureNumero;

    private String patientNom;

    @Column(nullable = false)
    private LocalDate date;

    @NotNull(message = "Le montant est obligatoire")
    @DecimalMin(value = "0.01", message = "Le montant du paiement doit être strictement positif")
    @Column(nullable = false)
    private Double montant;

    @NotBlank(message = "La méthode de paiement est obligatoire")
    @Pattern(regexp = "CARTE|VIREMENT|ESPECES|CHEQUE", message = "Méthode invalide (CARTE, VIREMENT, ESPECES, CHEQUE)")
    @Column(nullable = false, length = 32)
    private String methode;

    @Column(nullable = false, length = 80)
    private String reference;

    @Pattern(regexp = "VALIDE|EN_COURS|ECHOUE", message = "Statut de paiement invalide")
    @Column(nullable = false, length = 32)
    private String statut;

    @PrePersist
    public void prePersist() {
        if (this.id == null || this.id.isBlank()) {
            this.id = "PAY-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        }
        if (this.date == null) {
            this.date = LocalDate.now();
        }
        if (this.reference == null || this.reference.isBlank()) {
            this.reference = "REF-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        }
        if (this.statut == null || this.statut.isBlank()) {
            this.statut = "VALIDE";
        }
    }
}
