package tn.esprit.medilink.dossier.service;

import feign.FeignException;
import feign.Request;
import feign.RequestTemplate;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.dossier.client.RendezVousFeignClient;
import tn.esprit.medilink.dossier.config.JwtAuthFilter;
import tn.esprit.medilink.dossier.config.JwtUserPrincipal;

import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DossierAccessServiceTest {

    @Mock
    private RendezVousFeignClient rendezVousFeignClient;

    @Mock
    private HttpServletRequest request;

    @InjectMocks
    private DossierAccessService accessService;

    private void stubPrincipal(Long userId, List<String> roles) {
        JwtUserPrincipal principal = new JwtUserPrincipal(userId, "user" + userId + "@medilink.tn", roles, null);
        when(request.getAttribute(JwtAuthFilter.ATTR_USER)).thenReturn(principal);
    }

    @Test
    void patientCanAccessOwnDossier() {
        stubPrincipal(10L, List.of("PATIENT"));
        JwtUserPrincipal result = accessService.assertCanAccessPatient(request, 10L);
        assertEquals(10L, result.userId());
        verifyNoInteractions(rendezVousFeignClient);
    }

    @Test
    void patientCannotAccessAnotherPatientsDossier() {
        stubPrincipal(10L, List.of("PATIENT"));
        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> accessService.assertCanAccessPatient(request, 20L)
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }

    @Test
    void unknownOrMissingRoleIsRejectedNotTreatedAsPatient() {
        stubPrincipal(10L, List.of("UNKNOWN_ROLE"));
        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> accessService.assertCanAccessPatient(request, 10L)
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());

        stubPrincipal(10L, Collections.emptyList());
        ResponseStatusException exEmpty = assertThrows(
                ResponseStatusException.class,
                () -> accessService.assertCanAccessPatient(request, 10L)
        );
        assertEquals(HttpStatus.FORBIDDEN, exEmpty.getStatusCode());
    }

    @Test
    void medecinCanAccessAuthorizedPatient() {
        stubPrincipal(2L, List.of("MEDECIN"));
        when(rendezVousFeignClient.checkAutorisation(10L)).thenReturn(Map.of("authorized", true));

        JwtUserPrincipal result = accessService.assertCanAccessPatient(request, 10L);
        assertTrue(result.isMedecin());
        verify(rendezVousFeignClient).checkAutorisation(10L);
    }

    @Test
    void medecinCannotAccessUnauthorizedPatient() {
        stubPrincipal(2L, List.of("MEDECIN"));
        when(rendezVousFeignClient.checkAutorisation(10L)).thenReturn(Map.of("authorized", false));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> accessService.assertCanAccessPatient(request, 10L)
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }

    @Test
    void medecinDeniedFailClosedWhenRendezVousUnavailable() {
        stubPrincipal(2L, List.of("MEDECIN"));
        Request dummyReq = Request.create(Request.HttpMethod.GET, "/api/rendezvous/autorisation", Map.of(), null, StandardCharsets.UTF_8, new RequestTemplate());
        when(rendezVousFeignClient.checkAutorisation(10L))
                .thenThrow(new FeignException.ServiceUnavailable("down", dummyReq, null, Map.of()));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> accessService.assertCanAccessPatient(request, 10L)
        );
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, ex.getStatusCode());
    }

    @Test
    void adminCanAccessAnyPatientWithoutFeignCall() {
        stubPrincipal(1L, List.of("ADMIN"));
        JwtUserPrincipal result = accessService.assertCanAccessPatient(request, 99L);
        assertTrue(result.isAdmin());
        verifyNoInteractions(rendezVousFeignClient);
    }
}
