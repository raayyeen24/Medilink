package tn.esprit.medilink.dossier.controller;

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
import tn.esprit.medilink.dossier.dto.FichierResponseDto;
import tn.esprit.medilink.dossier.dto.FichierUploadRequest;
import tn.esprit.medilink.dossier.service.FichierService;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;

@RestController
@RequestMapping("/api/fichiers")
public class FichierController {

    private final FichierService fichierService;

    public FichierController(FichierService fichierService) {
        this.fichierService = fichierService;
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public FichierResponseDto upload(
            @RequestParam("file") MultipartFile file,
            @Valid @ModelAttribute FichierUploadRequest request) {
        return fichierService.upload(file, request);
    }

    @GetMapping("/{id}")
    public FichierResponseDto trouverMetadata(@PathVariable("id") String id) {
        return fichierService.trouverMetadata(id);
    }

    @GetMapping("/{id}/download")
    public ResponseEntity<Resource> telecharger(@PathVariable("id") String id) throws IOException {
        GridFsResource resource = fichierService.telecharger(id);
        String contentType = resource.getContentType();
        MediaType mediaType = (contentType != null && !contentType.isBlank())
                ? MediaType.parseMediaType(contentType)
                : MediaType.APPLICATION_OCTET_STREAM;

        String filename = resource.getFilename() != null ? resource.getFilename() : "fichier";
        ContentDisposition disposition = ContentDisposition.attachment()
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
            @RequestParam(value = "patientId", required = false) Long patientId) {
        return fichierService.lister(patientId);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void supprimer(@PathVariable("id") String id) {
        fichierService.supprimer(id);
    }
}
