package com.themistra.payment.hold;

/** No open hold for that payment: unknown, not held, or already closed (404). */
public class HoldNotFoundException extends RuntimeException {
    public HoldNotFoundException() {
        super("No open hold for this payment");
    }
}
