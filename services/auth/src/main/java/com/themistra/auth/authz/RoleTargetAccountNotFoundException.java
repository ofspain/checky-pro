package com.themistra.auth.authz;

import java.util.UUID;

/**
 * FU-T89-1 (2026-12-24): a role or template operation named an account that does not exist. authz may
 * not depend on the account module (D-017), so this is its own exception, answered exactly as the
 * account module answers {@code AccountNotFoundException}: 404 not-found, "Account not found".
 */
public class RoleTargetAccountNotFoundException extends RuntimeException {

    public RoleTargetAccountNotFoundException(UUID accountUuid) {
        super("Account not found: " + accountUuid);
    }
}
