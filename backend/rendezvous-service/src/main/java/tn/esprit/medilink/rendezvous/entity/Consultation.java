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
@Table(name = "consultations")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Consultation {

    @Id
    @Column(length = 64)
    private String id;

    @Column(length = 64)
    private String rendezVousId;

    @Column(nullable = false)
    private Long patientId;

    @Column(nullable = false, length = 150)
    private String patientNom;

    @Column(nullable = false)
    private Long praticienId;

    @Column(nullable = false, length = 150)
    private String praticienNom;

    @Column(length = 150)
    private String cabinetNom;

    @Column(nullable = false)
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate dateConsultation;

    @Column(nullable = false, length = 500)
    private String motif;

    @Column(length = 1500)
    private String symptomes;

    @Column(length = 2000)
    private String observations;

    @Column(length = 1500)
    private String diagnostic;

    @Column(length = 3000)
    private String compteRendu;

    @Column(length = 2000)
    private String prescriptions;

    private Double tarifMontant;

    @Column(length = 500)
    private String documentIds;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    public void prePersist() {
        if (this.id == null || this.id.isBlank()) {
            this.id = "CONS-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        }
        if (this.dateConsultation == null) {
            this.dateConsultation = LocalDate.now();
        }
        LocalDateTime now = LocalDateTime.now();
        if (this.createdAt == null) this.createdAt = now;
        if (this.updatedAt == null) this.updatedAt = now;
    }

    @PreUpdate
    public void preUpdate() {
        this.updatedAt = LocalDateTime.now();
    }
}
