package tn.esprit.medilink.dossier.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.dossier.config.JwtUserPrincipal;
import tn.esprit.medilink.dossier.entity.DocumentMedical;
import tn.esprit.medilink.dossier.service.DocumentService;
import tn.esprit.medilink.dossier.service.DossierAccessService;

import java.util.List;

@RestController
@RequestMapping("/api/documents")
public class DocumentController {
    private final DocumentService service;
    private final DossierAccessService accessService;

    public DocumentController(DocumentService service, DossierAccessService accessService) {
        this.service = service;
        this.accessService = accessService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public DocumentMedical ajouter(@Valid @RequestBody DocumentMedical d, HttpServletRequest request) {
        JwtUserPrincipal principal = accessService.assertCanAccessPatient(request, d.getPatientId());
        if (principal.isMedecin()) {
            d.setAuteurId(principal.userId());
        }
        return service.ajouter(d);
    }

    @GetMapping("/patient/{patientId}")
    public List<DocumentMedical> parPatient(
            @PathVariable("patientId") Long patientId,
            HttpServletRequest request
    ) {
        accessService.assertCanAccessPatient(request, patientId);
        return service.parPatient(patientId);
    }

    @GetMapping("/{id}")
    public DocumentMedical trouver(@PathVariable("id") String id, HttpServletRequest request) {
        DocumentMedical doc = service.trouver(id);
        accessService.assertCanAccessPatient(request, doc.getPatientId());
        return doc;
    }

    @PutMapping("/{id}")
    public DocumentMedical modifier(
            @PathVariable("id") String id,
            @Valid @RequestBody DocumentMedical d,
            HttpServletRequest request
    ) {
        DocumentMedical existing = service.trouver(id);
        accessService.assertCanAccessPatient(request, existing.getPatientId());
        if (d.getPatientId() != null && !d.getPatientId().equals(existing.getPatientId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Impossible de changer le patient d'un document.");
        }
        return service.modifier(id, d);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void supprimer(@PathVariable("id") String id, HttpServletRequest request) {
        DocumentMedical existing = service.trouver(id);
        accessService.assertCanAccessPatient(request, existing.getPatientId());
        service.supprimer(id);
    }
}
