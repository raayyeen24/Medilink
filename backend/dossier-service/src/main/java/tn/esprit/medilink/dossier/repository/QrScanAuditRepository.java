package tn.esprit.medilink.dossier.repository;

import org.springframework.data.mongodb.repository.MongoRepository;
import tn.esprit.medilink.dossier.entity.QrScanAudit;

import java.util.List;

public interface QrScanAuditRepository extends MongoRepository<QrScanAudit, String> {
    List<QrScanAudit> findByPatientIdOrderByTimestampDesc(Long patientId);
    List<QrScanAudit> findTop100ByOrderByTimestampDesc();
}
