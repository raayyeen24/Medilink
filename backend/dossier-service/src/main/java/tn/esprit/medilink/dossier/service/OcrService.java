package tn.esprit.medilink.dossier.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.medilink.dossier.dto.FichierResponseDto;
import tn.esprit.medilink.dossier.dto.FichierUploadRequest;
import tn.esprit.medilink.dossier.dto.OcrAnalyseResponseDto;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Service OCR configurable basé sur Tesseract (local, aucune fuite vers un cloud externe).
 * Si Tesseract n'est pas installé sur l'hôte, l'erreur est signalée explicitement tout en
 * conservant le fichier original dans GridFS pour saisie manuelle.
 */
@Service
public class OcrService {

    private static final Pattern DATE_DMY = Pattern.compile("\\b(\\d{2})[/\\-](\\d{2})[/\\-](\\d{4})\\b");
    private static final Pattern DATE_ISO = Pattern.compile("\\b(\\d{4})[/\\-](\\d{2})[/\\-](\\d{2})\\b");
    private static final Pattern LAB_PATTERN = Pattern.compile("(?i)(?:laboratoire|labo)\\s*[:\\-]?\\s*([A-Za-zÀ-ÿ0-9\\s'\\-]{3,50})");
    private static final Pattern VALUE_UNIT_PATTERN = Pattern.compile("([A-Za-zÀ-ÿ\\s]{3,30}?)\\s*[:=]?\\s*(\\d+(?:[.,]\\d{1,3})?)\\s*(g/L|mg/dL|mmol/L|UI/L|g/dL|µmol/L|umol/L|ng/mL|%)");

    private final FichierService fichierService;
    private final String tesseractPath;
    private final String tesseractLang;
    private final boolean ocrEnabled;

    public OcrService(
            FichierService fichierService,
            @Value("${medilink.ocr.tesseract-path:tesseract}") String tesseractPath,
            @Value("${medilink.ocr.lang:fra+eng}") String tesseractLang,
            @Value("${medilink.ocr.enabled:true}") boolean ocrEnabled
    ) {
        this.fichierService = fichierService;
        this.tesseractPath = tesseractPath;
        this.tesseractLang = tesseractLang;
        this.ocrEnabled = ocrEnabled;
    }

    public OcrAnalyseResponseDto analyserEtSauvegarder(MultipartFile file, Long patientId, String description) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Aucun fichier fourni.");
        }

        FichierUploadRequest uploadReq = new FichierUploadRequest();
        uploadReq.setPatientId(patientId);
        uploadReq.setDescription(description != null && !description.isBlank() ? description.trim() : "Document importé via OCR");
        FichierResponseDto saved = fichierService.upload(file, uploadReq);

        String contentType = saved.getContentType() != null ? saved.getContentType().toLowerCase(Locale.ROOT) : "";
        boolean isImage = contentType.startsWith("image/");

        if (!ocrEnabled) {
            return unavailable(saved, "Moteur OCR désactivé dans la configuration serveur. Saisie manuelle disponible.");
        }
        if (!isImage) {
            return unavailable(
                    saved,
                    "Extraction OCR directe disponible uniquement pour les images (PNG/JPEG/WEBP) via Tesseract. "
                            + "Le fichier PDF a été conservé dans GridFS ; complétez les champs manuellement."
            );
        }

        Path temp = null;
        try {
            String ext = guessExtension(contentType);
            temp = Files.createTempFile("medilink-ocr-", ext);
            Files.write(temp, file.getBytes());

            ProcessBuilder pb = new ProcessBuilder(
                    tesseractPath, temp.toString(), "stdout", "-l", tesseractLang
            );
            pb.redirectErrorStream(false);
            Process proc = pb.start();
            boolean finished = proc.waitFor(20, TimeUnit.SECONDS);
            if (!finished) {
                proc.destroyForcibly();
                return unavailable(saved, "Délai OCR dépassé (timeout). Le document original est conservé dans GridFS.");
            }
            if (proc.exitValue() != 0) {
                return unavailable(saved, "Tesseract a retourné une erreur. Le document original est conservé dans GridFS.");
            }

            String text = new String(proc.getInputStream().readAllBytes(), StandardCharsets.UTF_8).trim();
            return parseExtractedText(saved, text);
        } catch (IOException e) {
            return unavailable(
                    saved,
                    "Moteur OCR (Tesseract) non disponible sur le serveur. "
                            + "Le document original a été conservé dans GridFS ; vous pouvez saisir ou corriger les informations manuellement."
            );
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return unavailable(saved, "Traitement OCR interrompu.");
        } finally {
            if (temp != null) {
                try {
                    Files.deleteIfExists(temp);
                } catch (IOException ignored) {
                }
            }
        }
    }

    OcrAnalyseResponseDto parseExtractedText(FichierResponseDto saved, String text) {
        String safeText = text != null ? text : "";
        String category = classify(safeText);
        LocalDate date = extractDate(safeText);
        String lab = extractLab(safeText);
        String nomAnalyse = null;
        Double valeur = null;
        String unite = null;

        Matcher vm = VALUE_UNIT_PATTERN.matcher(safeText);
        if (vm.find()) {
            String candidate = vm.group(1).trim();
            if (!candidate.isBlank()) nomAnalyse = candidate;
            try {
                valeur = Double.parseDouble(vm.group(2).replace(',', '.'));
            } catch (NumberFormatException ignored) {
            }
            unite = vm.group(3);
        }

        String msg = safeText.isBlank()
                ? "Aucun texte lisible détecté dans ce document. Veuillez saisir les informations manuellement."
                : "Texte extrait par Tesseract. Vérifiez et corrigez les champs avant validation.";

        return new OcrAnalyseResponseDto(
                saved.getId(),
                saved.getNomFichier(),
                saved.getContentType(),
                true,
                "Tesseract (" + tesseractLang + ")",
                msg,
                safeText,
                category,
                date,
                lab,
                nomAnalyse,
                valeur,
                unite,
                "EN_ATTENTE_VALIDATION"
        );
    }

    String classify(String text) {
        String t = text.toLowerCase(Locale.ROOT);
        if (t.contains("ordonnance") || t.contains("posologie") || t.contains("prescription") || t.contains("comprim")) {
            return "ORDONNANCE";
        }
        if (t.contains("radio") || t.contains("scanner") || t.contains("irm") || t.contains("échographie") || t.contains("echographie")) {
            return "RADIOLOGIE";
        }
        if (t.contains("hémoglobine") || t.contains("hemoglobine") || t.contains("glycémie") || t.contains("glycemie")
                || t.contains("cholestérol") || t.contains("cholesterol") || t.contains("créatinine")
                || t.contains("laboratoire") || t.contains("bilan")) {
            return "ANALYSE";
        }
        if (t.contains("certificat")) {
            return "CERTIFICAT";
        }
        if (t.contains("compte rendu") || t.contains("compte-rendu") || t.contains("conclusion")) {
            return "COMPTE_RENDU";
        }
        return "AUTRE";
    }

    private LocalDate extractDate(String text) {
        Matcher iso = DATE_ISO.matcher(text);
        if (iso.find()) {
            try {
                return LocalDate.parse(iso.group(1) + "-" + iso.group(2) + "-" + iso.group(3));
            } catch (Exception ignored) {
            }
        }
        Matcher dmy = DATE_DMY.matcher(text);
        if (dmy.find()) {
            try {
                return LocalDate.parse(
                        dmy.group(1) + "/" + dmy.group(2) + "/" + dmy.group(3),
                        DateTimeFormatter.ofPattern("dd/MM/yyyy")
                );
            } catch (Exception ignored) {
            }
        }
        return null;
    }

    private String extractLab(String text) {
        Matcher m = LAB_PATTERN.matcher(text);
        if (m.find()) {
            return m.group(1).split("\\R")[0].trim();
        }
        return null;
    }

    private OcrAnalyseResponseDto unavailable(FichierResponseDto saved, String message) {
        return new OcrAnalyseResponseDto(
                saved.getId(),
                saved.getNomFichier(),
                saved.getContentType(),
                false,
                "Tesseract (" + tesseractPath + ")",
                message,
                "",
                "AUTRE",
                null,
                null,
                null,
                null,
                null,
                "EN_ATTENTE_VALIDATION"
        );
    }

    private String guessExtension(String contentType) {
        if (contentType.contains("png")) return ".png";
        if (contentType.contains("webp")) return ".webp";
        return ".jpg";
    }
}
