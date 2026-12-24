package tn.esprit.medilink.facturation.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import tn.esprit.medilink.facturation.config.JwtAuthFilter;
import tn.esprit.medilink.facturation.config.JwtUserPrincipal;
import tn.esprit.medilink.facturation.entity.Facture;
import tn.esprit.medilink.facturation.entity.Paiement;
import tn.esprit.medilink.facturation.service.FacturationService;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class FacturationController {

    private final FacturationService service;

    @GetMapping("/factures")
    public List<Facture> listFactures(
            HttpServletRequest request,
            @RequestParam(required = false) Long patientId,
            @RequestParam(required = false) String statut
    ) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.listFactures(principal, patientId, statut);
    }

    @GetMapping("/factures/{id}")
    public Facture getFacture(@PathVariable String id, HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.getFacture(id, principal);
    }

    @PostMapping("/factures")
    @ResponseStatus(HttpStatus.CREATED)
    public Facture createFacture(@Valid @RequestBody Facture facture, HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.createFacture(facture, principal);
    }

    @PutMapping("/factures/{id}")
    public Facture updateFacture(@PathVariable String id, @Valid @RequestBody Facture facture, HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.updateFacture(id, facture, principal);
    }

    @PatchMapping("/factures/{id}/annuler")
    public Facture annulerFacture(@PathVariable String id, HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.annulerFacture(id, principal);
    }

    @DeleteMapping("/factures/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteFacture(@PathVariable String id, HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        service.deleteFacture(id, principal);
    }

    @GetMapping("/paiements")
    public List<Paiement> listPaiements(@RequestParam(required = false) String factureId, HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.listPaiements(principal, factureId);
    }

    @PostMapping("/paiements")
    @ResponseStatus(HttpStatus.CREATED)
    public Paiement createPaiement(@Valid @RequestBody Paiement paiement, HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.enregistrerPaiement(paiement, principal);
    }
}
