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
        return repository.save(d);
    }

    public List<DocumentMedical> parPatient(Long patientId) {
        return repository.findByPatientId(patientId);
    }

    public DocumentMedical trouver(String id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Document introuvable"));
    }

    public DocumentMedical modifier(String id, DocumentMedical d) {
        DocumentMedical ancien = trouver(id);
        d.setId(id);
        if (d.getDate() == null) d.setDate(ancien.getDate());
        return repository.save(d);
    }

    public void supprimer(String id) {
        trouver(id);
        repository.deleteById(id);
    }
}
