package tn.esprit.medilink.rendezvous.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Entity
@Table(name = "disponibilites_praticien")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DisponibilitePraticien {

    @Id
    @Column(length = 64)
    private String id;

    @Column(nullable = false)
    private Long praticienId;

    /** 1 = Lundi ... 7 = Dimanche */
    @Min(1)
    @Max(7)
    @Column(nullable = false)
    private Integer jourIndex;

    @Column(nullable = false, length = 20)
    private String jourSemaine;

    @NotBlank
    @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$")
    @Column(nullable = false, length = 5)
    private String debut;

    @NotBlank
    @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$")
    @Column(nullable = false, length = 5)
    private String fin;

    @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$")
    @Column(length = 5)
    private String pauseDebut;

    @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$")
    @Column(length = 5)
    private String pauseFin;

    @Min(10)
    @Max(120)
    @Column(nullable = false)
    private Integer dureeMinutes;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private TypeConsultation type;

    @Column(nullable = false)
    private Boolean actif;

    @PrePersist
    public void prePersist() {
        if (this.id == null || this.id.isBlank()) {
            this.id = "DISP-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        }
        if (this.dureeMinutes == null) {
            this.dureeMinutes = 30;
        }
        if (this.type == null) {
            this.type = TypeConsultation.CABINET;
        }
        if (this.actif == null) {
            this.actif = true;
        }
    }
}
