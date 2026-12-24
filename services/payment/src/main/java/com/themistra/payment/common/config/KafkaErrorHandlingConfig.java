package com.themistra.payment.common.config;

import com.themistra.payment.payment.PaymentNotYetKnownException;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.listener.DefaultErrorHandler;
import org.springframework.util.backoff.BackOff;
import org.springframework.util.backoff.FixedBackOff;

/**
 * FU-T105-1: the listeners' error handler. Spring Boot applies a {@code CommonErrorHandler} bean to
 * its auto-configured listener container factory.
 *
 * <p>Only {@link PaymentNotYetKnownException} waits: an event that arrived before its payment is
 * redelivered every 250 ms for 5 s, which is ample for {@code chain.tx.seen}'s write to land. Every
 * other failure keeps exactly what Boot did before this bean existed, {@code DefaultErrorHandler}'s
 * own default of 9 immediate retries, so no other listener's behaviour changes. When retries run
 * out the record is logged at ERROR and skipped, as before.</p>
 */
@Configuration
public class KafkaErrorHandlingConfig {

    static final long NOT_YET_KNOWN_INTERVAL_MS = 250;
    static final long NOT_YET_KNOWN_ATTEMPTS = 20;
    private static final FixedBackOff BOOT_DEFAULT = new FixedBackOff(0L, 9L);

    @Bean
    public DefaultErrorHandler kafkaErrorHandler() {
        DefaultErrorHandler handler = new DefaultErrorHandler(BOOT_DEFAULT);
        handler.setBackOffFunction((record, exception) -> backOffFor(exception));
        return handler;
    }

    /** Package-visible so the choice can be tested without a broker. */
    static BackOff backOffFor(Exception exception) {
        for (Throwable cause = exception; cause != null; cause = cause.getCause()) {
            if (cause instanceof PaymentNotYetKnownException) {
                return new FixedBackOff(NOT_YET_KNOWN_INTERVAL_MS, NOT_YET_KNOWN_ATTEMPTS);
            }
        }
        return BOOT_DEFAULT;
    }
}
