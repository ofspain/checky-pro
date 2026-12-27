package com.themistra.auth.events;

import org.apache.kafka.clients.producer.ProducerConfig;
import org.apache.kafka.common.serialization.StringSerializer;
import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.autoconfigure.kafka.KafkaAutoConfiguration;
import org.springframework.boot.autoconfigure.kafka.KafkaConnectionDetails;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.kafka.core.DefaultKafkaProducerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.core.ProducerFactory;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * spec/infra T3 (L19, spike S2 AC6): the outbox producer is built from Spring Boot's Kafka properties, so
 * SCRAM-over-TLS given as {@code spring.kafka.*} environment values reaches it, and the relay's own settings
 * (acks, idempotence, String serializers) cannot be loosened through either override route.
 * {@code KafkaAutoConfiguration} is included so the test proves the explicit bean wins.
 */
class KafkaProducerConfigTest {

    private final ApplicationContextRunner contextRunner = new ApplicationContextRunner()
            .withPropertyValues("spring.kafka.bootstrap-servers=localhost:9094")
            .withConfiguration(AutoConfigurations.of(KafkaAutoConfiguration.class))
            .withUserConfiguration(KafkaProducerConfig.class);

    @SuppressWarnings("unchecked")
    private static Map<String, Object> producerProps(org.springframework.context.ApplicationContext context) {
        ProducerFactory<String, String> factory = context.getBean("outboxProducerFactory", ProducerFactory.class);
        assertThat(factory).isInstanceOf(DefaultKafkaProducerFactory.class);
        return ((DefaultKafkaProducerFactory<String, String>) factory).getConfigurationProperties();
    }

    @Test
    void producerFactoryHasAcksAllAndIdempotenceEnabled() {
        contextRunner.run(context -> {
            assertThat(context).hasNotFailed();
            var props = producerProps(context);
            assertThat(props.get(ProducerConfig.ACKS_CONFIG)).isEqualTo("all");
            assertThat(props.get(ProducerConfig.ENABLE_IDEMPOTENCE_CONFIG)).isEqualTo(true);
            assertThat(props.get(ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG)).isEqualTo(StringSerializer.class);
            assertThat(props.get(ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG)).isEqualTo(StringSerializer.class);
            assertThat(props.get(ProducerConfig.BOOTSTRAP_SERVERS_CONFIG)).asString().contains("localhost:9094");
        });
    }

    @Test
    void scramOverTlsGivenAsSpringKafkaPropertiesReachesTheOutboxProducer() {
        contextRunner.withPropertyValues(
                "spring.kafka.security.protocol=SASL_SSL",
                "spring.kafka.properties.sasl.mechanism=SCRAM-SHA-512",
                "spring.kafka.properties.sasl.jaas.config=test-jaas-config",
                "spring.kafka.ssl.trust-store-type=PEM",
                "spring.kafka.ssl.trust-store-certificates=test-ca-pem").run(context -> {
            assertThat(context).hasNotFailed();
            var props = producerProps(context);
            assertThat(props).containsEntry("security.protocol", "SASL_SSL")
                    .containsEntry("sasl.mechanism", "SCRAM-SHA-512")
                    .containsEntry("sasl.jaas.config", "test-jaas-config")
                    .containsEntry("ssl.truststore.type", "PEM")
                    .containsEntry("ssl.truststore.certificates", "test-ca-pem");
        });
    }

    @Test
    void neitherOverrideRouteLoosensAcksIdempotenceOrSerializers() {
        contextRunner.withPropertyValues(
                "spring.kafka.producer.acks=1",
                "spring.kafka.properties.acks=0",
                "spring.kafka.producer.properties.enable.idempotence=false",
                "spring.kafka.properties.enable.idempotence=false",
                "spring.kafka.producer.key-serializer=org.apache.kafka.common.serialization.ByteArraySerializer",
                "spring.kafka.producer.value-serializer=org.apache.kafka.common.serialization.ByteArraySerializer")
                .run(context -> {
            assertThat(context).hasNotFailed();
            var props = producerProps(context);
            assertThat(props.get(ProducerConfig.ACKS_CONFIG)).isEqualTo("all");
            assertThat(props.get(ProducerConfig.ENABLE_IDEMPOTENCE_CONFIG)).isEqualTo(true);
            assertThat(props.get(ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG)).isEqualTo(StringSerializer.class);
            assertThat(props.get(ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG)).isEqualTo(StringSerializer.class);
        });
    }

    @Test
    void exactlyOneStringStringKafkaTemplateBeanExists() {
        contextRunner.run(context -> {
            assertThat(context).hasSingleBean(KafkaTemplate.class);
            assertThat(context.getBean(KafkaTemplate.class).getDefaultTopic()).isNull();
        });
    }

    /** The connection details, not the raw property, supply the broker: what {@code @ServiceConnection} relies on. */
    @Test
    void bootstrapServersComeFromTheConnectionDetailsNotTheProperty() {
        contextRunner.withBean(KafkaConnectionDetails.class, () -> new KafkaConnectionDetails() {
            @Override
            public java.util.List<String> getBootstrapServers() {
                return java.util.List.of("container:19092");
            }
        }).run(context -> {
            assertThat(context).hasNotFailed();
            assertThat(producerProps(context).get(ProducerConfig.BOOTSTRAP_SERVERS_CONFIG))
                    .isEqualTo(java.util.List.of("container:19092"));
        });
    }
}
