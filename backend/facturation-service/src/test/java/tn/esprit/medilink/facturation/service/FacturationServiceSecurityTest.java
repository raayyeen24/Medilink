package tn.esprit.medilink.facturation.service;

import feign.FeignException;
import feign.Request;
import feign.RequestTemplate;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.facturation.client.RendezVousFeignClient;
import tn.esprit.medilink.facturation.config.JwtUserPrincipal;
import tn.esprit.medilink.facturation.entity.Facture;
import tn.esprit.medilink.facturation.messaging.FactureEventPublisher;
import tn.esprit.medilink.facturation.repository.FactureRepository;
import tn.esprit.medilink.facturation.repository.PaiementRepository;
import tn.esprit.medilink.facturation.repository.TarifPraticienRepository;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class FacturationServiceSecurityTest {

    @Mock
    private FactureRepository factureRepository;

    @Mock
    private PaiementRepository paiementRepository;

    @Mock
    private TarifPraticienRepository tarifRepository;

    @Mock
    private FactureEventPublisher factureEventPublisher;

    @Mock
    private RendezVousFeignClient rendezVousFeignClient;

    @InjectMocks
    private FacturationService service;

    @Test
    void unknownRoleCannotListFactures() {
        JwtUserPrincipal unknown = new JwtUserPrincipal(10L, "x@test.tn", List.of("UNKNOWN"), null);
        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> service.listFactures(unknown, null, null)
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        verifyNoInteractions(factureRepository);
    }

    @Test
    void patientCannotReadAnotherPatientsFacture() {
        JwtUserPrincipal patientA = new JwtUserPrincipal(10L, "a@test.tn", List.of("PATIENT"), null);
        Facture f = Facture.builder().id("fac-1").patientId(20L).praticienId(2L).build();
        when(factureRepository.findById("fac-1")).thenReturn(Optional.of(f));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> service.getFacture("fac-1", patientA)
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }

    @Test
    void patientCannotCreateFacture() {
        JwtUserPrincipal patient = new JwtUserPrincipal(10L, "a@test.tn", List.of("PATIENT"), null);
        Facture f = Facture.builder().patientId(10L).patientNom("Patient A").praticienId(2L).praticienNom("Dr B").build();

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> service.createFacture(f, patient)
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }

    @Test
    void createFactureChecksRendezVousViaFeignWhenProvided() {
        JwtUserPrincipal medecin = new JwtUserPrincipal(2L, "med@test.tn", List.of("MEDECIN"), null);
        Facture f = Facture.builder()
                .patientId(10L)
                .patientNom("Patient A")
                .praticienId(2L)
                .praticienNom("Dr B")
                .rendezVousId("rdv-missing")
                .montantHT(80.0)
                .build();
        Request req = Request.create(Request.HttpMethod.GET, "/api/rendezvous/rdv-missing", Map.of(), null, StandardCharsets.UTF_8, new RequestTemplate());
        when(rendezVousFeignClient.getRendezVousById("rdv-missing"))
                .thenThrow(new FeignException.NotFound("not found", req, null, Map.of()));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> service.createFacture(f, medecin)
        );
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }
}
