package tn.esprit.medilink.dossier.service;

import com.mongodb.client.gridfs.model.GridFSFile;
import org.bson.BsonObjectId;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.dossier.dto.FichierResponseDto;
import tn.esprit.medilink.dossier.dto.FichierUploadRequest;
import tn.esprit.medilink.dossier.entity.DocumentMedical;
import tn.esprit.medilink.dossier.entity.FichierMetadata;
import tn.esprit.medilink.dossier.repository.DocumentRepository;
import tn.esprit.medilink.dossier.repository.FichierGridFsRepository;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class FichierServiceImplTest {

    @Mock
    private FichierGridFsRepository fichierRepository;

    @Mock
    private DocumentRepository documentRepository;

    @InjectMocks
    private FichierServiceImpl fichierService;

    private static final byte[] PDF_BYTES = "%PDF-1.4 fake pdf content".getBytes(StandardCharsets.US_ASCII);
    private static final byte[] PNG_BYTES = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00};
    private static final byte[] JPEG_BYTES = new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0x00, 0x10};
    private static final byte[] WEBP_BYTES = new byte[]{'R', 'I', 'F', 'F', 0x00, 0x00, 0x00, 0x00, 'W', 'E', 'B', 'P'};

    @Test
    void uploadPdfSansDocument_reussit() {
        String newId = new ObjectId().toHexString();
        when(fichierRepository.save(any(InputStream.class), eq("analyse.pdf"), eq("application/pdf"), any(FichierMetadata.class)))
                .thenReturn(newId);

        MockMultipartFile file = new MockMultipartFile("file", "analyse.pdf", "application/pdf", PDF_BYTES);
        FichierUploadRequest req = FichierUploadRequest.builder()
                .patientId(42L)
                .description("Bilan sanguin fictif")
                .build();

        FichierResponseDto res = fichierService.upload(file, req);

        assertEquals(newId, res.getId());
        assertEquals("analyse.pdf", res.getNomFichier());
        assertEquals("application/pdf", res.getContentType());
        assertEquals(42L, res.getPatientId());
        assertEquals("Bilan sanguin fictif", res.getDescription());
        assertNotNull(res.getDateUpload());
    }

    @Test
    void uploadImagesValides_reussissent() {
        when(fichierRepository.save(any(), anyString(), anyString(), any())).thenReturn(new ObjectId().toHexString());
        FichierUploadRequest req = FichierUploadRequest.builder().patientId(1L).build();

        assertDoesNotThrow(() -> fichierService.upload(
                new MockMultipartFile("file", "radio.png", "image/png", PNG_BYTES), req));
        assertDoesNotThrow(() -> fichierService.upload(
                new MockMultipartFile("file", "scan.jpg", "image/jpeg", JPEG_BYTES), req));
        assertDoesNotThrow(() -> fichierService.upload(
                new MockMultipartFile("file", "irm.webp", "image/webp", WEBP_BYTES), req));
    }

    @Test
    void uploadAvecDocumentId_lieFichierEtSupprimeAncien() {
        String oldFileId = new ObjectId().toHexString();
        String newFileId = new ObjectId().toHexString();

        DocumentMedical doc = new DocumentMedical();
        doc.setId("doc-1");
        doc.setPatientId(7L);
        doc.setFichier(oldFileId);

        when(documentRepository.findById("doc-1")).thenReturn(Optional.of(doc));
        when(fichierRepository.save(any(), anyString(), anyString(), any())).thenReturn(newFileId);

        MockMultipartFile file = new MockMultipartFile("file", "ordonnance.pdf", "application/pdf", PDF_BYTES);
        FichierUploadRequest req = FichierUploadRequest.builder()
                .patientId(7L)
                .documentId("doc-1")
                .build();

        FichierResponseDto res = fichierService.upload(file, req);

        assertEquals(newFileId, res.getId());
        assertEquals(newFileId, doc.getFichier());
        verify(documentRepository).save(doc);
        verify(fichierRepository).deleteById(oldFileId);
    }

    @Test
    void uploadAvecPatientIdDifferentDuDocument_rejette400() {
        DocumentMedical doc = new DocumentMedical();
        doc.setId("doc-1");
        doc.setPatientId(99L);
        when(documentRepository.findById("doc-1")).thenReturn(Optional.of(doc));

        MockMultipartFile file = new MockMultipartFile("file", "ordonnance.pdf", "application/pdf", PDF_BYTES);
        FichierUploadRequest req = FichierUploadRequest.builder()
                .patientId(7L)
                .documentId("doc-1")
                .build();

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> fichierService.upload(file, req));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void uploadFichierVide_rejette400() {
        MockMultipartFile empty = new MockMultipartFile("file", "vide.pdf", "application/pdf", new byte[0]);
        FichierUploadRequest req = FichierUploadRequest.builder().patientId(1L).build();

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> fichierService.upload(empty, req));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void uploadFichierTropGrand_rejette413() {
        byte[] tooBig = new byte[(int) FichierServiceImpl.MAX_FILE_SIZE_BYTES + 1];
        MockMultipartFile big = new MockMultipartFile("file", "gros.pdf", "application/pdf", tooBig);
        FichierUploadRequest req = FichierUploadRequest.builder().patientId(1L).build();

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> fichierService.upload(big, req));
        assertEquals(HttpStatus.CONTENT_TOO_LARGE, ex.getStatusCode());
    }

    @Test
    void uploadFormatNonAutorise_rejette400() {
        MockMultipartFile txt = new MockMultipartFile("file", "note.txt", "text/plain", "hello".getBytes());
        FichierUploadRequest req = FichierUploadRequest.builder().patientId(1L).build();

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> fichierService.upload(txt, req));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void uploadContenuTruque_rejette400() {
        MockMultipartFile fakePdf = new MockMultipartFile("file", "faux.pdf", "application/pdf", "not a pdf".getBytes());
        FichierUploadRequest req = FichierUploadRequest.builder().patientId(1L).build();

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> fichierService.upload(fakePdf, req));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void supprimerFichier_detacheDocumentsLies() {
        ObjectId oid = new ObjectId();
        String fileId = oid.toHexString();
        GridFSFile gridFSFile = new GridFSFile(new BsonObjectId(oid), "analyse.pdf", 100, 261120, new Date(), new Document());

        DocumentMedical doc = new DocumentMedical();
        doc.setId("doc-1");
        doc.setPatientId(1L);
        doc.setFichier(fileId);

        when(fichierRepository.findById(fileId)).thenReturn(Optional.of(gridFSFile));
        when(documentRepository.findByFichier(fileId)).thenReturn(List.of(doc));

        fichierService.supprimer(fileId);

        verify(fichierRepository).deleteById(fileId);
        assertNull(doc.getFichier());
        verify(documentRepository).save(doc);
    }

    @Test
    void trouverMetadata_idInvalide_rejette400() {
        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> fichierService.trouverMetadata("invalide"));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }
}
