package com.themistra.auth.authz;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

/** A user's request for the MERCHANT role (2026-12-24, owner). One per account (V10). */
@Entity
@Table(name = "merchant_requests")
public class MerchantRequest {

    public static final String PENDING = "PENDING";
    public static final String APPROVED = "APPROVED";
    public static final String DECLINED = "DECLINED";

    @Id
    @Column(name = "account_uuid", nullable = false, updatable = false)
    private UUID accountUuid;

    @Column(name = "status", nullable = false, length = 16)
    private String status;

    @Column(name = "requested_at", nullable = false)
    private Instant requestedAt;

    @Column(name = "decided_at")
    private Instant decidedAt;

    @Column(name = "decided_by")
    private UUID decidedBy;

    protected MerchantRequest() {
        // JPA only
    }

    static MerchantRequest open(UUID accountUuid, Instant now) {
        MerchantRequest request = new MerchantRequest();
        request.accountUuid = accountUuid;
        request.reopen(now);
        return request;
    }

    void reopen(Instant now) {
        status = PENDING;
        requestedAt = now;
        decidedAt = null;
        decidedBy = null;
    }

    void decide(String decision, UUID actorUuid, Instant now) {
        status = decision;
        decidedAt = now;
        decidedBy = actorUuid;
    }

    boolean isPending() {
        return PENDING.equals(status);
    }

    public UUID getAccountUuid() { return accountUuid; }
    public String getStatus() { return status; }
    public Instant getRequestedAt() { return requestedAt; }
    public Instant getDecidedAt() { return decidedAt; }
}
