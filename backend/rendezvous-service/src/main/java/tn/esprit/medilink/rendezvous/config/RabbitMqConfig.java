package tn.esprit.medilink.rendezvous.config;

import org.springframework.amqp.core.*;
import org.springframework.amqp.support.converter.JacksonJsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitMqConfig {

    public static final String EVENTS_EXCHANGE = "medilink.events";
    public static final String DLX_EXCHANGE = "medilink.dlx";

    public static final String RK_RDV_CREATED = "rendezvous.created";
    public static final String RK_RDV_ACCEPTED = "rendezvous.accepted";
    public static final String RK_RDV_REJECTED = "rendezvous.rejected";
    public static final String RK_RDV_CANCELLED = "rendezvous.cancelled";
    public static final String RK_CONSULTATION_COMPLETED = "consultation.completed";
    public static final String RK_FACTURE_CREATED = "facture.created";

    public static final String FACTURATION_QUEUE = "medilink.facturation.consultation.completed.queue";
    public static final String FACTURATION_DLQ = "medilink.facturation.consultation.completed.dlq";

    public static final String NOTIFICATIONS_QUEUE = "medilink.notifications.queue";
    public static final String NOTIFICATIONS_DLQ = "medilink.notifications.dlq";

    @Bean
    public TopicExchange eventsExchange() {
        return new TopicExchange(EVENTS_EXCHANGE, true, false);
    }

    @Bean
    public DirectExchange deadLetterExchange() {
        return new DirectExchange(DLX_EXCHANGE, true, false);
    }

    @Bean
    public Queue facturationQueue() {
        return QueueBuilder.durable(FACTURATION_QUEUE)
                .withArgument("x-dead-letter-exchange", DLX_EXCHANGE)
                .withArgument("x-dead-letter-routing-key", FACTURATION_DLQ)
                .build();
    }

    @Bean
    public Queue facturationDlq() {
        return QueueBuilder.durable(FACTURATION_DLQ).build();
    }

    @Bean
    public Binding facturationBinding() {
        return BindingBuilder.bind(facturationQueue()).to(eventsExchange()).with(RK_CONSULTATION_COMPLETED);
    }

    @Bean
    public Binding facturationDlqBinding() {
        return BindingBuilder.bind(facturationDlq()).to(deadLetterExchange()).with(FACTURATION_DLQ);
    }

    @Bean
    public Queue notificationsQueue() {
        return QueueBuilder.durable(NOTIFICATIONS_QUEUE)
                .withArgument("x-dead-letter-exchange", DLX_EXCHANGE)
                .withArgument("x-dead-letter-routing-key", NOTIFICATIONS_DLQ)
                .build();
    }

    @Bean
    public Queue notificationsDlq() {
        return QueueBuilder.durable(NOTIFICATIONS_DLQ).build();
    }

    @Bean
    public Binding notificationsRdvBinding() {
        return BindingBuilder.bind(notificationsQueue()).to(eventsExchange()).with("rendezvous.*");
    }

    @Bean
    public Binding notificationsConsultationBinding() {
        return BindingBuilder.bind(notificationsQueue()).to(eventsExchange()).with(RK_CONSULTATION_COMPLETED);
    }

    @Bean
    public Binding notificationsFactureBinding() {
        return BindingBuilder.bind(notificationsQueue()).to(eventsExchange()).with(RK_FACTURE_CREATED);
    }

    @Bean
    public Binding notificationsDlqBinding() {
        return BindingBuilder.bind(notificationsDlq()).to(deadLetterExchange()).with(NOTIFICATIONS_DLQ);
    }

    @Bean
    public MessageConverter messageConverter() {
        return new JacksonJsonMessageConverter();
    }
}
