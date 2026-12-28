package tn.esprit.medilink.dossier.service;

import feign.FeignException;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.dossier.client.RendezVousFeignClient;
import tn.esprit.medilink.dossier.config.JwtAuthFilter;
import tn.esprit.medilink.dossier.config.JwtUserPrincipal;

import java.util.Collections;
import java.util.List;
import java.util.Map;

@Service
public class DossierAccessService {

    private final RendezVousFeignClient rendezVousFeignClient;

    public DossierAccessService(RendezVousFeignClient rendezVousFeignClient) {
        this.rendezVousFeignClient = rendezVousFeignClient;
    }

    public JwtUserPrincipal assertCanAccessPatient(HttpServletRequest request, Long patientId) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        if (patientId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identifiant patient requis.");
        }
        if (principal.isAdmin()) {
            return principal;
        }
        if (principal.userId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Identité utilisateur MediLink non résolue."
            );
        }
        if (principal.isMedecin()) {
            if (!checkPractitionerAuthorization(patientId)) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Accès au dossier médical refusé : aucune consultation confirmée ou terminée avec le patient #" + patientId + "."
                );
            }
            return principal;
        }
        if (!principal.isPatient()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Accès refusé : rôle utilisateur non autorisé pour ce dossier médical."
            );
        }
        if (!principal.userId().equals(patientId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Accès refusé : vous ne pouvez consulter que votre propre dossier médical."
            );
        }
        return principal;
    }

    /**
     * Accès strict aux données médicales privées (Timeline, Analyses, OCR).
     * Contrairement à l'administration technique, un compte ADMIN n'a pas accès
     * automatiquement au contenu médical privé d'un patient.
     */
    public JwtUserPrincipal assertCanAccessPrivateMedicalData(HttpServletRequest request, Long patientId) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        if (patientId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identifiant patient requis.");
        }
        if (principal.userId() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Identité utilisateur MediLink non résolue.");
        }
        if (principal.isMedecin()) {
            if (!checkPractitionerAuthorization(patientId)) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Accès au dossier médical refusé : aucune consultation confirmée ou terminée avec le patient #" + patientId + "."
                );
            }
            return principal;
        }
        if (principal.isPatient()) {
            if (!principal.userId().equals(patientId)) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Accès refusé : vous ne pouvez consulter que votre propre dossier médical."
                );
            }
            return principal;
        }
        throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Accès refusé : les administrateurs n'ont pas accès automatiquement au contenu médical privé."
        );
    }

    public List<Long> getAuthorizedPatientIdsForMedecin(HttpServletRequest request) {
        try {
            List<Long> ids = rendezVousFeignClient.getMesPatientIds(true);
            return ids != null ? ids : Collections.emptyList();
        } catch (FeignException.Unauthorized e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Jeton refusé par rendezvous-service.");
        } catch (FeignException.Forbidden e) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé par rendezvous-service.");
        } catch (Exception ex) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Impossible de vérifier les autorisations de dossiers médicaux auprès de rendezvous-service."
            );
        }
    }

    private boolean checkPractitionerAuthorization(Long patientId) {
        try {
            Map<String, Object> resp = rendezVousFeignClient.checkAutorisation(patientId);
            return resp != null && Boolean.TRUE.equals(resp.get("authorized"));
        } catch (FeignException.Unauthorized e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Jeton refusé par rendezvous-service.");
        } catch (FeignException.Forbidden e) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé par rendezvous-service.");
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception ex) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Impossible de vérifier l'autorisation d'accès auprès de rendezvous-service."
            );
        }
    }
}
