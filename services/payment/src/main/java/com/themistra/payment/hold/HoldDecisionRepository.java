package com.themistra.payment.hold;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface HoldDecisionRepository extends JpaRepository<HoldDecision, Long> {

    /** Every HELD payment nobody has closed, oldest hold first, with what put it there: the verification record that
     * moved it into HELD (from FINALIZED = a screening BLOCKED; from ATTESTED = a reorg after attestation). A native
     * read across tables, so no other module's entity is imported (L12). */
    @Query(value = OPEN_HOLDS + " ORDER BY held.occurred_at, p.id", nativeQuery = true)
    List<OpenHold> findOpenHolds();

    @Query(value = OPEN_HOLDS + " AND p.payment_uuid = :paymentUuid", nativeQuery = true)
    Optional<OpenHold> findOpenHold(@Param("paymentUuid") UUID paymentUuid);

    String OPEN_HOLDS = """
            SELECT p.id AS paymentId, p.payment_uuid AS paymentUuid, i.id AS invoiceId, i.invoice_uuid AS invoiceUuid,
                   i.merchant_account_uuid AS merchantAccountUuid, p.chain AS chain, p.tx_hash AS txHash,
                   p.from_address AS fromAddress, p.token_contract_address AS tokenContractAddress,
                   p.amount AS amount, i.pay_to_address AS payToAddress, held.from_state AS heldFrom,
                   held.detail ->> 'blockedReason' AS blockedReason, held.occurred_at AS heldAt
            FROM payments.payments p
            JOIN payments.invoices i ON i.id = p.invoice_id
            JOIN LATERAL (SELECT v.from_state, v.detail, v.occurred_at FROM payments.verification_records v
                          WHERE v.payment_id = p.id AND v.to_state = 'HELD'
                          ORDER BY v.occurred_at DESC, v.id DESC LIMIT 1) held ON TRUE
            WHERE p.state = 'HELD'
              AND NOT EXISTS (SELECT 1 FROM payments.hold_decisions d WHERE d.payment_id = p.id AND d.result = 'CLOSED')
            """;

    interface OpenHold {
        Long getPaymentId();
        UUID getPaymentUuid();
        Long getInvoiceId();
        UUID getInvoiceUuid();
        UUID getMerchantAccountUuid();
        String getChain();
        String getTxHash();
        String getFromAddress();
        String getTokenContractAddress();
        BigDecimal getAmount();
        String getPayToAddress();
        String getHeldFrom();
        String getBlockedReason();
        Instant getHeldAt();
    }
}
