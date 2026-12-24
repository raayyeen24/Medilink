package tn.esprit.medilink.rendezvous.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.medilink.rendezvous.entity.Consultation;

import java.util.List;
import java.util.Optional;

public interface ConsultationRepository extends JpaRepository<Consultation, String> {
    List<Consultation> findAllByOrderByDateConsultationDescCreatedAtDesc();
    List<Consultation> findByPraticienIdOrderByDateConsultationDescCreatedAtDesc(Long praticienId);
    List<Consultation> findByPatientIdOrderByDateConsultationDescCreatedAtDesc(Long patientId);
    Optional<Consultation> findByRendezVousId(String rendezVousId);
}
