package tn.esprit.medilink.rendezvous.entity;

import com.fasterxml.jackson.annotation.JsonFormat;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "rendezvous")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RendezVous {

    @Id
    @Column(length = 64)
    private String id;

    @Column(nullable = false)
    private Long patientId;

    @Column(nullable = false)
    private String patientNom;

    @Column(nullable = false)
    private Long praticienId;

    @Column(nullable = false)
    private String praticienNom;

    private String specialite;

    private String cabinetNom;

    @Column(nullable = false)
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate date;

    @Column(nullable = false, length = 5)
    private String heure;

    @Column(nullable = false)
    private Integer dureeMinutes;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private TypeConsultation type;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private StatutRendezVous statut;

    @Column(nullable = false, length = 500)
    private String motif;

    private String adresseDomicile;

    private Double latitude;

    private Double longitude;

    @Column(length = 1000)
    private String notes;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        if (this.id == null || this.id.isBlank()) {
            this.id = "RDV-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        }
        if (this.statut == null) {
            this.statut = StatutRendezVous.EN_ATTENTE;
        }
        if (this.type == null) {
            this.type = TypeConsultation.CABINET;
        }
        if (this.dureeMinutes == null || this.dureeMinutes <= 0) {
            this.dureeMinutes = 30;
        }
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
    }
}
