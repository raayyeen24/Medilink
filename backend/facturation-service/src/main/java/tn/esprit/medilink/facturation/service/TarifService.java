package tn.esprit.medilink.facturation.service;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.facturation.config.JwtUserPrincipal;
import tn.esprit.medilink.facturation.entity.TarifPraticien;
import tn.esprit.medilink.facturation.repository.TarifPraticienRepository;

import java.util.List;

@Service
@RequiredArgsConstructor
public class TarifService {

    private final TarifPraticienRepository repository;

    public List<TarifPraticien> listMineOrAll(JwtUserPrincipal principal) {
        if (principal.isAdmin()) {
            return repository.findAllByOrderByPraticienIdAscNomAsc();
        }
        if (principal.isMedecin()) {
            return repository.findByPraticienIdOrderByNomAsc(principal.userId());
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès réservé aux praticiens et administrateurs.");
    }

    public List<TarifPraticien> listPublicByPraticien(Long praticienId) {
        return repository.findByPraticienIdAndActifTrueOrderByNomAsc(praticienId);
    }

    @Transactional
    public TarifPraticien create(TarifPraticien tarif, JwtUserPrincipal principal) {
        if (!principal.isMedecin() && !principal.isAdmin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Seul un praticien ou administrateur peut créer un tarif.");
        }
        tarif.setId(null);
        if (principal.isMedecin()) {
            tarif.setPraticienId(principal.userId());
        } else if (tarif.getPraticienId() == null) {
            tarif.setPraticienId(principal.userId());
        }
        tarif.setNom(tarif.getNom().trim());
        if (tarif.getDescription() != null) tarif.setDescription(tarif.getDescription().trim());
        if (tarif.getActif() == null) tarif.setActif(true);
        if (tarif.getTva() == null) tarif.setTva(7.0);
        return repository.save(tarif);
    }

    @Transactional
    public TarifPraticien update(String id, TarifPraticien payload, JwtUserPrincipal principal) {
        TarifPraticien existing = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Tarif introuvable : " + id));
        if (!principal.isAdmin() && !(principal.isMedecin() && principal.userId().equals(existing.getPraticienId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Vous ne pouvez modifier que vos propres tarifs.");
        }
        existing.setNom(payload.getNom().trim());
        existing.setTypeConsultation(payload.getTypeConsultation());
        existing.setDescription(payload.getDescription() != null ? payload.getDescription().trim() : null);
        existing.setMontantHT(payload.getMontantHT());
        existing.setTva(payload.getTva() != null ? payload.getTva() : existing.getTva());
        if (payload.getActif() != null) existing.setActif(payload.getActif());
        return repository.save(existing);
    }

    @Transactional
    public void delete(String id, JwtUserPrincipal principal) {
        TarifPraticien existing = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Tarif introuvable : " + id));
        if (!principal.isAdmin() && !(principal.isMedecin() && principal.userId().equals(existing.getPraticienId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Vous ne pouvez supprimer que vos propres tarifs.");
        }
        repository.delete(existing);
    }
}
