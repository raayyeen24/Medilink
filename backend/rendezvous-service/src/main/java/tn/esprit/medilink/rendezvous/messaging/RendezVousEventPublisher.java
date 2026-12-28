package tn.esprit.medilink.rendezvous.messaging;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.medilink.rendezvous.config.RabbitMqConfig;
import tn.esprit.medilink.rendezvous.entity.Consultation;
import tn.esprit.medilink.rendezvous.entity.OutboxEvent;
import tn.esprit.medilink.rendezvous.entity.RendezVous;
import tn.esprit.medilink.rendezvous.repository.OutboxEventRepository;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class RendezVousEventPublisher {

    public static final String SCHEMA_VERSION = "1.0";

    private final OutboxEventRepository outboxRepository;
    private final RabbitTemplate rabbitTemplate;
    private final ObjectMapper objectMapper;

    public void enqueueRendezVousEvent(String eventType, String routingKey, RendezVous rdv) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("rendezVousId", rdv.getId());
        payload.put("patientId", rdv.getPatientId());
        payload.put("patientNom", rdv.getPatientNom());
        payload.put("praticienId", rdv.getPraticienId());
        payload.put("praticienNom", rdv.getPraticienNom());
        payload.put("cabinetNom", rdv.getCabinetNom());
        payload.put("specialite", rdv.getSpecialite());
        payload.put("date", rdv.getDate() != null ? rdv.getDate().toString() : null);
        payload.put("heure", rdv.getHeure());
        payload.put("statut", rdv.getStatut() != null ? rdv.getStatut().name() : null);
        payload.put("motif", rdv.getMotif());
        saveOutbox(eventType, routingKey, payload);
    }

    public void enqueueConsultationCompleted(Consultation c) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("consultationId", c.getId());
        payload.put("rendezVousId", c.getRendezVousId());
        payload.put("patientId", c.getPatientId());
        payload.put("patientNom", c.getPatientNom());
        payload.put("praticienId", c.getPraticienId());
        payload.put("praticienNom", c.getPraticienNom());
        payload.put("cabinetNom", c.getCabinetNom());
        payload.put("dateConsultation", c.getDateConsultation() != null ? c.getDateConsultation().toString() : null);
        payload.put("motif", c.getMotif());
        payload.put("tarifMontant", c.getTarifMontant());
        saveOutbox("ConsultationCompletedEvent", RabbitMqConfig.RK_CONSULTATION_COMPLETED, payload);
    }

    private void saveOutbox(String eventType, String routingKey, Map<String, Object> payload) {
        try {
            String eventId = UUID.randomUUID().toString();
            Map<String, Object> envelope = new LinkedHashMap<>();
            envelope.put("eventId", eventId);
            envelope.put("eventType", eventType);
            envelope.put("schemaVersion", SCHEMA_VERSION);
            envelope.put("timestamp", Instant.now().toString());
            envelope.put("payload", payload);

            String json = objectMapper.writeValueAsString(envelope);
            outboxRepository.save(OutboxEvent.builder()
                    .id(eventId)
                    .eventType(eventType)
                    .routingKey(routingKey)
                    .payloadJson(json)
                    .published(false)
                    .createdAt(Instant.now())
                    .attempts(0)
                    .build());
        } catch (Exception ex) {
            log.error("Erreur lors de la sérialisation de l'événement outbox {} : {}", eventType, ex.getMessage());
        }
    }

    @Scheduled(fixedDelayString = "${medilink.outbox.poll-ms:3000}")
    @Transactional
    public void flushOutbox() {
        List<OutboxEvent> pending = outboxRepository.findTop50ByPublishedFalseOrderByCreatedAtAsc();
        for (OutboxEvent evt : pending) {
            try {
                @SuppressWarnings("unchecked")
                Map<String, Object> envelope = objectMapper.readValue(evt.getPayloadJson(), Map.class);
                rabbitTemplate.convertAndSend(RabbitMqConfig.EVENTS_EXCHANGE, evt.getRoutingKey(), envelope);
                evt.setPublished(true);
                evt.setPublishedAt(Instant.now());
                evt.setAttempts(evt.getAttempts() + 1);
                outboxRepository.save(evt);
                log.info("RabbitMQ published {} (eventId={}, rk={})", evt.getEventType(), evt.getId(), evt.getRoutingKey());
            } catch (Exception ex) {
                evt.setAttempts(evt.getAttempts() + 1);
                outboxRepository.save(evt);
                log.warn("RabbitMQ publish failed for {} (attempt {}): {}", evt.getId(), evt.getAttempts(), ex.getMessage());
            }
        }
    }
}
