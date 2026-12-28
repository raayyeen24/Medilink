package tn.esprit.medilink.facturation.messaging;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Service;
import tn.esprit.medilink.facturation.config.RabbitMqConfig;
import tn.esprit.medilink.facturation.entity.Facture;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class FactureEventPublisher {

    public static final String SCHEMA_VERSION = "1.0";

    private final RabbitTemplate rabbitTemplate;

    public void publishFactureCreated(Facture facture) {
        try {
            String eventId = UUID.randomUUID().toString();
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("factureId", facture.getId());
            payload.put("numero", facture.getNumero());
            payload.put("patientId", facture.getPatientId());
            payload.put("patientNom", facture.getPatientNom());
            payload.put("praticienId", facture.getPraticienId());
            payload.put("praticienNom", facture.getPraticienNom());
            payload.put("consultationId", facture.getConsultationId());
            payload.put("rendezVousId", facture.getRendezVousId());
            payload.put("montantTTC", facture.getMontantTTC());
            payload.put("statut", facture.getStatut());

            Map<String, Object> envelope = new LinkedHashMap<>();
            envelope.put("eventId", eventId);
            envelope.put("eventType", "FactureCreatedEvent");
            envelope.put("schemaVersion", SCHEMA_VERSION);
            envelope.put("timestamp", Instant.now().toString());
            envelope.put("payload", payload);

            rabbitTemplate.convertAndSend(RabbitMqConfig.EVENTS_EXCHANGE, RabbitMqConfig.RK_FACTURE_CREATED, envelope);
            log.info("RabbitMQ published FactureCreatedEvent (eventId={}, factureId={})", eventId, facture.getId());
        } catch (Exception ex) {
            log.warn("RabbitMQ publish failed for FactureCreatedEvent ({}): {}", facture.getId(), ex.getMessage());
        }
    }
}
