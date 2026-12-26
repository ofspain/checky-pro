package com.themistra.payment.hold;

import com.themistra.payment.common.CryptoClient;
import com.themistra.payment.common.CryptoServiceUnavailableException;
import com.themistra.payment.common.crypto.TransactionLookupResponse;
import com.themistra.payment.hold.dto.HeldPaymentResponse;
import com.themistra.payment.hold.dto.HoldDecisionResponse;
import com.themistra.payment.invoice.InvoiceService;
import com.themistra.payment.payment.PaymentService;
import com.themistra.payment.receipt.ReceiptIssueResult;
import com.themistra.payment.receipt.ReceiptService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

/**
 * Releasing a held payment (2026-12-26, owner). COMPLIANCE decides; nothing here runs on its own (crypto R3: a hold is
 * never resolved automatically).
 * <ul>
 *   <li><b>Screening hold</b> (a {@code BLOCKED} attest; no receipt): CONFIRM closes it for good with a reason and
 *       changes no state; RE-SCREEN attests again while it is still held - a signature releases it with its receipt, a
 *       second {@code BLOCKED} leaves it held. No screening override exists anywhere.</li>
 *   <li><b>Reorg hold</b> (a reorg after attestation; the receipt stands): RE-VERIFY asks crypto's 2-of-3 lookup. Only a
 *       transaction crypto finds, agrees on, calls final, and whose facts are this payment's releases it.</li>
 * </ul>
 * Every decision, including one that leaves the payment held, is recorded with who made it.
 */
@Service
public class HoldService {

    private static final Logger log = LoggerFactory.getLogger(HoldService.class);
    static final String SCREENING = "SCREENING";
    static final String REORG = "REORG";

    private final HoldDecisionRepository decisions;
    private final PaymentService paymentService;
    private final InvoiceService invoiceService;
    private final ReceiptService receiptService;
    private final CryptoClient cryptoClient;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;

    public HoldService(HoldDecisionRepository decisions, PaymentService paymentService, InvoiceService invoiceService,
                       ReceiptService receiptService, CryptoClient cryptoClient,
                       PlatformTransactionManager transactionManager, Clock clock) {
        this.decisions = decisions;
        this.paymentService = paymentService;
        this.invoiceService = invoiceService;
        this.receiptService = receiptService;
        this.cryptoClient = cryptoClient;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<HeldPaymentResponse> openHolds() {
        return decisions.findOpenHolds().stream().map(HoldService::toResponse).toList();
    }

    @Transactional
    public HoldDecisionResponse confirm(UUID paymentUuid, String reason, UUID actor) {
        Objects.requireNonNull(reason, "reason must not be null");
        HoldDecisionRepository.OpenHold hold = open(paymentUuid);
        return record(hold, "CONFIRMED", "CLOSED", null, reason.strip(), actor);
    }

    public HoldDecisionResponse rescreen(UUID paymentUuid, UUID actor) {
        HoldDecisionRepository.OpenHold hold = open(paymentUuid);
        if (!SCREENING.equals(causeOf(hold))) {
            throw new WrongHoldActionException("Only a screening hold can be re-screened");
        }
        ReceiptIssueResult result = receiptService.rescreenHeld(hold.getPaymentId(), triggerKey("rescreen", paymentUuid));
        return switch (result) {
            case ReceiptIssueResult.Signed signed -> transactionTemplate.execute(status ->
                    record(hold, "RESCREENED", "RELEASED", null, null, actor));
            case ReceiptIssueResult.Blocked blocked -> transactionTemplate.execute(status ->
                    record(hold, "RESCREENED", "STILL_HELD", "BLOCKED", blocked.reason(), actor));
            case ReceiptIssueResult.NotEligible notEligible -> throw new HoldNotFoundException();
            case ReceiptIssueResult.Failed failed -> {
                if (failed.reason().startsWith("unavailable") || failed.reason().startsWith("refused")) {
                    throw new CryptoServiceUnavailableException("Re-screen of payment " + paymentUuid
                            + " could not reach a decision: " + failed.reason(), null);
                }
                throw new IllegalStateException("Re-screen of payment " + paymentUuid + " failed: " + failed.reason());
            }
        };
    }

    public HoldDecisionResponse reverify(UUID paymentUuid, UUID actor) {
        HoldDecisionRepository.OpenHold hold = open(paymentUuid);
        if (!REORG.equals(causeOf(hold))) {
            throw new WrongHoldActionException("Only a hold after a reorg can be re-verified");
        }
        // Throws CryptoServiceUnavailableException (503) when crypto or any of its providers cannot answer.
        TransactionLookupResponse found = cryptoClient.lookupTransaction(hold.getChain(), hold.getTxHash());
        String because = whyStillHeld(hold, found);
        if (because != null) {
            return transactionTemplate.execute(status -> record(hold, "REVERIFIED", "STILL_HELD", because, null, actor));
        }
        return transactionTemplate.execute(status -> {
            Instant now = now();
            boolean released = paymentService.releaseHeld(hold.getPaymentId(), false, triggerKey("reverify", paymentUuid),
                    Map.of("decision", "REVERIFIED", "confirmations", found.confirmations()), now)
                    && invoiceService.releaseHeldToPaid(hold.getInvoiceId(), now);
            if (!released) {
                throw new IllegalStateException("Payment " + paymentUuid + " or its invoice was no longer HELD");
            }
            return record(hold, "REVERIFIED", "RELEASED", null, null, actor);
        });
    }

    /** Null when the transaction is the payment's own, agreed, and final; otherwise why the hold stays. */
    static String whyStillHeld(HoldDecisionRepository.OpenHold hold, TransactionLookupResponse found) {
        if (found == null) {
            return "NOT_FOUND";
        }
        if ("UNKNOWN_TOKEN".equals(found.outcome())) {
            return "UNKNOWN_TOKEN";
        }
        if (!"AGREED".equals(found.outcome())) {
            return "FACTS_HELD";
        }
        if (!Boolean.TRUE.equals(found.finalized())) {
            return "NOT_FINAL";
        }
        boolean same = sameAddress(hold.getFromAddress(), found.fromAddress())
                && sameAddress(hold.getPayToAddress(), found.toAddress())
                && sameAddress(hold.getTokenContractAddress(), found.tokenContractAddress())
                && found.amount() != null && new BigDecimal(found.amount()).compareTo(hold.getAmount()) == 0;
        return same ? null : "FACTS_DIFFER";
    }

    private static boolean sameAddress(String ours, String theirs) {
        return ours != null && theirs != null && ours.equalsIgnoreCase(theirs);
    }

    private HoldDecisionRepository.OpenHold open(UUID paymentUuid) {
        Objects.requireNonNull(paymentUuid, "paymentUuid must not be null");
        return decisions.findOpenHold(paymentUuid).orElseThrow(HoldNotFoundException::new);
    }

    private HoldDecisionResponse record(HoldDecisionRepository.OpenHold hold, String decision, String result,
                                        String stillHeldBecause, String reason, UUID actor) {
        Instant now = now();
        decisions.save(HoldDecision.of(hold.getPaymentId(), decision, result, stillHeldBecause, reason, actor, now));
        log.info("Hold decision for payment {}: {} -> {}{} by {}", hold.getPaymentUuid(), decision, result,
                stillHeldBecause == null ? "" : " (" + stillHeldBecause + ")", actor);
        return new HoldDecisionResponse(hold.getPaymentUuid(), decision, result, stillHeldBecause, reason, now);
    }

    /** Postgres keeps microseconds; the answer must be what a later read returns. */
    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MICROS);
    }

    private static String triggerKey(String action, UUID paymentUuid) {
        return "hold:" + action + ":" + paymentUuid + ":" + UUID.randomUUID();
    }

    static String causeOf(HoldDecisionRepository.OpenHold hold) {
        return "ATTESTED".equals(hold.getHeldFrom()) ? REORG : SCREENING;
    }

    private static HeldPaymentResponse toResponse(HoldDecisionRepository.OpenHold hold) {
        String cause = causeOf(hold);
        String reason = SCREENING.equals(cause) && !"(no reason provided)".equals(hold.getBlockedReason())
                ? hold.getBlockedReason() : null;
        return new HeldPaymentResponse(hold.getPaymentUuid(), hold.getInvoiceUuid(), hold.getMerchantAccountUuid(),
                hold.getChain(), hold.getTxHash(), hold.getFromAddress(), hold.getTokenContractAddress(),
                hold.getAmount().toPlainString(), cause, reason, hold.getHeldAt());
    }
}
