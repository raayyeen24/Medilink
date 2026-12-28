package tn.esprit.medilink.dossier.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import tn.esprit.medilink.dossier.config.JwtUserPrincipal;
import tn.esprit.medilink.dossier.dto.AnalyseHistoriqueDto;
import tn.esprit.medilink.dossier.entity.AnalyseMedicale;
import tn.esprit.medilink.dossier.service.AnalyseMedicaleService;
import tn.esprit.medilink.dossier.service.DossierAccessService;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/analyses")
public class AnalyseMedicaleController {

    private final AnalyseMedicaleService service;
    private final DossierAccessService accessService;

    public AnalyseMedicaleController(AnalyseMedicaleService service, DossierAccessService accessService) {
        this.service = service;
        this.accessService = accessService;
    }

    @GetMapping("/patient/{patientId}")
    public List<AnalyseMedicale> listByPatient(
            @PathVariable Long patientId,
            @RequestParam(required = false) String categorie,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String q,
            HttpServletRequest request
    ) {
        accessService.assertCanAccessPrivateMedicalData(request, patientId);
        return service.listByPatient(patientId, categorie, from, to, q);
    }

    @GetMapping("/patient/{patientId}/historique")
    public AnalyseHistoriqueDto historique(
            @PathVariable Long patientId,
            @RequestParam String nom,
            HttpServletRequest request
    ) {
        accessService.assertCanAccessPrivateMedicalData(request, patientId);
        return service.getHistorique(patientId, nom);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AnalyseMedicale create(@Valid @RequestBody AnalyseMedicale analyse, HttpServletRequest request) {
        JwtUserPrincipal principal = accessService.assertCanAccessPrivateMedicalData(request, analyse.getPatientId());
        return service.create(analyse, principal);
    }

    @PutMapping("/{id}")
    public AnalyseMedicale update(
            @PathVariable String id,
            @Valid @RequestBody AnalyseMedicale analyse,
            HttpServletRequest request
    ) {
        AnalyseMedicale existing = service.findById(id);
        JwtUserPrincipal principal = accessService.assertCanAccessPrivateMedicalData(request, existing.getPatientId());
        return service.update(id, analyse, principal);
    }

    @PatchMapping("/{id}/valider")
    public AnalyseMedicale valider(
            @PathVariable String id,
            @RequestBody(required = false) Map<String, Object> body,
            HttpServletRequest request
    ) {
        AnalyseMedicale existing = service.findById(id);
        JwtUserPrincipal principal = accessService.assertCanAccessPrivateMedicalData(request, existing.getPatientId());
        boolean approuve = body == null || !Boolean.FALSE.equals(body.get("approuve"));
        return service.valider(id, approuve, principal);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id, HttpServletRequest request) {
        AnalyseMedicale existing = service.findById(id);
        accessService.assertCanAccessPrivateMedicalData(request, existing.getPatientId());
        service.delete(id);
    }
}
