package com.themistra.auth.authz.dto;

import java.time.Instant;

/** The caller's own merchant request. {@code status} is PENDING, APPROVED or DECLINED; {@code decidedAt}
 * is null until an admin decides. */
public record MerchantRequestResponse(String status, Instant requestedAt, Instant decidedAt) {
}
