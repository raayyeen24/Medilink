package tn.esprit.medilink.rendezvous.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import tn.esprit.medilink.rendezvous.config.JwtAuthFilter;
import tn.esprit.medilink.rendezvous.config.JwtUserPrincipal;
import tn.esprit.medilink.rendezvous.dto.CreneauOccupeDto;
import tn.esprit.medilink.rendezvous.dto.PatientRdvSummaryDto;
import tn.esprit.medilink.rendezvous.dto.RendezVousRequest;
import tn.esprit.medilink.rendezvous.dto.RendezVousUpdateRequest;
import tn.esprit.medilink.rendezvous.entity.RendezVous;
import tn.esprit.medilink.rendezvous.entity.StatutRendezVous;
import tn.esprit.medilink.rendezvous.service.RendezVousService;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/rendezvous")
@RequiredArgsConstructor
public class RendezVousController {

    private final RendezVousService service;

    @GetMapping
    public List<RendezVous> list(
            HttpServletRequest httpRequest,
            @RequestParam(required = false) Long patientId,
            @RequestParam(required = false) Long praticienId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) StatutRendezVous statut
    ) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(httpRequest);
        return service.listForUser(principal, patientId, praticienId, date, statut);
    }

    @GetMapping("/creneaux-occupes")
    public List<CreneauOccupeDto> creneauxOccupes(
            @RequestParam Long praticienId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return service.getCreneauxOccupes(praticienId, date);
    }

    @GetMapping("/mes-patients")
    public List<PatientRdvSummaryDto> mesPatients(HttpServletRequest httpRequest) {
        JwtUserPrincipal principal = JwtAuthFilter.requireMedecinOrAdmin(httpRequest);
        return service.listPatientsForPraticien(principal);
    }

    @GetMapping("/mes-patient-ids")
    public List<Long> mesPatientIds(
            HttpServletRequest httpRequest,
            @RequestParam(defaultValue = "false") boolean onlyAuthorized
    ) {
        JwtUserPrincipal principal = JwtAuthFilter.requireMedecinOrAdmin(httpRequest);
        return service.listAuthorizedPatientIds(principal, onlyAuthorized);
    }

    @GetMapping("/autorisation")
    public Map<String, Boolean> verifierAutorisationDossier(
            HttpServletRequest httpRequest,
            @RequestParam Long patientId
    ) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(httpRequest);
        return Map.of("authorized", service.isDossierAuthorized(principal, patientId));
    }

    @GetMapping("/patient/{patientId}")
    public List<RendezVous> listByPatient(
            @PathVariable Long patientId,
            HttpServletRequest httpRequest
    ) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(httpRequest);
        return service.listByPatient(patientId, principal);
    }

    @GetMapping("/praticien/{praticienId}")
    public List<RendezVous> listByPraticien(
            @PathVariable Long praticienId,
            HttpServletRequest httpRequest
    ) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(httpRequest);
        return service.listByPraticien(praticienId, principal);
    }

    @GetMapping("/{id}")
    public RendezVous getById(@PathVariable String id, HttpServletRequest httpRequest) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(httpRequest);
        return service.getByIdForUser(id, principal);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RendezVous create(@Valid @RequestBody RendezVousRequest request, HttpServletRequest httpRequest) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(httpRequest);
        return service.create(request, principal);
    }

    @PutMapping("/{id}")
    public RendezVous update(
            @PathVariable String id,
            @Valid @RequestBody RendezVousUpdateRequest request,
            HttpServletRequest httpRequest
    ) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(httpRequest);
        return service.update(id, request, principal);
    }

    @PatchMapping("/{id}/accepter")
    public RendezVous accepter(@PathVariable String id, HttpServletRequest httpRequest) {
        JwtUserPrincipal principal = JwtAuthFilter.requireMedecinOrAdmin(httpRequest);
        return service.accepter(id, principal);
    }

    @PatchMapping("/{id}/refuser")
    public RendezVous refuser(@PathVariable String id, HttpServletRequest httpRequest) {
        JwtUserPrincipal principal = JwtAuthFilter.requireMedecinOrAdmin(httpRequest);
        return service.refuser(id, principal);
    }

    @PatchMapping("/{id}/terminer")
    public RendezVous terminer(@PathVariable String id, HttpServletRequest httpRequest) {
        JwtUserPrincipal principal = JwtAuthFilter.requireMedecinOrAdmin(httpRequest);
        return service.terminer(id, principal);
    }

    @PatchMapping("/{id}/annuler")
    public RendezVous annuler(@PathVariable String id, HttpServletRequest httpRequest) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(httpRequest);
        return service.annuler(id, principal);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id, HttpServletRequest httpRequest) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(httpRequest);
        service.delete(id, principal);
    }
}
