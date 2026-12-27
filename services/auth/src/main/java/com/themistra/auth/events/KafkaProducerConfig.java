package com.themistra.auth.events;

import org.apache.kafka.clients.producer.ProducerConfig;
import org.apache.kafka.common.serialization.StringSerializer;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.autoconfigure.kafka.KafkaConnectionDetails;
import org.springframework.boot.autoconfigure.kafka.KafkaProperties;
import org.springframework.boot.ssl.SslBundles;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.core.DefaultKafkaProducerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.core.ProducerFactory;

import java.util.HashMap;
import java.util.Map;

/**
 * Explicit producer configuration rather than relying on Boot's autoconfigured KafkaTemplate —
 * autoconfiguration's generic type resolution (KafkaTemplate&lt;Object,Object&gt; vs the
 * String/String pair the relay needs) is version-sensitive; declaring it directly here removes
 * the ambiguity entirely.
 */
@Configuration
public class KafkaProducerConfig {

    /** spec/infra L19 (spike S2 AC6): start from Spring Boot's producer properties, so the security protocol,
     * SASL settings and the CA ({@code spring.kafka.security.*}, {@code spring.kafka.ssl.*},
     * {@code spring.kafka.properties.*}) reach this producer from environment variables. A map built by hand
     * stayed PLAINTEXT against the TLS listener and never published. */
    @Bean
    public ProducerFactory<String, String> outboxProducerFactory(KafkaProperties kafkaProperties,
            ObjectProvider<SslBundles> sslBundles, KafkaConnectionDetails connectionDetails) {
        Map<String, Object> props = refuseUnresolved(new HashMap<>(kafkaProperties.buildProducerProperties(sslBundles.getIfAvailable())));
        // Open-issues sweep (2026-10-19): the broker address comes from the connection details, not the raw
        // property. They agree in production; in tests @ServiceConnection supplies the container's address only
        // here (the raw property sent the outbox to localhost:9094 and three Kafka integration tests timed out).
        props.put(ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, connectionDetails.getProducer().getBootstrapServers());
        // The relay depends on these; set last, so no spring.kafka.producer.* or spring.kafka.properties.* value
        // can loosen them.
        props.put(ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class);
        props.put(ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, StringSerializer.class);
        props.put(ProducerConfig.ACKS_CONFIG, "all");
        props.put(ProducerConfig.ENABLE_IDEMPOTENCE_CONFIG, true);
        return new DefaultKafkaProducerFactory<>(props);
    }

    /** Secrets the prod profile supplies; when present, a blank one is as missing as an unset one. */
    static final java.util.Set<String> SECRET_KEYS = java.util.Set.of("sasl.jaas.config", "ssl.truststore.certificates");

    /** Boot binds an unset {@code ${VAR}} as its literal text rather than failing (measured 2026-12-27), so a
     * missing Kafka secret would surface only at the first publish, as a JAAS parse error. Refuse it here, at
     * startup, by the variable's name; and refuse a secret that is set but blank. A real Kafka value never
     * contains {@code ${}: Strimzi's SCRAM passwords are alphanumeric, and a PEM is base64. */
    static Map<String, Object> refuseUnresolved(Map<String, Object> props) {
        props.forEach((key, value) -> {
            if (value instanceof String text && text.contains("${")) {
                throw new IllegalStateException("Kafka setting " + key + " is unresolved (" + text
                        + "): set that environment variable");
            }
            if (SECRET_KEYS.contains(key) && (value == null || value.toString().isBlank())) {
                throw new IllegalStateException("Kafka setting " + key + " is blank: its secret has no value");
            }
        });
        return props;
    }

    @Bean
    public KafkaTemplate<String, String> outboxKafkaTemplate(
            ProducerFactory<String, String> outboxProducerFactory) {
        return new KafkaTemplate<>(outboxProducerFactory);
    }
}
