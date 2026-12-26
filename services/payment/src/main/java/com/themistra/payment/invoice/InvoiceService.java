package com.themistra.payment.invoice;

import com.themistra.payment.common.config.InvoiceProperties;
import com.themistra.payment.events.OutboxPublisher;
import com.themistra.payment.invoice.event.InvoiceCreatedPayload;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * {@code create(...)} is this task's (T05/T06) own scope — {@code expire(...)} and the
 * {@code mark paid/under/over} methods {@code design.md} §6 lists for this class's eventual full
 * scope belong to later tasks (8, and whichever task applies R15) and do not exist yet.
 *
 * <p><b>T06:</b> {@link #computeExpiresAt()} is deliberately a plain, non-{@code @Transactional}
 * method — {@code InvoiceController} calls it, then {@link com.themistra.payment.common.CryptoClient}
 * (outside any transaction), then {@link #create}, so {@code expiresAt} is computed exactly once
 * and is identical in both the watch-registration call and the persisted row (Phase 3/4
 * disposition — the TIB's original "compute inside the transaction" design would have required
 * two separate {@link Clock} reads, risking a few-millisecond skew between the two).</p>
 */
@Service
public class InvoiceService {

    private static final Set<String> KNOWN_CHAINS = Set.of("ETHEREUM", "TRON");
    private static final int MAX_AMOUNT_DIGITS = 78;

    private final InvoiceRepository repository;
    private final InvoiceProperties invoiceProperties;
    private final Clock clock;
    private final OutboxPublisher outboxPublisher;

    public InvoiceService(InvoiceRepository repository, InvoiceProperties invoiceProperties, Clock clock,
                           OutboxPublisher outboxPublisher) {
        this.repository = repository;
        this.invoiceProperties = invoiceProperties;
        this.clock = clock;
        this.outboxPublisher = outboxPublisher;
    }

    public Instant computeExpiresAt() {
        return clock.instant().plus(Duration.ofMinutes(invoiceProperties.defaultTtlMinutes()));
    }

    @Transactional
    public Invoice create(UUID invoiceUuid, UUID merchantAccountUuid, String chain, String tokenContractAddress,
                           short tokenDecimals, BigDecimal amount, String payToAddress, String reference,
                           Instant expiresAt, UUID watchId) {
        Objects.requireNonNull(invoiceUuid, "invoiceUuid must not be null");
        Objects.requireNonNull(merchantAccountUuid, "merchantAccountUuid must not be null");
        Objects.requireNonNull(payToAddress, "payToAddress must not be null");
        Objects.requireNonNull(expiresAt, "expiresAt must not be null");
        validateChainAndTokenAddress(chain, tokenContractAddress);
        validateAmount(amount);

        Instant now = clock.instant();
        Invoice invoice = Invoice.create(invoiceUuid, merchantAccountUuid, chain, tokenContractAddress,
                tokenDecimals, amount, payToAddress, reference, expiresAt, watchId, now);
        Invoice saved = repository.save(invoice);

        InvoiceCreatedPayload payload = new InvoiceCreatedPayload(invoiceUuid, merchantAccountUuid, chain,
                tokenContractAddress, tokenDecimals, amount.toPlainString(), payToAddress, reference, expiresAt);
        outboxPublisher.publish("invoice", invoiceUuid.toString(), "invoice.created", payload);

        return saved;
    }

    /** R28 (AC1): all of the caller's own invoices, newest first. */
    @Transactional(readOnly = true)
    public List<Invoice> listForMerchant(UUID merchantAccountUuid) {
        Objects.requireNonNull(merchantAccountUuid, "merchantAccountUuid must not be null");
        return repository.findByMerchantAccountUuidOrderByCreatedAtDesc(merchantAccountUuid);
    }

    /** R28 (AC2): the same {@link InvoiceNotFoundException} for "doesn't exist" and "exists but
     * isn't the caller's" - no enumeration oracle (mirrors {@code auth-service}'s own
     * {@code SessionNotFoundException} convention). */
    @Transactional(readOnly = true)
    public Invoice getForMerchant(UUID merchantAccountUuid, UUID invoiceUuid) {
        Objects.requireNonNull(merchantAccountUuid, "merchantAccountUuid must not be null");
        Objects.requireNonNull(invoiceUuid, "invoiceUuid must not be null");
        return repository.findByInvoiceUuidAndMerchantAccountUuid(invoiceUuid, merchantAccountUuid)
                .orElseThrow(InvoiceNotFoundException::new);
    }

    /** Payment read (frontend Phase 1b, 2026-10-21): {@link #getForMerchant} for other modules, which
     * must never receive the {@link Invoice} entity (L12). Same detail-free 404 for "doesn't exist" and
     * "isn't the caller's" (R28). */
    @Transactional(readOnly = true)
    public InvoiceReceiptView getViewForMerchant(UUID merchantAccountUuid, UUID invoiceUuid) {
        return InvoiceReceiptView.from(getForMerchant(merchantAccountUuid, invoiceUuid));
    }

    /** T11 (Phase 3 Finding 2, and a real ArchUnit violation caught at Phase 6 - see {@link
     * InvoiceWatchView}'s own Javadoc): the `consumer`/`payment` packages' own cross-module lookup
     * API - it must never depend on {@link InvoiceRepository} directly, nor ever receive the real
     * {@link Invoice} entity itself (L12). Returns {@link Optional} rather than throwing, unlike
     * {@link #getForMerchant} - an unrecognized {@code watchId} is a routine, expected outcome for
     * {@code ChainEventConsumer} (e.g. an event for a watch this service never registered, or one
     * already unregistered), not an exceptional one. */
    @Transactional(readOnly = true)
    public Optional<InvoiceWatchView> findByWatchId(UUID watchId) {
        Objects.requireNonNull(watchId, "watchId must not be null");
        return repository.findByWatchId(watchId).map(InvoiceWatchView::from);
    }

    /** T12 (Phase 8 Kimi Finding 1). The cross-module lookup {@code ChainEventConsumer} uses for
     * a replacement-watch registration after a {@code SEEN → WATCHING} reorg reversal - by the
     * invoice's own stable internal {@code id} (from {@code Payment.invoiceId}, via {@link
     * com.themistra.payment.payment.ReorgOutcome}), never by the reorg event's own {@code
     * watchId}, which can be stale by the time a cross-partition-delayed event is processed (see
     * {@code ReorgOutcome}'s own Javadoc). {@code JpaRepository.findById} is inherited, not
     * hand-written, but still only ever returns the {@link InvoiceWatchView} projection (L12),
     * same as {@link #findByWatchId}. */
    @Transactional(readOnly = true)
    public Optional<InvoiceWatchView> findByIdAsWatchView(Long invoiceId) {
        Objects.requireNonNull(invoiceId, "invoiceId must not be null");
        return repository.findById(invoiceId).map(InvoiceWatchView::from);
    }

    /** R5 (AC1/AC2, T08): system-level sweep candidates, not scoped to any one merchant. */
    @Transactional(readOnly = true)
    public List<Invoice> findExpiredCandidatesWithoutInFlightPayment() {
        return repository.findExpiredCandidatesWithoutInFlightPayment(clock.instant());
    }

    /** R5 (T08). <b>Phase 9 correction (Kimi Phase 8 finding 1, High severity):</b> the Phase 6
     * design merged the already-fetched, now-detached {@code invoice} entity via {@code
     * repository.save} - a real, confirmed bug: the detached object's own {@code state} field is
     * always {@code OPEN} (that was the candidate query's own filter), so merging it would
     * silently overwrite any real concurrent state change (e.g. a {@code chain.tx.seen} moving
     * the invoice to a different state) back to {@code EXPIRED}. {@code mirrors notification-
     * service's own RetryScheduler pattern} was the wrong precedent to copy here - that pattern
     * is safe for an entity nothing else concurrently mutates, which does not describe {@code
     * Invoice} during an in-flight payment. Replaced with a single atomic, conditional {@code
     * UPDATE ... WHERE state = 'OPEN'} (no entity load, no merge, no lost-update window at all -
     * also closes Phase 8 findings 3 and 6, the same root cause). Returns whether the row was
     * actually expired (false means it was no longer {@code OPEN} by the time this ran - not an
     * error, the payment simply became in-flight first). */
    @Transactional
    public boolean expireInvoice(Invoice invoice) {
        Objects.requireNonNull(invoice, "invoice must not be null");
        int rowsUpdated = repository.updateStateIfCurrentState(
                invoice.getId(), InvoiceState.OPEN, InvoiceState.EXPIRED, clock.instant());
        return rowsUpdated > 0;
    }

    /** T12 (Phase 3 Kimi Finding 5). Called only by {@code ChainEventConsumer}, after a
     * successful {@code CryptoClient.registerWatch} following a {@code SEEN → WATCHING} reorg
     * reversal (R12) - deliberately not {@code @Transactional} wrapping any outbound call itself
     * (the register call already happened by the time this runs); this method's own atomic
     * update is its entire unit of work. Returns whether the row was actually updated - {@code
     * false} means the invoice was no longer {@code OPEN} by the time this ran (not an error,
     * mirrors {@link #expireInvoice}'s own convention). */
    @Transactional
    public boolean updateWatchIdIfOpen(Long invoiceId, UUID newWatchId, Instant now) {
        Objects.requireNonNull(invoiceId, "invoiceId must not be null");
        Objects.requireNonNull(newWatchId, "newWatchId must not be null");
        Objects.requireNonNull(now, "now must not be null");
        return repository.updateWatchIdIfOpen(invoiceId, newWatchId, now) > 0;
    }

    /** R15/T13 (Phase 4 Finding 1, widened from a single-state guard after Kimi's Phase 3
     * review). Tries {@code OPEN} then {@code EXPIRED}, mirroring {@code PaymentService
     * #tryFinalizeFrom}'s own two-attempt shape - closes a real path through T08's own
     * already-disclosed sweep race (the sweep's atomic {@code UPDATE} re-checks only {@code
     * Invoice.state}, not the payment's own current state, against a candidate list snapshotted
     * moments earlier - a payment that transitions into a blocking state in that narrow window
     * can still be wrongly swept to {@code EXPIRED}; without this widening, a payment that later
     * legitimately finalizes against such an invoice would leave it stuck at {@code EXPIRED}
     * forever, contradicting {@code design.md} O2's own "attest anyway" policy). No new
     * repository method - {@code updateStateIfCurrentState} (T08) is already fully generic.
     *
     * <p>Phase 4 Finding 5: {@code outcome} is rejected outright if {@code null} or not one of
     * the three real payment-outcome states - a silent no-op here would mask a caller bug. */
    @Transactional
    public boolean markOutcomeIfOpenOrExpired(Long invoiceId, InvoiceState outcome, Instant now) {
        Objects.requireNonNull(invoiceId, "invoiceId must not be null");
        Objects.requireNonNull(outcome, "outcome must not be null");
        Objects.requireNonNull(now, "now must not be null");
        if (outcome != InvoiceState.PAID && outcome != InvoiceState.UNDERPAID && outcome != InvoiceState.OVERPAID) {
            throw new IllegalArgumentException("outcome must be PAID, UNDERPAID, or OVERPAID, got: " + outcome);
        }
        if (repository.updateStateIfCurrentState(invoiceId, InvoiceState.OPEN, outcome, now) > 0) {
            return true;
        }
        return repository.updateStateIfCurrentState(invoiceId, InvoiceState.EXPIRED, outcome, now) > 0;
    }

    /** R3 (AC1): {@code chain} must be a recognized value; {@code tokenContractAddress} must be
     * present. No address-format/checksum validation - no precedent exists anywhere in the
     * codebase yet ({@code crypto-service}'s own {@code AddressValidator} is explicitly future-
     * scoped, unbuilt - Phase 1 finding 3). */
    private static void validateChainAndTokenAddress(String chain, String tokenContractAddress) {
        if (chain == null || !KNOWN_CHAINS.contains(chain)) {
            throw new InvalidInvoiceRequestException("Unrecognized chain: " + chain);
        }
        if (tokenContractAddress == null || tokenContractAddress.isBlank()) {
            throw new InvalidInvoiceRequestException("tokenContractAddress must not be blank");
        }
    }

    /** R4 (AC2): null, non-positive, non-integral (fractional base units), or exceeding the
     * {@code NUMERIC(78,0)} column's own 78-digit capacity (Phase 3 finding 4) - all four are
     * ways an amount is "not representable as an exact NUMERIC" per R4's own wording. */
    private static void validateAmount(BigDecimal amount) {
        if (amount == null) {
            throw new InvalidInvoiceRequestException("amount must not be null");
        }
        if (amount.signum() <= 0) {
            throw new InvalidInvoiceRequestException("amount must be positive");
        }
        if (amount.stripTrailingZeros().scale() > 0) {
            throw new InvalidInvoiceRequestException(
                    "amount must be a whole number of base units (no fractional component)");
        }
        // Safe: the scale check above already confirmed no fractional component exists.
        String digits = amount.toBigIntegerExact().abs().toString();
        if (digits.length() > MAX_AMOUNT_DIGITS) {
            throw new InvalidInvoiceRequestException(
                    "amount exceeds the maximum representable precision (" + MAX_AMOUNT_DIGITS + " digits)");
        }
    }

    /** T17 (L12). The cross-module read {@code receipt.ReceiptService} uses to build a {@code
     * ReceiptPayload} and to re-check eligibility immediately before calling {@code /attest} -
     * mirrors {@link #findByIdAsWatchView}'s own identical shape, a different projection. */
    @Transactional(readOnly = true)
    public Optional<InvoiceReceiptView> findReceiptPrimitives(Long invoiceId) {
        Objects.requireNonNull(invoiceId, "invoiceId must not be null");
        return repository.findById(invoiceId).map(InvoiceReceiptView::from);
    }

    /** R20 (T17). A {@code BLOCKED} attest outcome: {@code PAID -> HELD}. A named method (Phase
     * 3, Kimi Finding 9), not a raw call to the generic {@link
     * InvoiceRepository#updateStateIfCurrentState} from {@code ReceiptService} directly - the
     * receipt-blocked business meaning stays visible at the call site. By this task's own
     * resolved scope (a receipt is only ever requested for an already-{@code PAID} invoice,
     * re-checked fresh immediately before the {@code attest()} call), {@code PAID} is the only
     * state this is ever called against. */
    @Transactional
    public boolean markHeldIfPaid(Long invoiceId, Instant now) {
        Objects.requireNonNull(invoiceId, "invoiceId must not be null");
        Objects.requireNonNull(now, "now must not be null");
        return repository.updateStateIfCurrentState(invoiceId, InvoiceState.PAID, InvoiceState.HELD, now) > 0;
    }

    /** 2026-12-26 (owner): the invoice side of a lifted hold, {@code HELD -> PAID} - the only state either kind of
     * hold ever took it from ({@link #markHeldIfPaid}). */
    @Transactional
    public boolean releaseHeldToPaid(Long invoiceId, Instant now) {
        Objects.requireNonNull(invoiceId, "invoiceId must not be null");
        Objects.requireNonNull(now, "now must not be null");
        return repository.updateStateIfCurrentState(invoiceId, InvoiceState.HELD, InvoiceState.PAID, now) > 0;
    }
}
