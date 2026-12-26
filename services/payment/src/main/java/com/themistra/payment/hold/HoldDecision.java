package com.themistra.payment.hold;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.Immutable;

import java.time.Instant;
import java.util.UUID;

/** One COMPLIANCE decision on a held payment (V12, 2026-12-26). Append-only: never updated, never deleted. */
@Entity
@Immutable
@Table(name = "hold_decisions", schema = "payments")
public class HoldDecision {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "payment_id", nullable = false, updatable = false)
    private Long paymentId;

    @Column(name = "decision", nullable = false, updatable = false, length = 16)
    private String decision;

    @Column(name = "result", nullable = false, updatable = false, length = 16)
    private String result;

    @Column(name = "still_held_because", updatable = false, length = 16)
    private String stillHeldBecause;

    @Column(name = "reason", updatable = false)
    private String reason;

    @Column(name = "decided_by", nullable = false, updatable = false)
    private UUID decidedBy;

    @Column(name = "decided_at", nullable = false, updatable = false)
    private Instant decidedAt;

    protected HoldDecision() {
        // JPA only
    }

    static HoldDecision of(Long paymentId, String decision, String result, String stillHeldBecause, String reason,
                           UUID decidedBy, Instant decidedAt) {
        HoldDecision row = new HoldDecision();
        row.paymentId = paymentId;
        row.decision = decision;
        row.result = result;
        row.stillHeldBecause = stillHeldBecause;
        row.reason = reason;
        row.decidedBy = decidedBy;
        row.decidedAt = decidedAt;
        return row;
    }
}
