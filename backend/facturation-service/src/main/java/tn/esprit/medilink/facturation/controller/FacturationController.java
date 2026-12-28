package tn.esprit.medilink.facturation.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import tn.esprit.medilink.facturation.config.JwtAuthFilter;
import tn.esprit.medilink.facturation.config.JwtUserPrincipal;
import tn.esprit.medilink.facturation.dto.*;
import tn.esprit.medilink.facturation.service.FacturationService;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class FacturationController {

    private final FacturationService service;

    @GetMapping("/factures")
    public List<FactureResponseDto> listFactures(
            HttpServletRequest request,
            @RequestParam(required = false) Long patientId,
            @RequestParam(required = false) String statut
    ) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.listFactures(principal, patientId, statut);
    }

    @GetMapping("/factures/{id}")
    public FactureResponseDto getFacture(@PathVariable String id, HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.getFacture(id, principal);
    }

    @PostMapping("/factures")
    @ResponseStatus(HttpStatus.CREATED)
    public FactureResponseDto createFacture(@Valid @RequestBody FactureRequestDto facture, HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.createFacture(facture, principal);
    }

    @PutMapping("/factures/{id}")
    public FactureResponseDto updateFacture(@PathVariable String id, @Valid @RequestBody FactureRequestDto facture, HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.updateFacture(id, facture, principal);
    }

    @PatchMapping("/factures/{id}/cnam")
    public FactureResponseDto updateCnamStatus(
            @PathVariable String id,
            @Valid @RequestBody CnamConfirmationRequest body,
            HttpServletRequest request
    ) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.updateCnamStatus(id, body, principal);
    }

    @PatchMapping("/factures/{id}/annuler")
    public FactureResponseDto annulerFacture(@PathVariable String id, HttpServletRequest request) {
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
    public List<PaiementResponseDto> listPaiements(@RequestParam(required = false) String factureId, HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.listPaiements(principal, factureId);
    }

    @PostMapping("/paiements")
    @ResponseStatus(HttpStatus.CREATED)
    public PaiementResponseDto createPaiement(@Valid @RequestBody PaiementRequestDto paiement, HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.enregistrerPaiement(paiement, principal);
    }
}
