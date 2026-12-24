package com.themistra.crypto.watch;

/** A {@code POST /internal/v1/watches} (R18) request that fails validation {@code @Valid} bean
 * validation on {@code RegisterWatchRequest} cannot express - {@code expectedAmount} format,
 * {@code expiresAt} in the past (requires the injected {@code Clock}), or a structurally invalid
 * {@code address}/{@code tokenContractAddress} for the request's chain (requires {@code
 * AddressValidator}, L8). Mapped to {@code 400} by {@link WatchExceptionHandler}; the message is
 * always a caller-facing validation reason, never internal/stack-trace detail (agents.md). */
class InvalidWatchRequestException extends RuntimeException {

    /** FU-T104-2 (2026-12-24): field -> message for each request field refused, in
     * {@code RegisterWatchRequest}'s names and in check order, so a caller can point at its own
     * fields instead of reporting an outage. */
    private final java.util.Map<String, String> violations;

    InvalidWatchRequestException(String field, String message) {
        this(java.util.Map.of(field, message));
    }

    InvalidWatchRequestException(java.util.Map<String, String> violations) {
        super(String.join("; ", violations.values()));
        this.violations = java.util.Collections.unmodifiableMap(new java.util.LinkedHashMap<>(violations));
    }

    java.util.Map<String, String> violations() {
        return violations;
    }
}
