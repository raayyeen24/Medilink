package tn.esprit.medilink.rendezvous.entity;

import com.fasterxml.jackson.annotation.JsonFormat;
import jakarta.persistence.*;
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
@Table(name = "indisponibilites_praticien")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class IndisponibilitePraticien {

    @Id
    @Column(length = 64)
    private String id;

    @Column(nullable = false)
    private Long praticienId;

    @NotNull
    @JsonFormat(pattern = "yyyy-MM-dd")
    @Column(nullable = false)
    private LocalDate dateDebut;

    @NotNull
    @JsonFormat(pattern = "yyyy-MM-dd")
    @Column(nullable = false)
    private LocalDate dateFin;

    @Column(nullable = false)
    private Boolean journeeEntiere;

    @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$")
    @Column(length = 5)
    private String heureDebut;

    @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$")
    @Column(length = 5)
    private String heureFin;

    @NotBlank
    @Pattern(regexp = "CONGE|BLOCAGE|PAUSE_EXCEPTIONNELLE")
    @Column(nullable = false, length = 32)
    private String type;

    @Column(length = 255)
    private String motif;

    @PrePersist
    public void prePersist() {
        if (this.id == null || this.id.isBlank()) {
            this.id = "INDISP-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        }
        if (this.journeeEntiere == null) {
            this.journeeEntiere = true;
        }
        if (this.type == null || this.type.isBlank()) {
            this.type = "BLOCAGE";
        }
    }
}
