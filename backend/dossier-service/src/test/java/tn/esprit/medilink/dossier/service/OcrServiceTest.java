package tn.esprit.medilink.dossier.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import tn.esprit.medilink.dossier.dto.FichierResponseDto;
import tn.esprit.medilink.dossier.dto.OcrAnalyseResponseDto;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.*;

@ExtendWith(MockitoExtension.class)
class OcrServiceTest {

    @Mock
    private FichierService fichierService;

    @Test
    void classifiesAndParsesAnalysisMetadata() {
        OcrService service = new OcrService(fichierService, "tesseract", "fra+eng", true);
        FichierResponseDto meta = new FichierResponseDto("f1", "bilan.png", "image/png", 1024L, 48L, null, null, null);
        String text = "Laboratoire Pasteur\nDate: 15/12/2026\nGlycémie : 1,24 g/L\nBilan sanguin";

        OcrAnalyseResponseDto resp = service.parseExtractedText(meta, text);
        assertTrue(resp.ocrDisponible());
        assertEquals("ANALYSE", resp.categorieProposee());
        assertEquals(LocalDate.of(2026, 12, 15), resp.dateDetectee());
        assertEquals("Pasteur", resp.laboratoireDetecte());
        assertEquals(1.24, resp.valeurDetectee());
        assertEquals("g/L", resp.uniteDetectee());
        assertEquals("EN_ATTENTE_VALIDATION", resp.statutValidation());
    }
}
