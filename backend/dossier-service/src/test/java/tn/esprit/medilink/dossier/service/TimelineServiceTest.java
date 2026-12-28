package tn.esprit.medilink.dossier.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import tn.esprit.medilink.dossier.dto.TimelinePageDto;
import tn.esprit.medilink.dossier.entity.AnalyseMedicale;
import tn.esprit.medilink.dossier.entity.DocumentMedical;
import tn.esprit.medilink.dossier.repository.AnalyseMedicaleRepository;
import tn.esprit.medilink.dossier.repository.DocumentRepository;

import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TimelineServiceTest {

    @Mock
    private DocumentRepository documentRepository;

    @Mock
    private AnalyseMedicaleRepository analyseRepository;

    @InjectMocks
    private TimelineService service;

    @Test
    void aggregatesAndFiltersTimelineChronologically() {
        DocumentMedical doc = new DocumentMedical();
        doc.setId("d1");
        doc.setPatientId(48L);
        doc.setType("ORDONNANCE");
        doc.setTitre("Ordonnance cardio");
        doc.setDate(LocalDate.of(2026, 12, 10));

        AnalyseMedicale ana = AnalyseMedicale.builder()
                .id("a1")
                .patientId(48L)
                .nomAnalyse("Glycémie")
                .categorie("BIOCHIMIE")
                .valeurNumerique(1.35)
                .unite("g/L")
                .valeurMinRef(0.7)
                .valeurMaxRef(1.1)
                .horsReference(true)
                .datePrelevement(LocalDate.of(2026, 12, 20))
                .statutValidation("VALIDE")
                .build();

        when(documentRepository.findByPatientId(48L)).thenReturn(List.of(doc));
        when(analyseRepository.findByPatientIdOrderByDatePrelevementDesc(48L)).thenReturn(List.of(ana));

        TimelinePageDto all = service.getTimelineForPatient(48L, null, null, null, null, 0, 20);
        assertEquals(2, all.total());
        assertEquals("ANALYSE", all.items().get(0).type());
        assertTrue(all.items().get(0).description().contains("hors intervalle"));

        TimelinePageDto onlyOrd = service.getTimelineForPatient(48L, "ORDONNANCE", null, null, "cardio", 0, 20);
        assertEquals(1, onlyOrd.total());
        assertEquals("Ordonnance cardio", onlyOrd.items().get(0).titre());
    }
}
