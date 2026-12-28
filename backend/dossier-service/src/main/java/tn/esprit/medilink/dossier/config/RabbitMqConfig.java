package tn.esprit.medilink.dossier.config;

import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.support.converter.JacksonJsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitMqConfig {

    public static final String EVENTS_EXCHANGE = "medilink.events";
    public static final String RK_DOSSIER_DOCUMENT_CREATED = "dossier.document.created";
    public static final String RK_DOSSIER_DOCUMENT_UPDATED = "dossier.document.updated";
    public static final String RK_DOSSIER_DOCUMENT_DELETED = "dossier.document.deleted";

    @Bean
    public TopicExchange eventsExchange() {
        return new TopicExchange(EVENTS_EXCHANGE, true, false);
    }

    @Bean
    public MessageConverter messageConverter() {
        return new JacksonJsonMessageConverter();
    }
}
