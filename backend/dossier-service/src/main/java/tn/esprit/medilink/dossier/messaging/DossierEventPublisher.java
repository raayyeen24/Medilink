package tn.esprit.medilink.dossier.messaging;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Service;
import tn.esprit.medilink.dossier.config.RabbitMqConfig;
import tn.esprit.medilink.dossier.entity.DocumentMedical;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Publie uniquement des métadonnées non binaires liées au dossier médical.
 * Aucun contenu de fichier médical n'est jamais envoyé dans RabbitMQ.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class DossierEventPublisher {

    public static final String SCHEMA_VERSION = "1.0";

    private final RabbitTemplate rabbitTemplate;

    public void publishDocumentEvent(String eventType, String routingKey, DocumentMedical doc) {
        if (doc == null) return;
        try {
            String eventId = UUID.randomUUID().toString();
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("documentId", doc.getId());
            payload.put("patientId", doc.getPatientId());
            payload.put("auteurId", doc.getAuteurId());
            payload.put("type", doc.getType());
            payload.put("titre", doc.getTitre());
            payload.put("hasFichier", doc.getFichier() != null && !doc.getFichier().isBlank());

            Map<String, Object> envelope = new LinkedHashMap<>();
            envelope.put("eventId", eventId);
            envelope.put("eventType", eventType);
            envelope.put("schemaVersion", SCHEMA_VERSION);
            envelope.put("timestamp", Instant.now().toString());
            envelope.put("payload", payload);

            rabbitTemplate.convertAndSend(RabbitMqConfig.EVENTS_EXCHANGE, routingKey, envelope);
            log.info("RabbitMQ published {} (eventId={}, documentId={})", eventType, eventId, doc.getId());
        } catch (Exception ex) {
            log.warn("RabbitMQ publish failed for {} ({}): {}", eventType, doc.getId(), ex.getMessage());
        }
    }
}
