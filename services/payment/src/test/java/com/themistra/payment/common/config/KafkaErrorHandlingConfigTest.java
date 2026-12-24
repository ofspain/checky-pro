package com.themistra.payment.common.config;

import com.themistra.payment.payment.PaymentNotYetKnownException;
import org.junit.jupiter.api.Test;
import org.springframework.util.backoff.BackOff;
import org.springframework.util.backoff.BackOffExecution;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** FU-T105-1: only an event that arrived before its payment waits for it; every other failure keeps
 * Spring Boot's default (9 immediate retries), so no other listener's behaviour changes. */
class KafkaErrorHandlingConfigTest {

    private static List<Long> intervals(BackOff backOff) {
        BackOffExecution execution = backOff.start();
        List<Long> out = new ArrayList<>();
        for (long next = execution.nextBackOff(); next != BackOffExecution.STOP; next = execution.nextBackOff()) {
            out.add(next);
        }
        return out;
    }

    @Test
    void anEventThatArrivedBeforeItsPaymentIsRedeliveredEvery250msForFiveSeconds() {
        List<Long> waits = intervals(KafkaErrorHandlingConfig.backOffFor(new PaymentNotYetKnownException("ETHEREUM", "0xabc")));
        assertThat(waits).hasSize(20).containsOnly(250L);
    }

    @Test
    void theCauseIsFoundWhenTheContainerWrapsIt() {
        RuntimeException wrapped = new RuntimeException("listener failed", new PaymentNotYetKnownException("ETHEREUM", "0xabc"));
        assertThat(intervals(KafkaErrorHandlingConfig.backOffFor(wrapped))).hasSize(20);
    }

    @Test
    void anyOtherFailureKeepsBootsDefaultOfNineImmediateRetries() {
        assertThat(intervals(KafkaErrorHandlingConfig.backOffFor(new IllegalStateException("boom"))))
                .hasSize(9).containsOnly(0L);
    }
}
