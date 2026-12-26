package com.themistra.payment.hold.dto;

import java.time.Instant;
import java.util.UUID;

/** A payment in the hold queue. {@code cause} is SCREENING or REORG; {@code reason} is crypto's BLOCKED reason for a
 * screening hold (null when crypto gave none, and for a reorg). {@code amount} is token base units, a decimal string. */
public record HeldPaymentResponse(UUID paymentUuid, UUID invoiceUuid, UUID merchantAccountUuid, String chain,
                                  String txHash, String fromAddress, String tokenContractAddress, String amount,
                                  String cause, String reason, Instant heldAt) {
}
