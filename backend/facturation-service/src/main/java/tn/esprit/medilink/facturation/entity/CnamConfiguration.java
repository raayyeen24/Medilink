package tn.esprit.medilink.facturation.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "cnam_configuration")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CnamConfiguration {

    public static final Long SINGLETON_ID = 1L;

    @Id
    private Long id;

    @NotNull(message = "Le taux de remboursement CNAM est obligatoire")
    @DecimalMin(value = "0.00", message = "Le taux CNAM doit être supérieur ou égal à 0%")
    @DecimalMax(value = "100.00", message = "Le taux CNAM doit être inférieur ou égal à 100%")
    @Column(name = "taux_remboursement", nullable = false, precision = 5, scale = 2)
    private BigDecimal tauxRemboursement;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @Column(name = "updated_by", length = 150)
    private String updatedBy;
}
