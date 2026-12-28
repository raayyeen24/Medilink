package tn.esprit.medilink.dossier.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.dossier.config.JwtAuthFilter;
import tn.esprit.medilink.dossier.config.JwtUserPrincipal;
import tn.esprit.medilink.dossier.config.RabbitMqConfig;
import tn.esprit.medilink.dossier.entity.DocumentMedical;
import tn.esprit.medilink.dossier.messaging.DossierEventPublisher;
import tn.esprit.medilink.dossier.service.DocumentService;
import tn.esprit.medilink.dossier.service.DossierAccessService;

import java.util.List;

@RestController
@RequestMapping("/api/documents")
public class DocumentController {
    private final DocumentService service;
    private final DossierAccessService accessService;
    private final DossierEventPublisher eventPublisher;

    public DocumentController(DocumentService service, DossierAccessService accessService, DossierEventPublisher eventPublisher) {
        this.service = service;
        this.accessService = accessService;
        this.eventPublisher = eventPublisher;
    }

    @GetMapping("/ping")
    public String ping() {
        return "dossier-service OK";
    }

    @GetMapping
    public List<DocumentMedical> lister(
            @RequestParam(value = "patientId", required = false) Long patientId,
            HttpServletRequest request
    ) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        if (principal.isAdmin()) {
            return patientId != null ? service.parPatient(patientId) : service.listerTous();
        }
        if (principal.isMedecin()) {
            if (patientId != null) {
                accessService.assertCanAccessPatient(request, patientId);
                return service.parPatient(patientId);
            }
            List<Long> allowedIds = accessService.getAuthorizedPatientIdsForMedecin(request);
            return service.parPatients(allowedIds);
        }
        if (!principal.isPatient() || principal.userId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Accès refusé : rôle utilisateur non autorisé pour consulter ces documents."
            );
        }
        return service.parPatient(principal.userId());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public DocumentMedical ajouter(@Valid @RequestBody DocumentMedical d, HttpServletRequest request) {
        JwtUserPrincipal principal = accessService.assertCanAccessPatient(request, d.getPatientId());
        if (!principal.isAdmin()) {
            d.setAuteurId(principal.userId());
        }
        DocumentMedical saved = service.ajouter(d);
        eventPublisher.publishDocumentEvent("DossierDocumentCreatedEvent", RabbitMqConfig.RK_DOSSIER_DOCUMENT_CREATED, saved);
        return saved;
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
        DocumentMedical updated = service.modifier(id, d);
        eventPublisher.publishDocumentEvent("DossierDocumentUpdatedEvent", RabbitMqConfig.RK_DOSSIER_DOCUMENT_UPDATED, updated);
        return updated;
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void supprimer(@PathVariable("id") String id, HttpServletRequest request) {
        DocumentMedical existing = service.trouver(id);
        accessService.assertCanAccessPatient(request, existing.getPatientId());
        service.supprimer(id);
        eventPublisher.publishDocumentEvent("DossierDocumentDeletedEvent", RabbitMqConfig.RK_DOSSIER_DOCUMENT_DELETED, existing);
    }
}
