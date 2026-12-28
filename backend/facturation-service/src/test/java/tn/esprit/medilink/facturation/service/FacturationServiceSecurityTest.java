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
import tn.esprit.medilink.facturation.dto.*;
import tn.esprit.medilink.facturation.entity.Facture;
import tn.esprit.medilink.facturation.entity.Paiement;
import tn.esprit.medilink.facturation.messaging.FactureEventPublisher;
import tn.esprit.medilink.facturation.repository.FactureRepository;
import tn.esprit.medilink.facturation.repository.PaiementRepository;
import tn.esprit.medilink.facturation.repository.TarifPraticienRepository;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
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

    @Mock
    private CnamConfigService cnamConfigService;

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
    void patientCanReadOwnFacture() {
        JwtUserPrincipal patientA = new JwtUserPrincipal(10L, "a@test.tn", List.of("PATIENT"), null);
        Facture f = Facture.builder().id("fac-own").patientId(10L).praticienId(2L).montantHT(100.0).tva(0.0).montantTTC(100.0).build();
        when(factureRepository.findById("fac-own")).thenReturn(Optional.of(f));

        FactureResponseDto dto = service.getFacture("fac-own", patientA);
        assertEquals("fac-own", dto.id());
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
    void doctorCannotAccessUnauthorizedPatientsFacture() {
        JwtUserPrincipal doctorA = new JwtUserPrincipal(2L, "dr-a@test.tn", List.of("MEDECIN"), null);
        Facture otherDoctorFacture = Facture.builder().id("fac-other").patientId(20L).praticienId(99L).build();
        when(factureRepository.findById("fac-other")).thenReturn(Optional.of(otherDoctorFacture));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> service.getFacture("fac-other", doctorA)
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }

    @Test
    void patientCannotCreateFacture() {
        JwtUserPrincipal patient = new JwtUserPrincipal(10L, "a@test.tn", List.of("PATIENT"), null);
        FactureRequestDto req = new FactureRequestDto(
                null, 10L, "Patient A", "Dr B", 2L, null, null, null, null, null,
                null, null, new BigDecimal("80.00"), new BigDecimal("7.00"), false, List.of()
        );

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> service.createFacture(req, patient)
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }

    @Test
    void patientCannotConfirmCnamStatus() {
        JwtUserPrincipal patient = new JwtUserPrincipal(10L, "a@test.tn", List.of("PATIENT"), null);
        CnamConfirmationRequest req = new CnamConfirmationRequest("CONFIRME", "CNAM-1", LocalDate.now());

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> service.updateCnamStatus("fac-1", req, patient)
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }

    @Test
    void createFactureChecksRendezVousViaFeignWhenProvided() {
        JwtUserPrincipal medecin = new JwtUserPrincipal(2L, "med@test.tn", List.of("MEDECIN"), null);
        FactureRequestDto f = new FactureRequestDto(
                null, 10L, "Patient A", "Dr B", 2L, null, "rdv-missing", null, null, null,
                null, null, new BigDecimal("80.00"), new BigDecimal("0.00"), false, List.of()
        );
        Request req = Request.create(Request.HttpMethod.GET, "/api/rendezvous/rdv-missing", Map.of(), null, StandardCharsets.UTF_8, new RequestTemplate());
        when(rendezVousFeignClient.getRendezVousById("rdv-missing"))
                .thenThrow(new FeignException.NotFound("not found", req, null, Map.of()));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> service.createFacture(f, medecin)
        );
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    void cnamRate0PercentLeavesFullAmountToPatient() {
        JwtUserPrincipal medecin = new JwtUserPrincipal(2L, "med@test.tn", List.of("MEDECIN"), null);
        when(cnamConfigService.getCurrentRate()).thenReturn(new BigDecimal("0.00"));
        when(factureRepository.save(any(Facture.class))).thenAnswer(inv -> inv.getArgument(0));

        FactureRequestDto req = new FactureRequestDto(
                null, 10L, "Patient A", "Dr B", 2L, null, null, null, null, null,
                null, null, new BigDecimal("100.00"), new BigDecimal("0.00"), true, List.of()
        );
        FactureResponseDto dto = service.createFacture(req, medecin);

        assertEquals(new BigDecimal("100.00"), dto.montantTTC());
        assertEquals(new BigDecimal("0.00"), dto.tauxCnam());
        assertEquals(new BigDecimal("0.00"), dto.montantCnam());
        assertEquals(new BigDecimal("100.00"), dto.montantPatient());
        assertEquals(new BigDecimal("100.00"), dto.resteAPayerPatient());
        assertEquals("NON_APPLICABLE", dto.cnamStatut());
    }

    @Test
    void cnamRate50PercentSplitsAmountCorrectly() {
        JwtUserPrincipal medecin = new JwtUserPrincipal(2L, "med@test.tn", List.of("MEDECIN"), null);
        when(cnamConfigService.getCurrentRate()).thenReturn(new BigDecimal("50.00"));
        when(factureRepository.save(any(Facture.class))).thenAnswer(inv -> inv.getArgument(0));

        FactureRequestDto req = new FactureRequestDto(
                null, 10L, "Patient A", "Dr B", 2L, null, null, null, null, null,
                null, null, new BigDecimal("100.00"), new BigDecimal("10.00"), true, List.of()
        );
        FactureResponseDto dto = service.createFacture(req, medecin);

        assertEquals(new BigDecimal("110.00"), dto.montantTTC());
        assertEquals(new BigDecimal("50.00"), dto.tauxCnam());
        assertEquals(new BigDecimal("55.00"), dto.montantCnam());
        assertEquals(new BigDecimal("55.00"), dto.montantPatient());
        assertEquals(new BigDecimal("55.00"), dto.resteAPayerPatient());
        assertEquals("EN_ATTENTE", dto.cnamStatut());
    }

    @Test
    void cnamRate100PercentKeepsInvoicePendingUntilConfirmed() {
        JwtUserPrincipal medecin = new JwtUserPrincipal(2L, "med@test.tn", List.of("MEDECIN"), null);
        when(cnamConfigService.getCurrentRate()).thenReturn(new BigDecimal("100.00"));
        when(factureRepository.save(any(Facture.class))).thenAnswer(inv -> inv.getArgument(0));

        FactureRequestDto req = new FactureRequestDto(
                null, 10L, "Patient A", "Dr B", 2L, null, null, null, null, null,
                null, null, new BigDecimal("120.00"), new BigDecimal("0.00"), true, List.of()
        );
        FactureResponseDto dto = service.createFacture(req, medecin);

        assertEquals(new BigDecimal("120.00"), dto.montantCnam());
        assertEquals(new BigDecimal("0.00"), dto.montantPatient());
        assertEquals(new BigDecimal("0.00"), dto.resteAPayerPatient());
        assertEquals("EN_ATTENTE", dto.cnamStatut());
        assertEquals("EN_ATTENTE", dto.statut());
    }

    @Test
    void nonAffiliatedPatientGetsZeroCnam() {
        JwtUserPrincipal medecin = new JwtUserPrincipal(2L, "med@test.tn", List.of("MEDECIN"), null);
        when(factureRepository.save(any(Facture.class))).thenAnswer(inv -> inv.getArgument(0));

        FactureRequestDto req = new FactureRequestDto(
                null, 10L, "Patient A", "Dr B", 2L, null, null, null, null, null,
                null, null, new BigDecimal("80.00"), new BigDecimal("0.00"), false, List.of()
        );
        FactureResponseDto dto = service.createFacture(req, medecin);

        assertFalse(dto.cnamAffilie());
        assertEquals(new BigDecimal("0.00"), dto.tauxCnam());
        assertEquals(new BigDecimal("0.00"), dto.montantCnam());
        assertEquals(new BigDecimal("80.00"), dto.montantPatient());
        assertEquals("NON_APPLICABLE", dto.cnamStatut());
        verifyNoInteractions(cnamConfigService);
    }

    @Test
    void historicalCnamRateIsPreservedOnUpdateEvenWhenConfigChanges() {
        JwtUserPrincipal admin = new JwtUserPrincipal(1L, "admin@test.tn", List.of("ADMIN"), null);
        Facture existing = Facture.builder()
                .id("fac-hist")
                .patientId(10L)
                .patientNom("Patient A")
                .praticienId(2L)
                .praticienNom("Dr B")
                .montantHT(100.0)
                .tva(0.0)
                .montantTTC(100.0)
                .cnamAffilie(true)
                .tauxCnam(new BigDecimal("40.00"))
                .montantCnam(new BigDecimal("40.00"))
                .montantPatient(new BigDecimal("60.00"))
                .resteAPayerPatient(new BigDecimal("60.00"))
                .cnamStatut("EN_ATTENTE")
                .statut("EN_ATTENTE")
                .build();
        when(factureRepository.findById("fac-hist")).thenReturn(Optional.of(existing));
        when(paiementRepository.findByFactureId("fac-hist")).thenReturn(List.of());
        when(factureRepository.save(any(Facture.class))).thenAnswer(inv -> inv.getArgument(0));

        FactureRequestDto update = new FactureRequestDto(
                null, 10L, "Patient A", "Dr B", 2L, null, null, null, null, "Maj desc",
                null, null, new BigDecimal("100.00"), new BigDecimal("0.00"), true, List.of()
        );
        FactureResponseDto dto = service.updateFacture("fac-hist", update, admin);

        assertEquals(new BigDecimal("40.00"), dto.tauxCnam());
        assertEquals(new BigDecimal("40.00"), dto.montantCnam());
        assertEquals(new BigDecimal("60.00"), dto.montantPatient());
        verifyNoInteractions(cnamConfigService);
    }

    @Test
    void partialPaymentMarksInvoicePartiallyPaidAndUpdatesRemainingBalance() {
        JwtUserPrincipal patient = new JwtUserPrincipal(10L, "p@test.tn", List.of("PATIENT"), null);
        Facture f = Facture.builder()
                .id("fac-part")
                .numero("ML-2026-0001")
                .patientId(10L)
                .patientNom("Patient A")
                .praticienId(2L)
                .montantHT(100.0)
                .tva(0.0)
                .montantTTC(100.0)
                .cnamAffilie(true)
                .tauxCnam(new BigDecimal("40.00"))
                .montantCnam(new BigDecimal("40.00"))
                .montantPatient(new BigDecimal("60.00"))
                .montantPayePatient(new BigDecimal("0.00"))
                .resteAPayerPatient(new BigDecimal("60.00"))
                .cnamStatut("EN_ATTENTE")
                .statut("EN_ATTENTE")
                .build();
        when(factureRepository.findById("fac-part")).thenReturn(Optional.of(f));
        when(paiementRepository.findByFactureId("fac-part")).thenReturn(List.of());
        when(paiementRepository.save(any(Paiement.class))).thenAnswer(inv -> {
            Paiement p = inv.getArgument(0);
            p.setId("PAY-1");
            return p;
        });

        PaiementResponseDto paid = service.enregistrerPaiement(
                new PaiementRequestDto("fac-part", new BigDecimal("25.00"), "ESPECES", "CASH-1", LocalDate.now()),
                patient
        );

        assertEquals(new BigDecimal("25.00"), paid.montant());
        assertEquals("PARTIELLEMENT_PAYEE", f.getStatut());
        assertEquals(new BigDecimal("25.00"), f.getMontantPayePatient());
        assertEquals(new BigDecimal("35.00"), f.getResteAPayerPatient());
        assertEquals("EN_ATTENTE", f.getCnamStatut());
    }

    @Test
    void fullRemainingPaymentMarksInvoicePaidWhileKeepingCnamSeparate() {
        JwtUserPrincipal patient = new JwtUserPrincipal(10L, "p@test.tn", List.of("PATIENT"), null);
        Facture f = Facture.builder()
                .id("fac-full")
                .numero("ML-2026-0002")
                .patientId(10L)
                .patientNom("Patient A")
                .praticienId(2L)
                .montantHT(100.0)
                .tva(0.0)
                .montantTTC(100.0)
                .cnamAffilie(true)
                .tauxCnam(new BigDecimal("40.00"))
                .montantCnam(new BigDecimal("40.00"))
                .montantPatient(new BigDecimal("60.00"))
                .statut("PARTIELLEMENT_PAYEE")
                .cnamStatut("EN_ATTENTE")
                .build();
        Paiement previous = Paiement.builder().id("PAY-0").factureId("fac-full").montant(25.0).statut("VALIDE").build();
        when(factureRepository.findById("fac-full")).thenReturn(Optional.of(f));
        when(paiementRepository.findByFactureId("fac-full")).thenReturn(List.of(previous));
        when(paiementRepository.save(any(Paiement.class))).thenAnswer(inv -> inv.getArgument(0));

        service.enregistrerPaiement(
                new PaiementRequestDto("fac-full", new BigDecimal("35.00"), "CARTE", "CARD-1", LocalDate.now()),
                patient
        );

        assertEquals("PAYEE", f.getStatut());
        assertEquals(new BigDecimal("60.00"), f.getMontantPayePatient());
        assertEquals(new BigDecimal("0.00"), f.getResteAPayerPatient());
        assertEquals("EN_ATTENTE", f.getCnamStatut());
    }

    @Test
    void excessivePaymentIsRejectedWithBadRequest() {
        JwtUserPrincipal patient = new JwtUserPrincipal(10L, "p@test.tn", List.of("PATIENT"), null);
        Facture f = Facture.builder()
                .id("fac-over")
                .patientId(10L)
                .praticienId(2L)
                .montantHT(100.0)
                .tva(0.0)
                .montantTTC(100.0)
                .cnamAffilie(true)
                .tauxCnam(new BigDecimal("50.00"))
                .statut("EN_ATTENTE")
                .build();
        when(factureRepository.findById("fac-over")).thenReturn(Optional.of(f));
        when(paiementRepository.findByFactureId("fac-over")).thenReturn(List.of());

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> service.enregistrerPaiement(
                        new PaiementRequestDto("fac-over", new BigDecimal("60.00"), "ESPECES", null, null),
                        patient
                )
        );
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        verify(paiementRepository, never()).save(any());
    }

    @Test
    void adminCanConfirmCnamReimbursementAndSettle100PercentInvoice() {
        JwtUserPrincipal admin = new JwtUserPrincipal(1L, "admin@test.tn", List.of("ADMIN"), null);
        Facture f = Facture.builder()
                .id("fac-cnam100")
                .patientId(10L)
                .praticienId(2L)
                .montantHT(100.0)
                .tva(0.0)
                .montantTTC(100.0)
                .cnamAffilie(true)
                .tauxCnam(new BigDecimal("100.00"))
                .montantCnam(new BigDecimal("100.00"))
                .montantPatient(new BigDecimal("0.00"))
                .resteAPayerPatient(new BigDecimal("0.00"))
                .cnamStatut("EN_ATTENTE")
                .statut("EN_ATTENTE")
                .build();
        when(factureRepository.findById("fac-cnam100")).thenReturn(Optional.of(f));
        when(factureRepository.save(any(Facture.class))).thenAnswer(inv -> inv.getArgument(0));

        FactureResponseDto dto = service.updateCnamStatus(
                "fac-cnam100",
                new CnamConfirmationRequest("CONFIRME", "CNAM-2026-88", LocalDate.of(2026, 12, 28)),
                admin
        );

        assertEquals("CONFIRME", dto.cnamStatut());
        assertEquals("CNAM-2026-88", dto.cnamReferenceRemboursement());
        assertEquals("PAYEE", dto.statut());
    }
}
