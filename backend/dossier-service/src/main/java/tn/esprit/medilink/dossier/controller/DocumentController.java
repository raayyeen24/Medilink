package tn.esprit.medilink.dossier.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import tn.esprit.medilink.dossier.entity.DocumentMedical;
import tn.esprit.medilink.dossier.service.DocumentService;

import java.util.List;

@RestController
@RequestMapping("/api/documents")
public class DocumentController {
    private final DocumentService service;

    public DocumentController(DocumentService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public DocumentMedical ajouter(@Valid @RequestBody DocumentMedical d) {
        return service.ajouter(d);
    }

    @GetMapping("/patient/{patientId}")
    public List<DocumentMedical> parPatient(@PathVariable("patientId") Long patientId) {
        return service.parPatient(patientId);
    }

    @GetMapping("/{id}")
    public DocumentMedical trouver(@PathVariable("id") String id) {
        return service.trouver(id);
    }

    @PutMapping("/{id}")
    public DocumentMedical modifier(@PathVariable("id") String id, @Valid @RequestBody DocumentMedical d) {
        return service.modifier(id, d);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void supprimer(@PathVariable("id") String id) {
        service.supprimer(id);
    }
}
