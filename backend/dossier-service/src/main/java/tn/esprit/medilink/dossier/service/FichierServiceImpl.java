package tn.esprit.medilink.dossier.service;

import com.mongodb.client.gridfs.model.GridFSFile;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.gridfs.GridFsResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.dossier.dto.FichierResponseDto;
import tn.esprit.medilink.dossier.dto.FichierUploadRequest;
import tn.esprit.medilink.dossier.entity.DocumentMedical;
import tn.esprit.medilink.dossier.entity.FichierMetadata;
import tn.esprit.medilink.dossier.repository.DocumentRepository;
import tn.esprit.medilink.dossier.repository.FichierGridFsRepository;

import java.io.BufferedInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Paths;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class FichierServiceImpl implements FichierService {

    public static final long MAX_FILE_SIZE_BYTES = 10L * 1024 * 1024; // 10 Mo

    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "application/pdf",
            "image/jpeg",
            "image/png",
            "image/webp"
    );

    private final FichierGridFsRepository fichierRepository;
    private final DocumentRepository documentRepository;

    public FichierServiceImpl(FichierGridFsRepository fichierRepository,
                              DocumentRepository documentRepository) {
        this.fichierRepository = fichierRepository;
        this.documentRepository = documentRepository;
    }

    @Override
    public FichierResponseDto upload(MultipartFile file, FichierUploadRequest request) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Le fichier est vide ou manquant");
        }

        if (file.getSize() > MAX_FILE_SIZE_BYTES) {
            throw new ResponseStatusException(
                    HttpStatus.CONTENT_TOO_LARGE,
                    "La taille du fichier dépasse la limite maximale de 10 Mo"
            );
        }

        String declaredContentType = normalizeContentType(file.getContentType());
        if (!ALLOWED_CONTENT_TYPES.contains(declaredContentType)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Type de fichier non autorisé. Formats acceptés : PDF, JPEG, PNG, WEBP"
            );
        }

        DocumentMedical documentLie = null;
        String documentId = cleanOptional(request.getDocumentId());
        if (documentId != null) {
            documentLie = documentRepository.findById(documentId)
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND, "Document médical introuvable : " + documentId
                    ));
            if (!request.getPatientId().equals(documentLie.getPatientId())) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Le patientId ne correspond pas au document médical indiqué"
                );
            }
        }

        String sanitizedFilename = sanitizeFilename(file.getOriginalFilename());
        Instant now = Instant.now();

        FichierMetadata metadata = FichierMetadata.builder()
                .patientId(request.getPatientId())
                .documentId(documentId)
                .description(cleanOptional(request.getDescription()))
                .originalFilename(sanitizedFilename)
                .contentType(declaredContentType)
                .size(file.getSize())
                .uploadedAt(now)
                .build();

        String fileId;
        try (BufferedInputStream bis = new BufferedInputStream(file.getInputStream())) {
            bis.mark(16);
            byte[] header = bis.readNBytes(12);
            bis.reset();

            String detectedType = detectContentTypeFromMagicBytes(header);
            if (detectedType == null || !detectedType.equals(declaredContentType)) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Le contenu réel du fichier ne correspond pas au format déclaré (PDF, JPEG, PNG, WEBP)"
                );
            }

            fileId = fichierRepository.save(bis, sanitizedFilename, declaredContentType, metadata);
        } catch (IOException ex) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR, "Erreur lors de la lecture ou l'enregistrement du fichier", ex
            );
        }

        if (documentLie != null) {
            String ancienFichierId = documentLie.getFichier();
            documentLie.setFichier(fileId);
            documentRepository.save(documentLie);
            if (ancienFichierId != null && !ancienFichierId.equals(fileId) && ObjectId.isValid(ancienFichierId)) {
                fichierRepository.deleteById(ancienFichierId);
            }
        }

        return FichierResponseDto.builder()
                .id(fileId)
                .nomFichier(sanitizedFilename)
                .contentType(declaredContentType)
                .tailleOctets(file.getSize())
                .patientId(request.getPatientId())
                .documentId(documentId)
                .description(metadata.getDescription())
                .dateUpload(now)
                .build();
    }

    @Override
    public FichierResponseDto trouverMetadata(String id) {
        return toDto(findGridFsFileOrThrow(id));
    }

    @Override
    public GridFsResource telecharger(String id) {
        GridFSFile gridFSFile = findGridFsFileOrThrow(id);
        return fichierRepository.getResource(gridFSFile);
    }

    @Override
    public List<FichierResponseDto> lister(Long patientId) {
        List<GridFSFile> files = (patientId != null)
                ? fichierRepository.findByPatientId(patientId)
                : fichierRepository.findAll();
        return files.stream().map(this::toDto).toList();
    }

    @Override
    public void supprimer(String id) {
        findGridFsFileOrThrow(id);
        fichierRepository.deleteById(id);

        List<DocumentMedical> documentsLies = documentRepository.findByFichier(id);
        for (DocumentMedical doc : documentsLies) {
            doc.setFichier(null);
            documentRepository.save(doc);
        }
    }

    private GridFSFile findGridFsFileOrThrow(String id) {
        if (id == null || !ObjectId.isValid(id)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identifiant de fichier invalide : " + id);
        }
        return fichierRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Fichier introuvable : " + id));
    }

    private FichierResponseDto toDto(GridFSFile file) {
        Document meta = file.getMetadata();
        Long patientId = null;
        String documentId = null;
        String description = null;
        String contentType = null;
        Instant dateUpload = file.getUploadDate() != null ? file.getUploadDate().toInstant() : null;

        if (meta != null) {
            Object rawPatientId = meta.get("patientId");
            if (rawPatientId instanceof Number num) {
                patientId = num.longValue();
            }
            documentId = meta.getString("documentId");
            description = meta.getString("description");
            contentType = meta.getString("contentType");
            String uploadedAtStr = meta.getString("uploadedAt");
            if (uploadedAtStr != null) {
                dateUpload = Instant.parse(uploadedAtStr);
            }
        }

        return FichierResponseDto.builder()
                .id(file.getObjectId().toHexString())
                .nomFichier(file.getFilename())
                .contentType(contentType)
                .tailleOctets(file.getLength())
                .patientId(patientId)
                .documentId(documentId)
                .description(description)
                .dateUpload(dateUpload)
                .build();
    }

    private String normalizeContentType(String contentType) {
        if (contentType == null) {
            return "";
        }
        int semicolon = contentType.indexOf(';');
        String base = semicolon >= 0 ? contentType.substring(0, semicolon) : contentType;
        return base.trim().toLowerCase(Locale.ROOT);
    }

    private String sanitizeFilename(String originalFilename) {
        if (originalFilename == null || originalFilename.isBlank()) {
            return "fichier";
        }
        String baseName = Paths.get(originalFilename.replace('\\', '/')).getFileName().toString();
        String cleaned = baseName.replaceAll("[\\r\\n\"\\\\/]", "_").trim();
        return cleaned.isEmpty() ? "fichier" : cleaned;
    }

    private String cleanOptional(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    private String detectContentTypeFromMagicBytes(byte[] header) {
        if (header.length >= 5
                && header[0] == 0x25 && header[1] == 0x50
                && header[2] == 0x44 && header[3] == 0x46
                && header[4] == 0x2D) {
            return "application/pdf";
        }
        if (header.length >= 3
                && (header[0] & 0xFF) == 0xFF
                && (header[1] & 0xFF) == 0xD8
                && (header[2] & 0xFF) == 0xFF) {
            return "image/jpeg";
        }
        if (header.length >= 8
                && (header[0] & 0xFF) == 0x89
                && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47
                && header[4] == 0x0D && header[5] == 0x0A
                && header[6] == 0x1A && header[7] == 0x0A) {
            return "image/png";
        }
        if (header.length >= 12
                && header[0] == 'R' && header[1] == 'I' && header[2] == 'F' && header[3] == 'F'
                && header[8] == 'W' && header[9] == 'E' && header[10] == 'B' && header[11] == 'P') {
            return "image/webp";
        }
        return null;
    }
}
