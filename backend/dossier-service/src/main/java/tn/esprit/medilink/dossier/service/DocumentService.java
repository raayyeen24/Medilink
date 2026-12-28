package tn.esprit.medilink.dossier.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.dossier.entity.DocumentMedical;
import tn.esprit.medilink.dossier.repository.DocumentRepository;

import java.time.LocalDate;
import java.util.List;

@Service
public class DocumentService {
    private final DocumentRepository repository;

    public DocumentService(DocumentRepository repository) {
        this.repository = repository;
    }

    public DocumentMedical ajouter(DocumentMedical d) {
        d.setId(null);
        if (d.getDate() == null) d.setDate(LocalDate.now());
        if (d.getFichier() != null && d.getFichier().isBlank()) d.setFichier(null);
        return repository.save(d);
    }

    public List<DocumentMedical> listerTous() {
        return repository.findAll();
    }

    public List<DocumentMedical> parPatient(Long patientId) {
        return repository.findByPatientId(patientId);
    }

    public List<DocumentMedical> parPatients(List<Long> patientIds) {
        if (patientIds == null || patientIds.isEmpty()) {
            return List.of();
        }
        return repository.findByPatientIdIn(patientIds);
    }

    public DocumentMedical trouver(String id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Document introuvable"));
    }

    public DocumentMedical modifier(String id, DocumentMedical d) {
        DocumentMedical ancien = trouver(id);
        ancien.setType(d.getType());
        ancien.setTitre(d.getTitre());
        if (d.getDate() != null) {
            ancien.setDate(d.getDate());
        }
        if (d.getAuteurId() != null) {
            ancien.setAuteurId(d.getAuteurId());
        }
        if (d.getFichier() != null) {
            ancien.setFichier(d.getFichier().isBlank() ? null : d.getFichier().trim());
        }
        return repository.save(ancien);
    }

    public void supprimer(String id) {
        trouver(id);
        repository.deleteById(id);
    }
}
