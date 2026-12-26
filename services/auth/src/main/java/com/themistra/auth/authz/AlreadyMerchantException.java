package com.themistra.auth.authz;

/** The caller already holds MERCHANT, so there is nothing to ask for (409). */
public class AlreadyMerchantException extends RuntimeException {
    public AlreadyMerchantException() {
        super("This account already has merchant access");
    }
}
