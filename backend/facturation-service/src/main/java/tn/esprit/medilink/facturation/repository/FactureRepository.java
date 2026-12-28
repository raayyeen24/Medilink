package tn.esprit.medilink.facturation.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.medilink.facturation.entity.Facture;

import java.util.List;

public interface FactureRepository extends JpaRepository<Facture, String> {
    boolean existsByNumeroIgnoreCase(String numero);
    boolean existsByConsultationId(String consultationId);
    List<Facture> findByPatientIdOrderByDateEmissionDesc(Long patientId);
    List<Facture> findByPraticienIdOrderByDateEmissionDesc(Long praticienId);
    List<Facture> findAllByOrderByDateEmissionDesc();
}
