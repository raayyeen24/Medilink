package tn.esprit.medilink.cabinet.service;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.cabinet.config.JwtUserPrincipal;
import tn.esprit.medilink.cabinet.entity.Cabinet;
import tn.esprit.medilink.cabinet.repository.CabinetRepository;

import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class CabinetService {

    private final CabinetRepository repository;

    public List<Cabinet> list(String q, String ville) {
        return repository.findAll().stream()
                .filter(c -> ville == null || ville.isBlank() || c.getVille().equalsIgnoreCase(ville.trim()))
                .filter(c -> {
                    if (q == null || q.isBlank()) return true;
                    String query = q.toLowerCase().trim();
                    return c.getNom().toLowerCase().contains(query)
                            || c.getAdresse().toLowerCase().contains(query)
                            || c.getVille().toLowerCase().contains(query);
                })
                .toList();
    }

    public Cabinet getById(String id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cabinet introuvable : " + id));
    }

    public Optional<Cabinet> findMyCabinet(Long proprietaireId) {
        return repository.findFirstByProprietaireId(proprietaireId);
    }

    @Transactional
    public Cabinet saveMyCabinet(Cabinet payload, JwtUserPrincipal principal) {
        Optional<Cabinet> existingOpt = repository.findFirstByProprietaireId(principal.userId());
        if (existingOpt.isPresent()) {
            Cabinet existing = existingOpt.get();
            applyFields(existing, payload);
            existing.setProprietaireId(principal.userId());
            return repository.save(existing);
        }
        payload.setId(null);
        payload.setProprietaireId(principal.userId());
        payload.setNom(payload.getNom().trim());
        payload.setVille(payload.getVille().trim());
        payload.setAdresse(payload.getAdresse().trim());
        return repository.save(payload);
    }

    @Transactional
    public Cabinet create(Cabinet cabinet, JwtUserPrincipal principal) {
        if (!principal.isAdmin() && !principal.isMedecin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Action non autorisée pour un patient.");
        }
        if (repository.existsByNomIgnoreCaseAndVilleIgnoreCase(cabinet.getNom().trim(), cabinet.getVille().trim())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Un cabinet avec ce nom existe déjà dans cette ville.");
        }
        cabinet.setId(null);
        cabinet.setNom(cabinet.getNom().trim());
        cabinet.setVille(cabinet.getVille().trim());
        cabinet.setAdresse(cabinet.getAdresse().trim());
        if (principal.isMedecin() && !principal.isAdmin()) {
            cabinet.setProprietaireId(principal.userId());
        }
        return repository.save(cabinet);
    }

    @Transactional
    public Cabinet update(String id, Cabinet payload, JwtUserPrincipal principal) {
        Cabinet existing = getById(id);
        assertCanModify(existing, principal);
        applyFields(existing, payload);
        return repository.save(existing);
    }

    @Transactional
    public void delete(String id, JwtUserPrincipal principal) {
        Cabinet existing = getById(id);
        assertCanModify(existing, principal);
        if ("ACTIF".equals(existing.getStatut()) && existing.getNbPraticiens() != null && existing.getNbPraticiens() > 0) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Impossible de supprimer un cabinet actif ayant des praticiens affectés. Passez-le en statut INACTIF d'abord."
            );
        }
        repository.delete(existing);
    }

    private void assertCanModify(Cabinet cab, JwtUserPrincipal principal) {
        if (principal.isAdmin()) return;
        if (principal.isMedecin() && principal.userId() != null && principal.userId().equals(cab.getProprietaireId())) return;
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Vous n'êtes pas autorisé à modifier ce cabinet.");
    }

    private void applyFields(Cabinet existing, Cabinet payload) {
        existing.setNom(payload.getNom().trim());
        existing.setType(payload.getType());
        existing.setAdresse(payload.getAdresse().trim());
        existing.setVille(payload.getVille().trim());
        existing.setTelephone(payload.getTelephone().trim());
        existing.setEmail(payload.getEmail().trim());
        existing.setHoraires(payload.getHoraires());
        existing.setLatitude(payload.getLatitude());
        existing.setLongitude(payload.getLongitude());
        existing.setDescription(payload.getDescription());
        existing.setNbPraticiens(payload.getNbPraticiens() != null ? payload.getNbPraticiens() : existing.getNbPraticiens());
        existing.setNbLocaux(payload.getNbLocaux() != null ? payload.getNbLocaux() : existing.getNbLocaux());
        existing.setTauxOccupation(payload.getTauxOccupation() != null ? payload.getTauxOccupation() : existing.getTauxOccupation());
        if (payload.getStatut() != null && !payload.getStatut().isBlank()) {
            existing.setStatut(payload.getStatut());
        }
        if (payload.getSpecialites() != null) {
            existing.setSpecialites(payload.getSpecialites());
        }
        if (payload.getLocaux() != null) {
            existing.getLocaux().clear();
            existing.getLocaux().addAll(payload.getLocaux());
            existing.setNbLocaux(existing.getLocaux().size());
        }
    }
}
