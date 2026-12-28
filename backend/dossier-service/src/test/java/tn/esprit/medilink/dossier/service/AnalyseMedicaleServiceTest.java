package tn.esprit.medilink.dossier.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.dossier.config.JwtUserPrincipal;
import tn.esprit.medilink.dossier.dto.AnalyseHistoriqueDto;
import tn.esprit.medilink.dossier.entity.AnalyseMedicale;
import tn.esprit.medilink.dossier.repository.AnalyseMedicaleRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AnalyseMedicaleServiceTest {

    @Mock
    private AnalyseMedicaleRepository repository;

    @InjectMocks
    private AnalyseMedicaleService service;

    @Test
    void detectsOutOfRangeValueAndForcesOcrPendingValidation() {
        JwtUserPrincipal medecin = new JwtUserPrincipal(2L, "dr@test.tn", List.of("MEDECIN"), null);
        AnalyseMedicale a = AnalyseMedicale.builder()
                .patientId(48L)
                .nomAnalyse("Glycémie")
                .categorie("BIOCHIMIE")
                .valeurNumerique(1.45)
                .unite("g/L")
                .valeurMinRef(0.70)
                .valeurMaxRef(1.10)
                .provenance("OCR")
                .build();
        when(repository.save(any(AnalyseMedicale.class))).thenAnswer(inv -> inv.getArgument(0));

        AnalyseMedicale saved = service.create(a, medecin);
        assertTrue(saved.isHorsReference());
        assertEquals("EN_ATTENTE_VALIDATION", saved.getStatutValidation());
    }

    @Test
    void patientCannotValidateAnalysis() {
        JwtUserPrincipal patient = new JwtUserPrincipal(48L, "p@test.tn", List.of("PATIENT"), null);
        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> service.valider("a1", true, patient)
        );
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }

    @Test
    void computesEvolutionDeltaCorrectly() {
        AnalyseMedicale oldA = AnalyseMedicale.builder()
                .id("a1").patientId(48L).nomAnalyse("Glycémie").unite("g/L")
                .valeurNumerique(1.40).valeurMinRef(0.7).valeurMaxRef(1.1)
                .horsReference(true).datePrelevement(LocalDate.of(2026, 10, 1)).build();
        AnalyseMedicale newA = AnalyseMedicale.builder()
                .id("a2").patientId(48L).nomAnalyse("Glycémie").unite("g/L")
                .valeurNumerique(1.05).valeurMinRef(0.7).valeurMaxRef(1.1)
                .horsReference(false).datePrelevement(LocalDate.of(2026, 12, 1)).build();
        when(repository.findByPatientIdAndNomAnalyseIgnoreCaseOrderByDatePrelevementAsc(48L, "Glycémie"))
                .thenReturn(List.of(oldA, newA));

        AnalyseHistoriqueDto hist = service.getHistorique(48L, "Glycémie");
        assertEquals(1.05, hist.derniereValeur());
        assertEquals(1.40, hist.valeurPrecedente());
        assertEquals(-0.35, hist.variation());
        assertFalse(hist.horsReference());
        assertEquals(2, hist.points().size());
    }

    @Test
    void doctorCanValidateOcrAnalysis() {
        JwtUserPrincipal medecin = new JwtUserPrincipal(2L, "dr@test.tn", List.of("MEDECIN"), null);
        AnalyseMedicale existing = AnalyseMedicale.builder().id("a1").patientId(48L).statutValidation("EN_ATTENTE_VALIDATION").build();
        when(repository.findById("a1")).thenReturn(Optional.of(existing));
        when(repository.save(any(AnalyseMedicale.class))).thenAnswer(inv -> inv.getArgument(0));

        AnalyseMedicale res = service.valider("a1", true, medecin);
        assertEquals("VALIDE", res.getStatutValidation());
        assertEquals(2L, res.getValidatedBy());
        assertNotNull(res.getValidatedAt());
    }
}
