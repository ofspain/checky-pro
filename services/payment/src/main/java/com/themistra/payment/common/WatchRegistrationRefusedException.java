package com.themistra.payment.common;

import java.util.List;

/**
 * FU-T104-2 (2026-12-24): Crypto Service refused a watch registration because of input the merchant
 * gave - a pay-to or token address that is not valid on the chain, for instance. It answered 400; this
 * used to surface as a 503 "crypto service unavailable", which blamed an outage for the merchant's typo.
 *
 * <p>{@link #fields()} are {@code CreateInvoiceRequest}'s names, in crypto's order. Crypto's own text is
 * deliberately not carried: the merchant's answer is payment's wording.</p>
 */
public class WatchRegistrationRefusedException extends RuntimeException {

    private final List<String> fields;

    public WatchRegistrationRefusedException(List<String> fields) {
        super("Crypto Service refused the watch registration on " + fields);
        this.fields = List.copyOf(fields);
    }

    public List<String> fields() {
        return fields;
    }
}
