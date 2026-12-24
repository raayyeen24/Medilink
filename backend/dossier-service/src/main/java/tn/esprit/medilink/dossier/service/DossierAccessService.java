package tn.esprit.medilink.dossier.service;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.dossier.config.JwtAuthFilter;
import tn.esprit.medilink.dossier.config.JwtUserPrincipal;

import java.util.Collections;
import java.util.List;
import java.util.Map;

@Service
public class DossierAccessService {

    private final String rendezvousServiceUrl;

    public DossierAccessService(
            @Value("${medilink.rendezvous-service-url:http://localhost:8082}") String rendezvousServiceUrl
    ) {
        this.rendezvousServiceUrl = rendezvousServiceUrl;
    }

    public JwtUserPrincipal assertCanAccessPatient(HttpServletRequest request, Long patientId) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(request);
        if (patientId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identifiant patient requis.");
        }
        if (principal.isAdmin()) {
            return principal;
        }
        if (principal.isMedecin()) {
            String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
            if (!checkPractitionerAuthorization(authHeader, patientId)) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Accès au dossier médical refusé : aucune consultation confirmée ou terminée avec le patient #" + patientId + "."
                );
            }
            return principal;
        }
        if (!principal.userId().equals(patientId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Accès refusé : vous ne pouvez consulter que votre propre dossier médical."
            );
        }
        return principal;
    }

    public List<Long> getAuthorizedPatientIdsForMedecin(HttpServletRequest request) {
        String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
        try {
            RestClient client = RestClient.create(rendezvousServiceUrl);
            List<Long> ids = client.get()
                    .uri("/api/rendezvous/mes-patient-ids?onlyAuthorized=true")
                    .header(HttpHeaders.AUTHORIZATION, authHeader != null ? authHeader : "")
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
            return ids != null ? ids : Collections.emptyList();
        } catch (Exception ex) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Impossible de vérifier les autorisations de dossiers médicaux auprès de rendezvous-service."
            );
        }
    }

    @SuppressWarnings("unchecked")
    private boolean checkPractitionerAuthorization(String authHeader, Long patientId) {
        try {
            RestClient client = RestClient.create(rendezvousServiceUrl);
            Map<String, Object> resp = client.get()
                    .uri("/api/rendezvous/autorisation?patientId={patientId}", patientId)
                    .header(HttpHeaders.AUTHORIZATION, authHeader != null ? authHeader : "")
                    .retrieve()
                    .body(Map.class);
            return resp != null && Boolean.TRUE.equals(resp.get("authorized"));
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
