package com.themistra.auth.config;

import org.junit.jupiter.api.Test;
import org.springframework.boot.DefaultBootstrapContext;
import org.springframework.boot.autoconfigure.kafka.KafkaProperties;
import org.springframework.boot.context.config.ConfigDataEnvironmentPostProcessor;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.core.env.SystemEnvironmentPropertySource;
import org.springframework.core.io.DefaultResourceLoader;
import com.themistra.auth.token.JwksConfig;
import com.themistra.auth.token.SigningKeyMaterial;
import com.themistra.auth.token.SigningKeysProperties;

import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * spec/infra T3 (L19, R20, R30, R32, R33): the shipped {@code application-prod.properties}, loaded the way Boot
 * loads it. The profile arrives as the pod gives it, the environment variable {@code SPRING_PROFILES_ACTIVE},
 * which outranks {@code spring.profiles.active=local} in {@code application.properties}; the machine's own
 * environment is replaced so nothing leaks in.
 */
class ProdProfileTest {

    static final Map<String, Object> SECRETS = Map.of(
            "KAFKA_SASL_JAAS_CONFIG", "test-jaas-config", "KAFKA_CA_PEM", "test-ca-pem");

    static ConfigurableEnvironment environment(Map<String, Object> variables) {
        var env = new StandardEnvironment();
        env.getPropertySources().replace(StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME,
                new SystemEnvironmentPropertySource(StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME,
                        new HashMap<>(variables)));
        ConfigDataEnvironmentPostProcessor.applyTo(env, new DefaultResourceLoader(), new DefaultBootstrapContext());
        return env;
    }

    static ConfigurableEnvironment prod(Map<String, Object> extra) {
        var variables = new HashMap<String, Object>(extra);
        variables.put("SPRING_PROFILES_ACTIVE", "prod");
        return environment(variables);
    }

    @Test
    void prodIsTheOnlyActiveProfileWhenThePodSetsIt() {
        assertThat(prod(SECRETS).getActiveProfiles()).containsExactly("prod");
    }

    @Test
    void prodDrainsGracefullyWithinTheTimeT22Expects() {
        var env = prod(SECRETS);
        assertThat(env.getProperty("server.shutdown")).isEqualTo("graceful");
        assertThat(env.getProperty("spring.lifecycle.timeout-per-shutdown-phase")).isEqualTo("20s");
    }

    @Test
    void prodHasSeparateStateOnlyLivenessAndReadinessGroups() {
        var env = prod(SECRETS);
        assertThat(env.getProperty("management.endpoint.health.probes.enabled")).isEqualTo("true");
        assertThat(env.getProperty("management.endpoint.health.group.liveness.include")).isEqualTo("livenessState");
        assertThat(env.getProperty("management.endpoint.health.group.readiness.include")).isEqualTo("readinessState");
    }

    @Test
    void prodKafkaClientsUseScramOverTlsWithTheSecretsFromTheEnvironment() {
        var kafka = Binder.get(prod(SECRETS)).bind("spring.kafka", KafkaProperties.class).get();
        var props = new com.themistra.auth.events.KafkaProducerConfig().outboxProducerFactory(kafka,
                new org.springframework.beans.factory.support.StaticListableBeanFactory().getBeanProvider(
                        org.springframework.boot.ssl.SslBundles.class), () -> java.util.List.of("kafka:9093"))
                .getConfigurationProperties();
        assertThat(props).containsEntry("security.protocol", "SASL_SSL")
                .containsEntry("sasl.mechanism", "SCRAM-SHA-512")
                .containsEntry("sasl.jaas.config", "test-jaas-config")
                .containsEntry("ssl.truststore.type", "PEM")
                .containsEntry("ssl.truststore.certificates", "test-ca-pem");
    }

    @Test
    void aMissingKafkaSecretFailsStartupByItsName() {
        var kafka = Binder.get(prod(Map.of("KAFKA_CA_PEM", "test-ca-pem"))).bind("spring.kafka", KafkaProperties.class).get();
        assertThatThrownBy(() -> new com.themistra.auth.events.KafkaProducerConfig().outboxProducerFactory(kafka,
                new org.springframework.beans.factory.support.StaticListableBeanFactory().getBeanProvider(
                        org.springframework.boot.ssl.SslBundles.class), () -> java.util.List.of("kafka:9093")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("KAFKA_SASL_JAAS_CONFIG");
    }

    @Test
    void eachKafkaSecretSetButBlankFailsStartupByItsKey() {
        for (var blank : Map.of("KAFKA_SASL_JAAS_CONFIG", "sasl.jaas.config",
                "KAFKA_CA_PEM", "ssl.truststore.certificates").entrySet()) {
            var variables = new HashMap<String, Object>(SECRETS);
            variables.put(blank.getKey(), "");
            var kafka = Binder.get(prod(variables)).bind("spring.kafka", KafkaProperties.class).get();
            assertThatThrownBy(() -> new com.themistra.auth.events.KafkaProducerConfig().outboxProducerFactory(kafka,
                    new org.springframework.beans.factory.support.StaticListableBeanFactory().getBeanProvider(
                            org.springframework.boot.ssl.SslBundles.class), () -> java.util.List.of("kafka:9093")))
                    .as(blank.getKey())
                    .isInstanceOf(IllegalStateException.class)
                    .hasMessageContaining(blank.getValue() + " is blank");
        }
    }

    @Test
    void theLocalProfileIsUnchanged() {
        var env = environment(Map.of());
        assertThat(env.getActiveProfiles()).containsExactly("local");
        assertThat(env.getProperty("spring.kafka.security.protocol")).isNull();
        assertThat(env.getProperty("spring.lifecycle.timeout-per-shutdown-phase")).isNull();
    }

    @Test
    void prodRequiresConfiguredSigningKeysEvenIfTheVariableSaysOtherwise() {
        var variables = new HashMap<String, Object>(SECRETS);
        variables.put("JWT_REQUIRE_CONFIGURED", "false");
        var keys = Binder.get(prod(variables)).bind("themistra.auth.jwt", SigningKeysProperties.class).get();
        assertThat(keys.requireConfigured()).isTrue();
    }

    @EnableConfigurationProperties(SigningKeysProperties.class)
    static class SigningKeys {
    }

    /** The bean production runs (JwksConfig.jwkSource), started with the prod profile's value. */
    private static ApplicationContextRunner jwks(String... keyProperties) {
        var requireConfigured = prod(SECRETS).getProperty("themistra.auth.jwt.require-configured");
        return new ApplicationContextRunner().withUserConfiguration(SigningKeys.class, JwksConfig.class)
                .withPropertyValues("themistra.auth.jwt.require-configured=" + requireConfigured)
                .withPropertyValues(keyProperties);
    }

    @Test
    void theJwkSourceBeanRefusesToStartUnderProdWithoutKeys() {
        jwks().run(context -> assertThat(context).hasFailed().getFailure()
                .rootCause().hasMessageContaining("require-configured=true"));
    }

    @Test
    void theJwkSourceBeanStartsUnderProdWithAConfiguredKey() throws Exception {
        var generator = java.security.KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        var pem = "-----BEGIN PRIVATE KEY-----\n" + java.util.Base64.getMimeEncoder(64, "\n".getBytes())
                .encodeToString(generator.generateKeyPair().getPrivate().getEncoded()) + "\n-----END PRIVATE KEY-----\n";
        jwks("themistra.auth.jwt.current.kid=prod-test", "themistra.auth.jwt.current.private-key-pem=" + pem)
                .run(context -> assertThat(context).hasNotFailed().hasBean("jwkSource"));
    }

    @Test
    void prodWithoutSigningKeysRefusesToStart() {
        var keys = Binder.get(prod(SECRETS)).bind("themistra.auth.jwt", SigningKeysProperties.class).get();
        assertThatThrownBy(() -> SigningKeyMaterial.load(keys))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("require-configured=true");
    }
}
