package com.themistra.payment.payment;

/**
 * FU-T105-1: a chain event for a transaction whose payment does not exist yet. Transient, not a
 * poison message: crypto publishes {@code chain.tx.seen} and {@code chain.tx.confirmed} in the same
 * evaluation, on two topics consumed on separate threads, so {@code confirmed} can be handled before
 * {@code seen} has created the payment (measured locally: 25 ms early). Thrown so the listener's
 * transaction rolls back its dedupe row and the container redelivers the event
 * ({@link com.themistra.payment.common.config.KafkaErrorHandlingConfig}).
 */
public class PaymentNotYetKnownException extends RuntimeException {

    public PaymentNotYetKnownException(String chain, String txHash) {
        super("No payment yet for chain=" + chain + " txHash=" + txHash + " - redelivering until chain.tx.seen creates it");
    }
}
