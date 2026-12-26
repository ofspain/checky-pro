package com.themistra.payment.hold.dto;

import java.time.Instant;
import java.util.UUID;

/** What a decision did. {@code decision}: CONFIRMED | RESCREENED | REVERIFIED. {@code result}: CLOSED | RELEASED |
 * STILL_HELD. {@code stillHeldBecause} only for STILL_HELD: BLOCKED | NOT_FOUND | FACTS_HELD | NOT_FINAL | FACTS_DIFFER
 * | UNKNOWN_TOKEN. {@code reason}: COMPLIANCE's own words for a CONFIRMED, crypto's for a BLOCKED. */
public record HoldDecisionResponse(UUID paymentUuid, String decision, String result, String stillHeldBecause,
                                   String reason, Instant decidedAt) {
}
