package com.themistra.auth.authz.dto;

import java.time.Instant;
import java.util.UUID;

/** One pending request, as an admin sees it. */
public record PendingMerchantRequestResponse(UUID accountUuid, String email, Instant requestedAt) {
}
