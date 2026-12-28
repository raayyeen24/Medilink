package tn.esprit.medilink.dossier.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import tn.esprit.medilink.dossier.config.JwtUserPrincipal;
import tn.esprit.medilink.dossier.dto.OcrAnalyseResponseDto;
import tn.esprit.medilink.dossier.dto.OcrValidationRequestDto;
import tn.esprit.medilink.dossier.entity.AnalyseMedicale;
import tn.esprit.medilink.dossier.entity.DocumentMedical;
import tn.esprit.medilink.dossier.service.AnalyseMedicaleService;
import tn.esprit.medilink.dossier.service.DocumentService;
import tn.esprit.medilink.dossier.service.DossierAccessService;
import tn.esprit.medilink.dossier.service.OcrService;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/ocr")
public class OcrController {

    private final OcrService ocrService;
    private final DocumentService documentService;
    private final AnalyseMedicaleService analyseService;
    private final DossierAccessService accessService;

    public OcrController(
            OcrService ocrService,
            DocumentService documentService,
            AnalyseMedicaleService analyseService,
            DossierAccessService accessService
    ) {
        this.ocrService = ocrService;
        this.documentService = documentService;
        this.analyseService = analyseService;
        this.accessService = accessService;
    }

    @PostMapping(value = "/analyser", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public OcrAnalyseResponseDto analyser(
            @RequestParam("file") MultipartFile file,
            @RequestParam("patientId") Long patientId,
            @RequestParam(value = "description", required = false) String description,
            HttpServletRequest request
    ) {
        accessService.assertCanAccessPrivateMedicalData(request, patientId);
        return ocrService.analyserEtSauvegarder(file, patientId, description);
    }

    @PostMapping("/valider")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> valider(
            @Valid @RequestBody OcrValidationRequestDto req,
            HttpServletRequest request
    ) {
        JwtUserPrincipal principal = accessService.assertCanAccessPrivateMedicalData(request, req.patientId());

        DocumentMedical doc = new DocumentMedical();
        doc.setPatientId(req.patientId());
        doc.setType(req.categorie().trim().toUpperCase());
        doc.setTitre(req.titre().trim());
        doc.setDate(req.date() != null ? req.date() : LocalDate.now());
        doc.setAuteurId(principal.userId());
        doc.setFichier(req.fichierId());
        DocumentMedical savedDoc = documentService.ajouter(doc);

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("document", savedDoc);

        if (req.creerAnalyse() && req.nomAnalyse() != null && !req.nomAnalyse().isBlank()) {
            AnalyseMedicale analyse = AnalyseMedicale.builder()
                    .patientId(req.patientId())
                    .nomAnalyse(req.nomAnalyse().trim())
                    .categorie("BIOCHIMIE")
                    .valeurNumerique(req.valeurNumerique())
                    .unite(req.unite())
                    .valeurMinRef(req.valeurMinRef())
                    .valeurMaxRef(req.valeurMaxRef())
                    .datePrelevement(req.date() != null ? req.date() : LocalDate.now())
                    .laboratoire(req.laboratoire())
                    .documentId(savedDoc.getId())
                    .fichierId(req.fichierId())
                    .provenance("OCR")
                    .statutValidation("EN_ATTENTE_VALIDATION")
                    .build();
            resp.put("analyse", analyseService.create(analyse, principal));
        }
        return resp;
    }
}
