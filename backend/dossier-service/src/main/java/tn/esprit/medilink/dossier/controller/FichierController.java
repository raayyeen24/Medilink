package tn.esprit.medilink.dossier.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.core.io.InputStreamResource;
import org.springframework.core.io.Resource;
import org.springframework.data.mongodb.gridfs.GridFsResource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.dossier.config.JwtAuthFilter;
import tn.esprit.medilink.dossier.config.JwtUserPrincipal;
import tn.esprit.medilink.dossier.dto.FichierResponseDto;
import tn.esprit.medilink.dossier.dto.FichierUploadRequest;
import tn.esprit.medilink.dossier.service.DossierAccessService;
import tn.esprit.medilink.dossier.service.FichierService;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/fichiers")
public class FichierController {

    private final FichierService fichierService;
    private final DossierAccessService accessService;

    public FichierController(FichierService fichierService, DossierAccessService accessService) {
        this.fichierService = fichierService;
        this.accessService = accessService;
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public FichierResponseDto upload(
            @RequestParam("file") MultipartFile file,
            @Valid @ModelAttribute FichierUploadRequest request,
            HttpServletRequest httpRequest) {
        accessService.assertCanAccessPatient(httpRequest, request.getPatientId());
        return fichierService.upload(file, request);
    }

    @GetMapping("/{id}")
    public FichierResponseDto trouverMetadata(@PathVariable("id") String id, HttpServletRequest httpRequest) {
        FichierResponseDto dto = fichierService.trouverMetadata(id);
        accessService.assertCanAccessPatient(httpRequest, dto.getPatientId());
        return dto;
    }

    @GetMapping("/{id}/download")
    public ResponseEntity<Resource> telecharger(@PathVariable("id") String id, HttpServletRequest httpRequest) throws IOException {
        return buildFileResponse(id, httpRequest, false);
    }

    @GetMapping("/{id}/preview")
    public ResponseEntity<Resource> previsualiser(@PathVariable("id") String id, HttpServletRequest httpRequest) throws IOException {
        return buildFileResponse(id, httpRequest, true);
    }

    private ResponseEntity<Resource> buildFileResponse(String id, HttpServletRequest httpRequest, boolean inline) throws IOException {
        FichierResponseDto meta = fichierService.trouverMetadata(id);
        accessService.assertCanAccessPatient(httpRequest, meta.getPatientId());

        GridFsResource resource = fichierService.telecharger(id);
        String contentType = resource.getContentType();
        if (contentType == null || contentType.isBlank()) {
            contentType = meta.getContentType();
        }
        MediaType mediaType = (contentType != null && !contentType.isBlank())
                ? MediaType.parseMediaType(contentType)
                : MediaType.APPLICATION_OCTET_STREAM;

        String filename = resource.getFilename() != null ? resource.getFilename() : "fichier";
        ContentDisposition disposition = (inline ? ContentDisposition.inline() : ContentDisposition.attachment())
                .filename(filename, StandardCharsets.UTF_8)
                .build();

        return ResponseEntity.ok()
                .contentType(mediaType)
                .contentLength(resource.contentLength())
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .body(new InputStreamResource(resource.getInputStream()));
    }

    @GetMapping
    public List<FichierResponseDto> lister(
            @RequestParam(value = "patientId", required = false) Long patientId,
            HttpServletRequest httpRequest) {
        JwtUserPrincipal principal = JwtAuthFilter.requirePrincipal(httpRequest);
        if (principal.isAdmin()) {
            return fichierService.lister(patientId);
        }
        if (principal.isMedecin()) {
            if (patientId != null) {
                accessService.assertCanAccessPatient(httpRequest, patientId);
                return fichierService.lister(patientId);
            }
            Set<Long> allowed = new HashSet<>(accessService.getAuthorizedPatientIdsForMedecin(httpRequest));
            return fichierService.lister(null).stream()
                    .filter(f -> f.getPatientId() != null && allowed.contains(f.getPatientId()))
                    .toList();
        }
        if (!principal.isPatient() || principal.userId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Accès refusé : rôle utilisateur non autorisé pour consulter ces fichiers."
            );
        }
        return fichierService.lister(principal.userId());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void supprimer(@PathVariable("id") String id, HttpServletRequest httpRequest) {
        FichierResponseDto meta = fichierService.trouverMetadata(id);
        accessService.assertCanAccessPatient(httpRequest, meta.getPatientId());
        fichierService.supprimer(id);
    }
}
