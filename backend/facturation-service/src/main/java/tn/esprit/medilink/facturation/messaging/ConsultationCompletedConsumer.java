package tn.esprit.medilink.facturation.messaging;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.medilink.facturation.config.RabbitMqConfig;
import tn.esprit.medilink.facturation.entity.Facture;
import tn.esprit.medilink.facturation.entity.LigneFacture;
import tn.esprit.medilink.facturation.entity.ProcessedEvent;
import tn.esprit.medilink.facturation.entity.TarifPraticien;
import tn.esprit.medilink.facturation.repository.FactureRepository;
import tn.esprit.medilink.facturation.repository.ProcessedEventRepository;
import tn.esprit.medilink.facturation.repository.TarifPraticienRepository;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@Slf4j
@Component
@RequiredArgsConstructor
public class ConsultationCompletedConsumer {

    private final ProcessedEventRepository processedEventRepository;
    private final FactureRepository factureRepository;
    private final TarifPraticienRepository tarifRepository;
    private final FactureEventPublisher factureEventPublisher;

    @RabbitListener(queues = RabbitMqConfig.FACTURATION_QUEUE)
    @Transactional
    @SuppressWarnings("unchecked")
    public void handleConsultationCompleted(Map<String, Object> envelope) {
        String eventId = asString(envelope.get("eventId"));
        String eventType = asString(envelope.get("eventType"));
        if (eventId != null && processedEventRepository.existsById(eventId)) {
            log.info("Idempotence : événement {} déjà traité, ignoré.", eventId);
            return;
        }

        Object rawPayload = envelope.get("payload");
        if (!(rawPayload instanceof Map<?, ?> payloadMap)) {
            log.warn("Payload invalide pour ConsultationCompletedEvent (eventId={})", eventId);
            return;
        }
        Map<String, Object> payload = (Map<String, Object>) payloadMap;

        String consultationId = asString(payload.get("consultationId"));
        if (consultationId != null && factureRepository.existsByConsultationId(consultationId)) {
            log.info("Facture déjà existante pour consultationId={}, aucun doublon créé.", consultationId);
            markProcessed(eventId, eventType);
            return;
        }

        Long patientId = asLong(payload.get("patientId"));
        Long praticienId = asLong(payload.get("praticienId"));
        String patientNom = nonBlankOrDefault(asString(payload.get("patientNom")), "Patient #" + patientId);
        String praticienNom = nonBlankOrDefault(asString(payload.get("praticienNom")), "Praticien #" + praticienId);
        String cabinetNom = asString(payload.get("cabinetNom"));
        String rendezVousId = asString(payload.get("rendezVousId"));
        String motif = nonBlankOrDefault(asString(payload.get("motif")), "Consultation médicale");

        double ht = asDouble(payload.get("tarifMontant"), 0.0);
        double tva = 19.0;
        String tarifId = null;

        if (ht <= 0.0 && praticienId != null) {
            List<TarifPraticien> tarifs = tarifRepository.findByPraticienIdAndActifTrueOrderByNomAsc(praticienId);
            if (!tarifs.isEmpty()) {
                TarifPraticien t = tarifs.get(0);
                ht = t.getMontantHT() != null ? t.getMontantHT() : 80.0;
                tva = t.getTva() != null ? t.getTva() : 19.0;
                tarifId = t.getId();
                motif = t.getNom();
            } else {
                ht = 80.0;
            }
        }
        double ttc = Math.round(ht * (1.0 + tva / 100.0) * 100.0) / 100.0;

        BigDecimal ttcBd = BigDecimal.valueOf(ttc).setScale(2, RoundingMode.HALF_UP);
        BigDecimal zero = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        Facture facture = Facture.builder()
                .patientId(patientId)
                .patientNom(patientNom)
                .praticienId(praticienId)
                .praticienNom(praticienNom)
                .consultationId(consultationId)
                .rendezVousId(rendezVousId)
                .tarifId(tarifId)
                .cabinetNom(cabinetNom)
                .description(motif)
                .dateEmission(LocalDate.now())
                .dateEcheance(LocalDate.now().plusDays(15))
                .montantHT(Math.round(ht * 100.0) / 100.0)
                .tva(tva)
                .montantTTC(ttc)
                .cnamAffilie(false)
                .tauxCnam(zero)
                .montantCnam(zero)
                .montantPatient(ttcBd)
                .montantPayePatient(zero)
                .resteAPayerPatient(ttcBd)
                .cnamStatut("NON_APPLICABLE")
                .statut("EN_ATTENTE")
                .lignes(List.of(new LigneFacture(motif, 1, Math.round(ht * 100.0) / 100.0)))
                .build();

        Facture saved = factureRepository.save(facture);
        markProcessed(eventId, eventType);
        factureEventPublisher.publishFactureCreated(saved);
        log.info("Facture auto-créée depuis ConsultationCompletedEvent : id={}, consultationId={}", saved.getId(), consultationId);
    }

    private void markProcessed(String eventId, String eventType) {
        if (eventId != null && !eventId.isBlank()) {
            processedEventRepository.save(new ProcessedEvent(
                    eventId,
                    eventType != null ? eventType : "ConsultationCompletedEvent",
                    Instant.now()
            ));
        }
    }

    private String asString(Object o) {
        return o != null ? o.toString().trim() : null;
    }

    private String nonBlankOrDefault(String s, String def) {
        return (s != null && !s.isBlank()) ? s : def;
    }

    private Long asLong(Object o) {
        if (o instanceof Number n) return n.longValue();
        if (o instanceof String s && !s.isBlank()) {
            try { return Long.parseLong(s.trim()); } catch (NumberFormatException ignored) { return null; }
        }
        return null;
    }

    private double asDouble(Object o, double def) {
        if (o instanceof Number n) return n.doubleValue();
        if (o instanceof String s && !s.isBlank()) {
            try { return Double.parseDouble(s.trim()); } catch (NumberFormatException ignored) { return def; }
        }
        return def;
    }
}
