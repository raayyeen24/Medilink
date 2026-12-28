package tn.esprit.medilink.dossier.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.dossier.entity.DocumentMedical;
import tn.esprit.medilink.dossier.repository.DocumentRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DocumentServiceTest {

    @Mock
    private DocumentRepository repository;

    @InjectMocks
    private DocumentService service;

    @Test
    void ajouter_creeDocumentAvecDateParDefaut() {
        DocumentMedical input = new DocumentMedical();
        input.setId("force-id");
        input.setPatientId(10L);
        input.setType("ANALYSE");
        input.setTitre("Bilan lipidique");
        input.setFichier("   ");

        when(repository.save(any(DocumentMedical.class))).thenAnswer(inv -> {
            DocumentMedical saved = inv.getArgument(0);
            saved.setId("doc-123");
            return saved;
        });

        DocumentMedical res = service.ajouter(input);

        assertEquals("doc-123", res.getId());
        assertNotNull(res.getDate());
        assertNull(res.getFichier());
    }

    @Test
    void modifier_preserveAuteurIdEtDateSiAbsents() {
        DocumentMedical ancien = new DocumentMedical();
        ancien.setId("doc-1");
        ancien.setPatientId(5L);
        ancien.setAuteurId(42L);
        ancien.setType("ORDONNANCE");
        ancien.setTitre("Ancien titre");
        ancien.setDate(LocalDate.of(2026, 12, 20));
        ancien.setFichier("file-abc");

        DocumentMedical update = new DocumentMedical();
        update.setPatientId(5L);
        update.setType("COMPTE_RENDU");
        update.setTitre("Nouveau titre");

        when(repository.findById("doc-1")).thenReturn(Optional.of(ancien));
        when(repository.save(any(DocumentMedical.class))).thenAnswer(inv -> inv.getArgument(0));

        DocumentMedical res = service.modifier("doc-1", update);

        assertEquals("COMPTE_RENDU", res.getType());
        assertEquals("Nouveau titre", res.getTitre());
        assertEquals(42L, res.getAuteurId());
        assertEquals(LocalDate.of(2026, 12, 20), res.getDate());
        assertEquals("file-abc", res.getFichier());
    }

    @Test
    void trouver_inexistant_renvoie404() {
        when(repository.findById("absent")).thenReturn(Optional.empty());
        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> service.trouver("absent"));
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    void parPatients_listeVide_neConsultePasDb() {
        List<DocumentMedical> res = service.parPatients(List.of());
        assertTrue(res.isEmpty());
        verifyNoInteractions(repository);
    }
}
