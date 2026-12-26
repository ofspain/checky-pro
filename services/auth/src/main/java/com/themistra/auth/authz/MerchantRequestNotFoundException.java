package com.themistra.auth.authz;

/** No merchant request, or none still pending, for this account (404). */
public class MerchantRequestNotFoundException extends RuntimeException {
    public MerchantRequestNotFoundException() {
        super("No pending merchant request for this account");
    }
}
