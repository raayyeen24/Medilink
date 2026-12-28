package tn.esprit.medilink.dossier.repository;

import org.springframework.data.mongodb.repository.MongoRepository;
import tn.esprit.medilink.dossier.entity.DocumentMedical;

import java.util.List;

public interface DocumentRepository extends MongoRepository<DocumentMedical, String> {
    List<DocumentMedical> findByPatientId(Long patientId);
    List<DocumentMedical> findByPatientIdIn(List<Long> patientIds);
    List<DocumentMedical> findByFichier(String fichier);
}
