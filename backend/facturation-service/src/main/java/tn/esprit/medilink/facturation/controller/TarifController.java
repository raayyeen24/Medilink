package tn.esprit.medilink.facturation.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import tn.esprit.medilink.facturation.config.JwtAuthFilter;
import tn.esprit.medilink.facturation.config.JwtUserPrincipal;
import tn.esprit.medilink.facturation.entity.TarifPraticien;
import tn.esprit.medilink.facturation.service.TarifService;

import java.util.List;

@RestController
@RequestMapping("/api/tarifs")
@RequiredArgsConstructor
public class TarifController {

    private final TarifService service;

    @GetMapping
    public List<TarifPraticien> list(HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.listMineOrAll(principal);
    }

    @GetMapping("/praticien/{praticienId}")
    public List<TarifPraticien> listByPraticien(@PathVariable Long praticienId) {
        return service.listPublicByPraticien(praticienId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TarifPraticien create(@Valid @RequestBody TarifPraticien tarif, HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.create(tarif, principal);
    }

    @PutMapping("/{id}")
    public TarifPraticien update(
            @PathVariable String id,
            @Valid @RequestBody TarifPraticien tarif,
            HttpServletRequest request
    ) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        return service.update(id, tarif, principal);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id, HttpServletRequest request) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        service.delete(id, principal);
    }
}
