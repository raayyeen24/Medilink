package tn.esprit.medilink.dossier.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.dossier.config.JwtUserPrincipal;
import tn.esprit.medilink.dossier.dto.AnalyseHistoriqueDto;
import tn.esprit.medilink.dossier.entity.AnalyseMedicale;
import tn.esprit.medilink.dossier.repository.AnalyseMedicaleRepository;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

@Service
public class AnalyseMedicaleService {

    private final AnalyseMedicaleRepository repository;

    public AnalyseMedicaleService(AnalyseMedicaleRepository repository) {
        this.repository = repository;
    }

    public List<AnalyseMedicale> listByPatient(
            Long patientId,
            String categorie,
            LocalDate from,
            LocalDate to,
            String q
    ) {
        String cat = categorie != null && !categorie.isBlank() ? categorie.trim().toUpperCase(Locale.ROOT) : null;
        String term = q != null && !q.isBlank() ? q.trim().toLowerCase(Locale.ROOT) : null;

        return repository.findByPatientIdOrderByDatePrelevementDesc(patientId).stream()
                .filter(a -> cat == null || (a.getCategorie() != null && a.getCategorie().equalsIgnoreCase(cat)))
                .filter(a -> from == null || (a.getDatePrelevement() != null && !a.getDatePrelevement().isBefore(from)))
                .filter(a -> to == null || (a.getDatePrelevement() != null && !a.getDatePrelevement().isAfter(to)))
                .filter(a -> term == null
                        || (a.getNomAnalyse() != null && a.getNomAnalyse().toLowerCase(Locale.ROOT).contains(term))
                        || (a.getLaboratoire() != null && a.getLaboratoire().toLowerCase(Locale.ROOT).contains(term)))
                .toList();
    }

    public AnalyseHistoriqueDto getHistorique(Long patientId, String nomAnalyse) {
        if (nomAnalyse == null || nomAnalyse.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Le nom de l'analyse est requis.");
        }
        List<AnalyseMedicale> list = repository
                .findByPatientIdAndNomAnalyseIgnoreCaseOrderByDatePrelevementAsc(patientId, nomAnalyse.trim());
        if (list.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Aucun historique trouvé pour l'analyse : " + nomAnalyse);
        }

        List<AnalyseHistoriqueDto.AnalysePointDto> points = list.stream()
                .sorted(Comparator.comparing(AnalyseMedicale::getDatePrelevement, Comparator.nullsLast(Comparator.naturalOrder())))
                .map(a -> new AnalyseHistoriqueDto.AnalysePointDto(
                        a.getId(),
                        a.getDatePrelevement(),
                        a.getValeurNumerique(),
                        a.getResultatTextuel(),
                        a.isHorsReference(),
                        a.getStatutValidation(),
                        a.getLaboratoire(),
                        a.getFichierId()
                ))
                .toList();

        AnalyseMedicale last = list.get(list.size() - 1);
        Double derniereValeur = null;
        Double valeurPrecedente = null;
        for (int i = list.size() - 1; i >= 0; i--) {
            if (list.get(i).getValeurNumerique() != null) {
                if (derniereValeur == null) {
                    derniereValeur = list.get(i).getValeurNumerique();
                } else {
                    valeurPrecedente = list.get(i).getValeurNumerique();
                    break;
                }
            }
        }
        Double variation = (derniereValeur != null && valeurPrecedente != null)
                ? Math.round((derniereValeur - valeurPrecedente) * 100.0) / 100.0
                : null;

        return new AnalyseHistoriqueDto(
                last.getNomAnalyse(),
                last.getUnite(),
                last.getValeurMinRef(),
                last.getValeurMaxRef(),
                derniereValeur,
                valeurPrecedente,
                variation,
                last.getDatePrelevement(),
                last.isHorsReference(),
                points
        );
    }

    public AnalyseMedicale findById(String id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Analyse introuvable : " + id));
    }

    public AnalyseMedicale create(AnalyseMedicale analyse, JwtUserPrincipal principal) {
        if (analyse.getValeurMinRef() != null && analyse.getValeurMaxRef() != null
                && analyse.getValeurMinRef() > analyse.getValeurMaxRef()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La valeur minimale de référence doit être <= à la valeur maximale.");
        }
        analyse.setId(null);
        analyse.setNomAnalyse(analyse.getNomAnalyse().trim());
        analyse.setCategorie(analyse.getCategorie().trim().toUpperCase(Locale.ROOT));
        if (analyse.getDatePrelevement() == null) {
            analyse.setDatePrelevement(LocalDate.now());
        }
        if (analyse.getProvenance() == null || analyse.getProvenance().isBlank()) {
            analyse.setProvenance("MANUEL");
        }
        // Les résultats importés par OCR ne sont JAMAIS confirmés automatiquement
        if ("OCR".equalsIgnoreCase(analyse.getProvenance())) {
            analyse.setStatutValidation("EN_ATTENTE_VALIDATION");
            analyse.setValidatedBy(null);
            analyse.setValidatedAt(null);
        } else if (principal.isMedecin()) {
            analyse.setMedecinId(principal.userId());
            if (analyse.getStatutValidation() == null || analyse.getStatutValidation().isBlank()) {
                analyse.setStatutValidation("VALIDE");
            }
            if ("VALIDE".equalsIgnoreCase(analyse.getStatutValidation())) {
                analyse.setValidatedBy(principal.userId());
                analyse.setValidatedAt(Instant.now());
            }
        } else {
            // Saisie patient : toujours en attente de validation médicale
            analyse.setStatutValidation("EN_ATTENTE_VALIDATION");
            analyse.setValidatedBy(null);
            analyse.setValidatedAt(null);
        }

        analyse.setHorsReference(computeOutOfRange(analyse));
        Instant now = Instant.now();
        analyse.setCreatedAt(now);
        analyse.setUpdatedAt(now);
        return repository.save(analyse);
    }

    public AnalyseMedicale update(String id, AnalyseMedicale payload, JwtUserPrincipal principal) {
        AnalyseMedicale existing = findById(id);
        if (payload.getPatientId() != null && !payload.getPatientId().equals(existing.getPatientId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Impossible de modifier le patient d'une analyse.");
        }
        if (principal.isPatient() && "VALIDE".equalsIgnoreCase(existing.getStatutValidation())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Une analyse validée par un médecin ne peut plus être modifiée par le patient.");
        }
        if (payload.getValeurMinRef() != null && payload.getValeurMaxRef() != null
                && payload.getValeurMinRef() > payload.getValeurMaxRef()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La valeur minimale de référence doit être <= à la valeur maximale.");
        }

        existing.setNomAnalyse(payload.getNomAnalyse().trim());
        existing.setCategorie(payload.getCategorie().trim().toUpperCase(Locale.ROOT));
        existing.setValeurNumerique(payload.getValeurNumerique());
        existing.setResultatTextuel(payload.getResultatTextuel());
        existing.setUnite(payload.getUnite());
        existing.setValeurMinRef(payload.getValeurMinRef());
        existing.setValeurMaxRef(payload.getValeurMaxRef());
        if (payload.getDatePrelevement() != null) existing.setDatePrelevement(payload.getDatePrelevement());
        existing.setLaboratoire(payload.getLaboratoire());
        if (payload.getDocumentId() != null) existing.setDocumentId(payload.getDocumentId());
        if (payload.getFichierId() != null) existing.setFichierId(payload.getFichierId());
        existing.setHorsReference(computeOutOfRange(existing));
        existing.setUpdatedAt(Instant.now());
        return repository.save(existing);
    }

    public AnalyseMedicale valider(String id, boolean approuve, JwtUserPrincipal principal) {
        if (!principal.isMedecin()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Seul un médecin autorisé peut valider ou rejeter un résultat d'analyse."
            );
        }
        AnalyseMedicale existing = findById(id);
        existing.setStatutValidation(approuve ? "VALIDE" : "REJETE");
        existing.setValidatedBy(principal.userId());
        existing.setValidatedAt(Instant.now());
        existing.setMedecinId(principal.userId());
        existing.setUpdatedAt(Instant.now());
        return repository.save(existing);
    }

    public void delete(String id) {
        findById(id);
        repository.deleteById(id);
    }

    static boolean computeOutOfRange(AnalyseMedicale a) {
        Double val = a.getValeurNumerique();
        if (val == null) return false;
        if (a.getValeurMinRef() != null && val < a.getValeurMinRef()) return true;
        return a.getValeurMaxRef() != null && val > a.getValeurMaxRef();
    }
}
