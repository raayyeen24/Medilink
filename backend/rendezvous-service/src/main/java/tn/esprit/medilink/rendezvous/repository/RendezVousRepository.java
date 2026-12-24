package tn.esprit.medilink.rendezvous.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.medilink.rendezvous.entity.RendezVous;
import tn.esprit.medilink.rendezvous.entity.StatutRendezVous;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

public interface RendezVousRepository extends JpaRepository<RendezVous, String> {

    List<RendezVous> findAllByOrderByDateDescHeureDesc();

    List<RendezVous> findByPraticienIdOrderByDateDescHeureDesc(Long praticienId);

    List<RendezVous> findByPatientIdOrderByDateDescHeureDesc(Long patientId);

    List<RendezVous> findByPraticienIdAndDateAndStatutNot(
            Long praticienId,
            LocalDate date,
            StatutRendezVous statut
    );

    boolean existsByPraticienIdAndPatientIdAndStatutIn(
            Long praticienId,
            Long patientId,
            Collection<StatutRendezVous> statuts
    );
}
