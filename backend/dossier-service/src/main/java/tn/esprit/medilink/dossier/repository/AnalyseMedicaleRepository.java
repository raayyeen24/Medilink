package tn.esprit.medilink.dossier.repository;

import org.springframework.data.mongodb.repository.MongoRepository;
import tn.esprit.medilink.dossier.entity.AnalyseMedicale;

import java.util.List;

public interface AnalyseMedicaleRepository extends MongoRepository<AnalyseMedicale, String> {
    List<AnalyseMedicale> findByPatientIdOrderByDatePrelevementDesc(Long patientId);
    List<AnalyseMedicale> findByPatientIdAndNomAnalyseIgnoreCaseOrderByDatePrelevementAsc(Long patientId, String nomAnalyse);
}
