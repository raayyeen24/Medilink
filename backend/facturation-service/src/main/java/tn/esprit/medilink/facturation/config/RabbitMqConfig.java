package tn.esprit.medilink.facturation.config;

import org.springframework.amqp.core.*;
import org.springframework.amqp.support.converter.JacksonJsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitMqConfig {

    public static final String EVENTS_EXCHANGE = "medilink.events";
    public static final String DLX_EXCHANGE = "medilink.dlx";

    public static final String RK_CONSULTATION_COMPLETED = "consultation.completed";
    public static final String RK_FACTURE_CREATED = "facture.created";

    public static final String FACTURATION_QUEUE = "medilink.facturation.consultation.completed.queue";
    public static final String FACTURATION_DLQ = "medilink.facturation.consultation.completed.dlq";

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
    public MessageConverter messageConverter() {
        return new JacksonJsonMessageConverter();
    }
}
