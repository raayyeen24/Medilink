package tn.esprit.medilink.dossier.repository;

import org.springframework.data.mongodb.repository.MongoRepository;
import tn.esprit.medilink.dossier.entity.QrMedical;

import java.util.Optional;

public interface QrMedicalRepository extends MongoRepository<QrMedical, String> {
    Optional<QrMedical> findByPatientId(Long patientId);
    Optional<QrMedical> findByTokenHash(String tokenHash);
}
