package com.themistra.payment.payment;

import com.themistra.payment.consumer.dto.ChainTxConfirmed;
import com.themistra.payment.consumer.dto.ChainTxFinalized;
import com.themistra.payment.consumer.dto.ChainTxReorged;
import com.themistra.payment.consumer.dto.ChainTxSeen;
import com.themistra.payment.events.OutboxPublisher;
import com.themistra.payment.invoice.InvoiceState;
import com.themistra.payment.invoice.InvoiceWatchView;
import com.themistra.payment.payment.event.PaymentFinalizedPayload;
import com.themistra.payment.payment.event.PaymentSeenPayload;
import com.themistra.payment.verification.VerificationRecordService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Plain JUnit + Mockito, no Spring context, no Docker. Uses a real {@link PaymentStateMachine}
 * (stateless, no dependencies — mirrors {@code VerificationRecordServiceTest}'s own real-{@code
 * Clock} precedent: a genuine instance gives real confidence the two layers actually agree,
 * rather than a mock that would just answer {@code true} for everything).
 */
@ExtendWith(MockitoExtension.class)
class PaymentServiceTest {

    private static final Instant NOW = Instant.parse("2026-07-13T00:00:00Z");
    private static final Long INVOICE_ID = 7L;
    private static final UUID INVOICE_UUID = UUID.randomUUID();
    private static final UUID WATCH_ID = UUID.randomUUID();
    private static final String PAY_TO_ADDRESS = "0xdef";
    private static final String CHAIN = "ETHEREUM";
    private static final String TX_HASH = "0xabc";
    private static final String TOKEN_CONTRACT_ADDRESS = "0x111";
    private static final String TRIGGER_EVENT_KEY = CHAIN + ":" + TX_HASH + ":chain.tx.seen";
    private static final BigDecimal INVOICE_AMOUNT = BigDecimal.valueOf(1000);
    private static final Instant INVOICE_EXPIRES_AT = NOW.plusSeconds(3600);

    @Mock
    private PaymentRepository repository;

    @Mock
    private VerificationRecordService verificationRecordService;

    @Mock
    private OutboxPublisher outboxPublisher;

    private PaymentService service;

    @BeforeEach
    void setUp() {
        service = new PaymentService(repository, new PaymentStateMachine(), verificationRecordService,
                outboxPublisher, Clock.fixed(NOW, ZoneOffset.UTC));
    }

    private static InvoiceWatchView openInvoice() {
        return new InvoiceWatchView(INVOICE_ID, INVOICE_UUID, InvoiceState.OPEN, PAY_TO_ADDRESS, WATCH_ID,
                CHAIN, TOKEN_CONTRACT_ADDRESS, INVOICE_AMOUNT, INVOICE_EXPIRES_AT);
    }

    private static ChainTxSeen seenEvent() {
        return new ChainTxSeen(TRIGGER_EVENT_KEY, WATCH_ID, INVOICE_UUID, CHAIN, TX_HASH, TOKEN_CONTRACT_ADDRESS,
                1, NOW);
    }

    // --- AC1 (R7, named), AC3 (R8, named) ---

    @Test
    void shouldTransitionToSeenOnChainTxSeen() {
        when(repository.existsByInvoiceIdAndStateIn(eq(INVOICE_ID), any())).thenReturn(false);
        when(repository.save(any(Payment.class))).thenAnswer(invocation -> invocation.getArgument(0));

        boolean applied = service.applySeen(openInvoice(), seenEvent());

        assertThat(applied).isTrue();
        ArgumentCaptor<Payment> captor = ArgumentCaptor.forClass(Payment.class);
        verify(repository).save(captor.capture());
        Payment saved = captor.getValue();
        assertThat(saved.getInvoiceId()).isEqualTo(INVOICE_ID);
        assertThat(saved.getChain()).isEqualTo(CHAIN);
        assertThat(saved.getTxHash()).isEqualTo(TX_HASH);
        assertThat(saved.getToAddress()).isEqualTo(PAY_TO_ADDRESS);
        assertThat(saved.getState()).isEqualTo(PaymentState.SEEN);
        assertThat(saved.getAmount()).isEqualByComparingTo(BigDecimal.ZERO);
        // Phase 11 Gap 3 (Kimi): all 3 timestamps come from the injected Clock, never Instant.now().
        assertThat(saved.getSeenAt()).isEqualTo(NOW);
        assertThat(saved.getCreatedAt()).isEqualTo(NOW);
        assertThat(saved.getUpdatedAt()).isEqualTo(NOW);
    }

    @Test
    void shouldEmitPaymentSeenOnFirstSeen() {
        when(repository.existsByInvoiceIdAndStateIn(eq(INVOICE_ID), any())).thenReturn(false);
        when(repository.save(any(Payment.class))).thenAnswer(invocation -> invocation.getArgument(0));

        service.applySeen(openInvoice(), seenEvent());

        ArgumentCaptor<String> keyCaptor = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Object> payloadCaptor = ArgumentCaptor.forClass(Object.class);
        verify(outboxPublisher).publish(eq("payment-seen"), keyCaptor.capture(), eq("payment.seen"), payloadCaptor.capture());
        PaymentSeenPayload payload = (PaymentSeenPayload) payloadCaptor.getValue();
        // T24 Phase 11 (Kimi Gap 3): the Kafka key payment-seen.v1.schema.json documents.
        assertThat(keyCaptor.getValue()).isEqualTo(payload.paymentUuid().toString());
        assertThat(payload.invoiceUuid()).isEqualTo(INVOICE_UUID);
        assertThat(payload.chain()).isEqualTo(CHAIN);
        assertThat(payload.txHash()).isEqualTo(TX_HASH);
        assertThat(payload.confirmations()).isEqualTo(1);
    }

    @Test
    void shouldRecordVerificationWithNullFromStateOnFirstSeen() {
        when(repository.existsByInvoiceIdAndStateIn(eq(INVOICE_ID), any())).thenReturn(false);
        when(repository.save(any(Payment.class))).thenAnswer(invocation -> invocation.getArgument(0));

        service.applySeen(openInvoice(), seenEvent());

        // The mocked repository.save(...) just echoes the unsaved Payment back, so getId() is
        // legitimately null here (no real Hibernate flush to populate the @GeneratedValue) -
        // any() (untyped), not any(Long.class), since the latter never matches null.
        verify(verificationRecordService).record(any(), isNull(), eq(PaymentState.SEEN),
                eq(TRIGGER_EVENT_KEY), eq(1), isNull());
    }

    // --- Phase 3 Finding 1 / Phase 8 Kimi Finding 1 ---

    @Test
    void shouldNotCreatePaymentWhenInvoiceIsNoLongerOpen() {
        InvoiceWatchView nonOpenInvoice = new InvoiceWatchView(INVOICE_ID, INVOICE_UUID, InvoiceState.EXPIRED,
                PAY_TO_ADDRESS, WATCH_ID, CHAIN, TOKEN_CONTRACT_ADDRESS, INVOICE_AMOUNT, INVOICE_EXPIRES_AT);

        boolean applied = service.applySeen(nonOpenInvoice, seenEvent());

        assertThat(applied).isFalse();
        verify(repository, never()).save(any());
        verify(verificationRecordService, never()).record(any(), any(), any(), any(), any(), any());
        verify(outboxPublisher, never()).publish(any(), any(), any(), any());
    }

    @Test
    void shouldNotCreateASecondPaymentWhenANonTerminalPaymentAlreadyExistsForTheInvoice() {
        when(repository.existsByInvoiceIdAndStateIn(eq(INVOICE_ID), any())).thenReturn(true);

        boolean applied = service.applySeen(openInvoice(), seenEvent());

        assertThat(applied).isFalse();
        verify(repository, never()).save(any());
        verify(verificationRecordService, never()).record(any(), any(), any(), any(), any(), any());
        verify(outboxPublisher, never()).publish(any(), any(), any(), any());
    }

    /** T12 (Phase 3 Kimi Finding 1): the guard is now split across two calls - the OR'd
     * {@code existsByInvoiceIdAndStateIn} no longer includes {@code WATCHING} (a reorged-back
     * {@code WATCHING} row must not block a replacement transaction); {@code
     * existsByInvoiceIdAndStateInAndReorgedAtIsNull} covers only a fresh (never-reorged) {@code
     * WATCHING} row. */
    @Test
    void existsByInvoiceIdAndStateInShouldCheckOnlyTheActiveNonTerminalSet() {
        when(repository.existsByInvoiceIdAndStateIn(eq(INVOICE_ID), any())).thenReturn(false);
        when(repository.existsByInvoiceIdAndStateInAndReorgedAtIsNull(eq(INVOICE_ID), any())).thenReturn(false);
        when(repository.save(any(Payment.class))).thenAnswer(invocation -> invocation.getArgument(0));

        service.applySeen(openInvoice(), seenEvent());

        ArgumentCaptor<List<PaymentState>> activeStatesCaptor = ArgumentCaptor.forClass(List.class);
        verify(repository).existsByInvoiceIdAndStateIn(eq(INVOICE_ID), activeStatesCaptor.capture());
        assertThat(activeStatesCaptor.getValue()).containsExactlyInAnyOrder(
                PaymentState.CREATED, PaymentState.SEEN, PaymentState.CONFIRMING);

        ArgumentCaptor<List<PaymentState>> watchingOnlyCaptor = ArgumentCaptor.forClass(List.class);
        verify(repository).existsByInvoiceIdAndStateInAndReorgedAtIsNull(eq(INVOICE_ID), watchingOnlyCaptor.capture());
        assertThat(watchingOnlyCaptor.getValue()).containsExactly(PaymentState.WATCHING);
    }

    /** Phase 11 Gap 1 (Kimi): the test above only proves which states are checked, never that
     * {@code applySeen} actually SUCCEEDS once the reorged-{@code WATCHING} row no longer
     * blocks it - a regression reverting to T11's own old, broader guard (treating any {@code
     * WATCHING} row as blocking, reorged or not) would not have failed either existing test. */
    @Test
    void shouldAllowANewSeenWhenTheOnlyNonTerminalPaymentIsAReorgedWatchingRow() {
        when(repository.existsByInvoiceIdAndStateIn(eq(INVOICE_ID), any())).thenReturn(false);
        when(repository.existsByInvoiceIdAndStateInAndReorgedAtIsNull(eq(INVOICE_ID), any())).thenReturn(false);
        when(repository.save(any(Payment.class))).thenAnswer(invocation -> invocation.getArgument(0));

        boolean applied = service.applySeen(openInvoice(), seenEvent());

        assertThat(applied).isTrue();
        verify(repository).save(any(Payment.class));
    }

    // --- AC9 (Phase 3/4 Finding 5): no row is ever persisted in CREATED/WATCHING ---

    @Test
    void createSeenShouldAlwaysSetStateToSeenNeverCreatedOrWatching() {
        Payment payment = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);

        assertThat(payment.getState()).isEqualTo(PaymentState.SEEN);
    }

    // --- R9: transition / refresh / stale three-way split (Phase 3/4 Finding 3) ---

    @Test
    void shouldTransitionToConfirmingOnChainTxConfirmed() {
        Payment existing = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.of(existing));
        when(repository.markConfirmingIfSeen(any(), eq(PaymentState.SEEN), eq(PaymentState.CONFIRMING), eq(3), eq(NOW)))
                .thenReturn(1);
        ChainTxConfirmed event = new ChainTxConfirmed(TRIGGER_EVENT_KEY, WATCH_ID, INVOICE_UUID, CHAIN, TX_HASH,
                TOKEN_CONTRACT_ADDRESS, 3, NOW);

        service.applyConfirmed(event);

        verify(verificationRecordService).record(any(), eq(PaymentState.SEEN), eq(PaymentState.CONFIRMING),
                eq(TRIGGER_EVENT_KEY), eq(3), isNull());
    }

    @Test
    void shouldRefreshConfirmationsWithoutAVerificationRecordWhenAlreadyConfirmingWithAGreaterCount() {
        Payment existing = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.of(existing));
        when(repository.markConfirmingIfSeen(any(), any(), any(), any(Integer.class), any())).thenReturn(0);
        when(repository.refreshConfirmationsIfGreaterAndCurrentlyConfirming(any(), eq(PaymentState.CONFIRMING), eq(5), eq(NOW)))
                .thenReturn(1);
        ChainTxConfirmed event = new ChainTxConfirmed(TRIGGER_EVENT_KEY, WATCH_ID, INVOICE_UUID, CHAIN, TX_HASH,
                TOKEN_CONTRACT_ADDRESS, 5, NOW);

        service.applyConfirmed(event);

        verify(verificationRecordService, never()).record(any(), any(), any(), any(), any(), any());
        verify(verificationRecordService, never()).recordIgnored(any(), any(), any(), any());
    }

    @Test
    void shouldRecordIgnoredWhenConfirmedCountIsNotGreaterOrPaymentIsInAnyOtherState() {
        Payment existing = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.of(existing));
        when(repository.markConfirmingIfSeen(any(), any(), any(), any(Integer.class), any())).thenReturn(0);
        when(repository.refreshConfirmationsIfGreaterAndCurrentlyConfirming(any(), any(), any(Integer.class), any()))
                .thenReturn(0);
        when(repository.findCurrentState(any())).thenReturn(Optional.of(PaymentState.FINALIZED));
        ChainTxConfirmed event = new ChainTxConfirmed(TRIGGER_EVENT_KEY, WATCH_ID, INVOICE_UUID, CHAIN, TX_HASH,
                TOKEN_CONTRACT_ADDRESS, 2, NOW);

        service.applyConfirmed(event);

        verify(verificationRecordService, never()).record(any(), any(), any(), any(), any(), any());
        verify(verificationRecordService).recordIgnored(any(), eq(PaymentState.FINALIZED), eq(TRIGGER_EVENT_KEY), any());
    }

    /** FU-T105-1: crypto publishes chain.tx.seen and chain.tx.confirmed together, on two topics
     * consumed on separate threads, so confirmed can arrive before seen has created the payment
     * (measured: 25 ms early). It was dropped, and CONFIRMING was never entered. It is now thrown,
     * so the listener's transaction rolls back its dedupe row and Kafka redelivers it. */
    @Test
    void shouldThrowForRedeliveryWhenChainTxConfirmedArrivesBeforeItsPaymentExists() {
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.empty());
        ChainTxConfirmed event = new ChainTxConfirmed(TRIGGER_EVENT_KEY, WATCH_ID, INVOICE_UUID, CHAIN, TX_HASH,
                TOKEN_CONTRACT_ADDRESS, 3, NOW);

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.applyConfirmed(event))
                .isInstanceOf(PaymentNotYetKnownException.class)
                .hasMessageContaining(TX_HASH);

        verify(verificationRecordService, never()).record(any(), any(), any(), any(), any(), any());
        verify(verificationRecordService, never()).recordIgnored(any(), any(), any(), any());
    }

    // --- Phase 4 Finding 2 (T13): the stable-invoiceId lookup ---

    @Test
    void findInvoiceIdByChainAndTxHashShouldReturnTheInvoiceIdOfAKnownPayment() {
        Payment existing = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.of(existing));

        Optional<Long> invoiceId = service.findInvoiceIdByChainAndTxHash(CHAIN, TX_HASH);

        assertThat(invoiceId).contains(INVOICE_ID);
    }

    @Test
    void findInvoiceIdByChainAndTxHashShouldReturnEmptyForAnUnknownPayment() {
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.empty());

        Optional<Long> invoiceId = service.findInvoiceIdByChainAndTxHash(CHAIN, TX_HASH);

        assertThat(invoiceId).isEmpty();
    }

    // --- R10: finalize from either SEEN or CONFIRMING ---

    private static ChainTxFinalized finalizedEvent() {
        return new ChainTxFinalized(TRIGGER_EVENT_KEY, WATCH_ID, INVOICE_UUID, CHAIN, TX_HASH, "0xfrom", "0xto",
                TOKEN_CONTRACT_ADDRESS, new BigDecimal("1000"), 12, false, NOW);
    }

    @Test
    void shouldTransitionToFinalizedFromConfirming() {
        Payment existing = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.of(existing));
        when(repository.markFinalizedIfCurrentState(any(), eq(PaymentState.CONFIRMING), eq(PaymentState.FINALIZED),
                any(), any(), any(), any(Integer.class), any(Boolean.class), isNull(), eq(NOW))).thenReturn(1);

        Optional<FinalizationOutcome> outcome = service.applyFinalized(openInvoice(), finalizedEvent());

        assertThat(outcome).isPresent();
        assertThat(outcome.get().amountDiscrepancy()).isNull();
        verify(verificationRecordService).record(any(), eq(PaymentState.CONFIRMING), eq(PaymentState.FINALIZED),
                eq(TRIGGER_EVENT_KEY), eq(12), isNull());
        verify(repository, never()).markFinalizedIfCurrentState(any(), eq(PaymentState.SEEN), any(), any(), any(),
                any(), any(Integer.class), any(Boolean.class), any(), any());
    }

    @Test
    void shouldTransitionToFinalizedFromSeenWhenNeverConfirmed() {
        Payment existing = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.of(existing));
        when(repository.markFinalizedIfCurrentState(any(), eq(PaymentState.CONFIRMING), any(), any(), any(), any(),
                any(Integer.class), any(Boolean.class), any(), any())).thenReturn(0);
        when(repository.markFinalizedIfCurrentState(any(), eq(PaymentState.SEEN), eq(PaymentState.FINALIZED), any(),
                any(), any(), any(Integer.class), any(Boolean.class), isNull(), eq(NOW))).thenReturn(1);

        service.applyFinalized(openInvoice(), finalizedEvent());

        verify(verificationRecordService).record(any(), eq(PaymentState.SEEN), eq(PaymentState.FINALIZED),
                eq(TRIGGER_EVENT_KEY), eq(12), isNull());
        // Phase 11 Gap 7 (Kimi): the SEEN-only finalize path must also publish, not just record.
        verify(outboxPublisher).publish(eq("payment-finalized"), any(String.class), eq("payment.finalized"), any());
    }

    /** 2026-12-26, found live: crypto emits seen, confirmed and finalized together for a transfer already final when it
     * first sees it, and the two consumers run at once. The CONFIRMING attempt misses (still SEEN), then confirmed
     * commits SEEN -> CONFIRMING, then the SEEN attempt misses too. The event was recorded as stale and the payment
     * stayed CONFIRMING for good, with no receipt. A miss while the payment is still finalizable is tried again. */
    @Test
    void aConfirmedCommittedBetweenTheTwoAttemptsDoesNotLoseTheFinalizedEvent() {
        Payment existing = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.of(existing));
        when(repository.markFinalizedIfCurrentState(any(), eq(PaymentState.CONFIRMING), eq(PaymentState.FINALIZED),
                any(), any(), any(), any(Integer.class), any(Boolean.class), any(), eq(NOW))).thenReturn(0, 1);
        when(repository.markFinalizedIfCurrentState(any(), eq(PaymentState.SEEN), eq(PaymentState.FINALIZED),
                any(), any(), any(), any(Integer.class), any(Boolean.class), any(), eq(NOW))).thenReturn(0);
        when(repository.findCurrentState(any())).thenReturn(Optional.of(PaymentState.CONFIRMING));

        Optional<FinalizationOutcome> outcome = service.applyFinalized(openInvoice(), finalizedEvent());

        assertThat(outcome).as("the event finalizes the payment").isPresent();
        verify(verificationRecordService).record(any(), eq(PaymentState.CONFIRMING), eq(PaymentState.FINALIZED),
                eq(TRIGGER_EVENT_KEY), eq(12), isNull());
        verify(verificationRecordService, never()).recordIgnored(any(), any(), any(), any());
        verify(outboxPublisher).publish(eq("payment-finalized"), any(String.class), eq("payment.finalized"), any());
    }

    /** The retry is bounded: a payment that stays finalizable while every attempt misses is not looped on forever. */
    @Test
    void aFinalizedEventThatKeepsMissingStopsAfterThreeRounds() {
        Payment existing = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.of(existing));
        when(repository.markFinalizedIfCurrentState(any(), any(), any(), any(), any(), any(), any(Integer.class),
                any(Boolean.class), any(), any())).thenReturn(0);
        when(repository.findCurrentState(any())).thenReturn(Optional.of(PaymentState.SEEN));

        assertThat(service.applyFinalized(openInvoice(), finalizedEvent())).isEmpty();
        verify(repository, times(3)).markFinalizedIfCurrentState(any(), eq(PaymentState.CONFIRMING), any(), any(),
                any(), any(), any(Integer.class), any(Boolean.class), any(), any());
    }

    /** Phase 11 Gap 6 (Kimi): {@code shouldPersistRealObservedAmountAndAddressesOnFinalize} only
     * ever exercised {@code addressPoisoningFlag = false} - a hardcoded-false regression would
     * not have been caught. */
    @Test
    void shouldPersistAddressPoisoningFlagWhenTrue() {
        Payment existing = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.of(existing));
        when(repository.markFinalizedIfCurrentState(any(), eq(PaymentState.CONFIRMING), eq(PaymentState.FINALIZED),
                any(), any(), any(), any(Integer.class), eq(true), isNull(), eq(NOW))).thenReturn(1);
        ChainTxFinalized poisonedEvent = new ChainTxFinalized(TRIGGER_EVENT_KEY, WATCH_ID, INVOICE_UUID, CHAIN, TX_HASH,
                "0xfrom", "0xto", TOKEN_CONTRACT_ADDRESS, new BigDecimal("1000"), 12, true, NOW);

        service.applyFinalized(openInvoice(), poisonedEvent);

        verify(repository).markFinalizedIfCurrentState(any(), eq(PaymentState.CONFIRMING), eq(PaymentState.FINALIZED),
                any(), any(), any(), any(Integer.class), eq(true), isNull(), eq(NOW));
        ArgumentCaptor<String> keyCaptor = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Object> payloadCaptor = ArgumentCaptor.forClass(Object.class);
        verify(outboxPublisher).publish(eq("payment-finalized"), keyCaptor.capture(), eq("payment.finalized"), payloadCaptor.capture());
        PaymentFinalizedPayload payload = (PaymentFinalizedPayload) payloadCaptor.getValue();
        assertThat(payload.addressPoisoningFlag()).isTrue();
        // T24 Phase 11 (Kimi Gap 3): the Kafka key payment-finalized.v1.schema.json documents.
        assertThat(keyCaptor.getValue()).isEqualTo(payload.paymentUuid().toString());
    }

    @Test
    void shouldPersistRealObservedAmountAndAddressesOnFinalize() {
        Payment existing = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.of(existing));
        when(repository.markFinalizedIfCurrentState(any(), eq(PaymentState.CONFIRMING), eq(PaymentState.FINALIZED),
                eq(new BigDecimal("1000")), eq("0xfrom"), eq("0xto"), eq(12), eq(false), isNull(), eq(NOW))).thenReturn(1);

        service.applyFinalized(openInvoice(), finalizedEvent());

        ArgumentCaptor<Object> payloadCaptor = ArgumentCaptor.forClass(Object.class);
        verify(outboxPublisher).publish(eq("payment-finalized"), any(String.class), eq("payment.finalized"),
                payloadCaptor.capture());
        PaymentFinalizedPayload payload = (PaymentFinalizedPayload) payloadCaptor.getValue();
        assertThat(payload.amount()).isEqualTo("1000");
        assertThat(payload.fromAddress()).isEqualTo("0xfrom");
        assertThat(payload.toAddress()).isEqualTo("0xto");
        assertThat(payload.addressPoisoningFlag()).isFalse();
    }

    // --- R16 (T13, named): already persisted since T11, surfaced end-to-end via the new signature ---

    @Test
    void shouldSurfaceAddressPoisoningFlagFromObservation() {
        Payment existing = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.of(existing));
        when(repository.markFinalizedIfCurrentState(any(), eq(PaymentState.CONFIRMING), eq(PaymentState.FINALIZED),
                any(), any(), any(), any(Integer.class), eq(true), isNull(), eq(NOW))).thenReturn(1);
        ChainTxFinalized poisonedEvent = new ChainTxFinalized(TRIGGER_EVENT_KEY, WATCH_ID, INVOICE_UUID, CHAIN, TX_HASH,
                "0xfrom", "0xto", TOKEN_CONTRACT_ADDRESS, new BigDecimal("1000"), 12, true, NOW);

        service.applyFinalized(openInvoice(), poisonedEvent);

        // Persisted on the Payment row...
        verify(repository).markFinalizedIfCurrentState(any(), eq(PaymentState.CONFIRMING), eq(PaymentState.FINALIZED),
                any(), any(), any(), any(Integer.class), eq(true), isNull(), eq(NOW));
        // ...and surfaced via the outbox event, both halves of R16.
        ArgumentCaptor<Object> payloadCaptor = ArgumentCaptor.forClass(Object.class);
        verify(outboxPublisher).publish(eq("payment-finalized"), any(String.class), eq("payment.finalized"), payloadCaptor.capture());
        assertThat(((PaymentFinalizedPayload) payloadCaptor.getValue()).addressPoisoningFlag()).isTrue();
    }

    // --- R15 (T13, named): under/exact/over discrepancy classification ---

    @Test
    void shouldFlagUnderpaymentAndOverpaymentAgainstInvoiceAmount() {
        Payment existing = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.of(existing));
        when(repository.markFinalizedIfCurrentState(any(), eq(PaymentState.CONFIRMING), eq(PaymentState.FINALIZED),
                any(), any(), any(), any(Integer.class), any(Boolean.class), any(), eq(NOW))).thenReturn(1);

        ChainTxFinalized underpaidEvent = new ChainTxFinalized(TRIGGER_EVENT_KEY, WATCH_ID, INVOICE_UUID, CHAIN, TX_HASH,
                "0xfrom", "0xto", TOKEN_CONTRACT_ADDRESS, new BigDecimal("900"), 12, false, NOW);
        Optional<FinalizationOutcome> underpaid = service.applyFinalized(openInvoice(), underpaidEvent);
        assertThat(underpaid).isPresent();
        assertThat(underpaid.get().amountDiscrepancy()).isEqualTo("UNDERPAID");
        verify(repository).markFinalizedIfCurrentState(any(), eq(PaymentState.CONFIRMING), eq(PaymentState.FINALIZED),
                eq(new BigDecimal("900")), any(), any(), any(Integer.class), any(Boolean.class), eq("UNDERPAID"), eq(NOW));

        ChainTxFinalized overpaidEvent = new ChainTxFinalized(TRIGGER_EVENT_KEY, WATCH_ID, INVOICE_UUID, CHAIN, TX_HASH,
                "0xfrom", "0xto", TOKEN_CONTRACT_ADDRESS, new BigDecimal("1100"), 12, false, NOW);
        Optional<FinalizationOutcome> overpaid = service.applyFinalized(openInvoice(), overpaidEvent);
        assertThat(overpaid).isPresent();
        assertThat(overpaid.get().amountDiscrepancy()).isEqualTo("OVERPAID");
        verify(repository).markFinalizedIfCurrentState(any(), eq(PaymentState.CONFIRMING), eq(PaymentState.FINALIZED),
                eq(new BigDecimal("1100")), any(), any(), any(Integer.class), any(Boolean.class), eq("OVERPAID"), eq(NOW));

        Optional<FinalizationOutcome> exact = service.applyFinalized(openInvoice(), finalizedEvent());
        assertThat(exact).isPresent();
        assertThat(exact.get().amountDiscrepancy()).isNull();
    }

    @Test
    void shouldCarryTheInvoiceIdOnFinalizationOutcome() {
        Payment existing = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.of(existing));
        when(repository.markFinalizedIfCurrentState(any(), eq(PaymentState.CONFIRMING), eq(PaymentState.FINALIZED),
                any(), any(), any(), any(Integer.class), any(Boolean.class), isNull(), eq(NOW))).thenReturn(1);

        Optional<FinalizationOutcome> outcome = service.applyFinalized(openInvoice(), finalizedEvent());

        assertThat(outcome).isPresent();
        assertThat(outcome.get().invoiceId()).isEqualTo(INVOICE_ID);
    }

    // --- Phase 9 Finding 3: tokenContractAddress mismatch guard ---

    @Test
    void shouldIgnoreFinalizedEventWhenTokenContractAddressMismatchesTheStoredPayment() {
        Payment existing = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.of(existing));
        ChainTxFinalized mismatched = new ChainTxFinalized(TRIGGER_EVENT_KEY, WATCH_ID, INVOICE_UUID, CHAIN, TX_HASH,
                "0xfrom", "0xto", "0xDIFFERENT", new BigDecimal("1000"), 12, false, NOW);

        Optional<FinalizationOutcome> outcome = service.applyFinalized(openInvoice(), mismatched);

        assertThat(outcome).isEmpty();
        verify(repository, never()).markFinalizedIfCurrentState(any(), any(), any(), any(), any(), any(),
                any(Integer.class), any(Boolean.class), any(), any());
        verify(verificationRecordService, never()).record(any(), any(), any(), any(), any(), any());
        verify(verificationRecordService, never()).recordIgnored(any(), any(), any(), any());
        verify(outboxPublisher, never()).publish(any(), any(), any(), any());
    }

    @Test
    void shouldRecordIgnoredWhenFinalizedEventIsStale() {
        Payment existing = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.of(existing));
        when(repository.markFinalizedIfCurrentState(any(), any(), any(), any(), any(), any(), any(Integer.class),
                any(Boolean.class), any(), any())).thenReturn(0);
        when(repository.findCurrentState(any())).thenReturn(Optional.of(PaymentState.ATTESTED));

        Optional<FinalizationOutcome> outcome = service.applyFinalized(openInvoice(), finalizedEvent());

        assertThat(outcome).isEmpty();
        verify(verificationRecordService, never()).record(any(), any(), any(), any(), any(), any());
        verify(verificationRecordService).recordIgnored(any(), eq(PaymentState.ATTESTED), eq(TRIGGER_EVENT_KEY), any());
        verify(outboxPublisher, never()).publish(any(), any(), any(), any());
    }

    @Test
    void shouldThrowForRedeliveryWhenChainTxFinalizedArrivesBeforeItsPaymentExists() {
        // Measured 2026-12-24: a transfer already final when crypto first sees it gets seen and
        // finalized in one evaluation, and finalized can be handled first. Not dropped (FU-T105-1).
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.empty());

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.applyFinalized(openInvoice(), finalizedEvent()))
                .isInstanceOf(PaymentNotYetKnownException.class)
                .hasMessageContaining(TX_HASH);

        verify(verificationRecordService, never()).record(any(), any(), any(), any(), any(), any());
        verify(verificationRecordService, never()).recordIgnored(any(), any(), any(), any());
    }

    // --- R11/R12 (T12), named tests ---

    private static ChainTxReorged reorgedEvent() {
        return new ChainTxReorged(TRIGGER_EVENT_KEY, WATCH_ID, INVOICE_UUID, CHAIN, TX_HASH,
                TOKEN_CONTRACT_ADDRESS, NOW);
    }

    @Test
    void shouldWalkBackwardConfirmingToSeenOnReorg() {
        Payment existing = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.of(existing));
        when(repository.markSeenIfConfirming(any(), eq(PaymentState.CONFIRMING), eq(PaymentState.SEEN), eq(NOW)))
                .thenReturn(1);

        Optional<ReorgOutcome> outcome = service.applyReorged(reorgedEvent());

        assertThat(outcome).isPresent();
        assertThat(outcome.get().invoiceId()).isEqualTo(INVOICE_ID);
        assertThat(outcome.get().newState()).isEqualTo(PaymentState.SEEN);
        verify(verificationRecordService).record(any(), eq(PaymentState.CONFIRMING), eq(PaymentState.SEEN),
                eq(TRIGGER_EVENT_KEY), isNull(), isNull());
        // R11: no watch action accompanies this reversal - the WATCHING branch must never even
        // be attempted once the CONFIRMING branch already succeeded.
        verify(repository, never()).markWatchingIfSeen(any(), any(), any(), any());
    }

    @Test
    void shouldWalkBackwardSeenToWatchingOnReorgBeforeConfirm() {
        Payment existing = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.of(existing));
        when(repository.markSeenIfConfirming(any(), any(), any(), any())).thenReturn(0);
        when(repository.markWatchingIfSeen(any(), eq(PaymentState.SEEN), eq(PaymentState.WATCHING), eq(NOW)))
                .thenReturn(1);

        Optional<ReorgOutcome> outcome = service.applyReorged(reorgedEvent());

        assertThat(outcome).isPresent();
        assertThat(outcome.get().invoiceId()).isEqualTo(INVOICE_ID);
        assertThat(outcome.get().newState()).isEqualTo(PaymentState.WATCHING);
        verify(verificationRecordService).record(any(), eq(PaymentState.SEEN), eq(PaymentState.WATCHING),
                eq(TRIGGER_EVENT_KEY), isNull(), isNull());
    }

    @Test
    void shouldLogAndDropChainTxReorgedForAnUnknownPayment() {
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.empty());

        Optional<ReorgOutcome> outcome = service.applyReorged(reorgedEvent());

        assertThat(outcome).isEmpty();
        verify(verificationRecordService, never()).record(any(), any(), any(), any(), any(), any());
        verify(verificationRecordService, never()).recordIgnored(any(), any(), any(), any());
    }

    /** Phase 9 Finding 4: the mismatch guard's dead `chain` half was removed - only
     * {@code tokenContractAddress} is ever reachable, so this test exercises that one real
     * clause directly rather than the chain half (which {@code findByChainAndTxHash}'s own
     * {@code WHERE} clause makes impossible to violate). */
    @Test
    void shouldIgnoreReorgWhenTokenContractAddressMismatchesTheStoredPayment() {
        Payment existing = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.of(existing));
        ChainTxReorged mismatched = new ChainTxReorged(TRIGGER_EVENT_KEY, WATCH_ID, INVOICE_UUID, CHAIN, TX_HASH,
                "0xDIFFERENT", NOW);

        Optional<ReorgOutcome> outcome = service.applyReorged(mismatched);

        assertThat(outcome).isEmpty();
        verify(repository, never()).markSeenIfConfirming(any(), any(), any(), any());
        verify(repository, never()).markWatchingIfSeen(any(), any(), any(), any());
        verify(verificationRecordService, never()).record(any(), any(), any(), any(), any(), any());
        verify(verificationRecordService, never()).recordIgnored(any(), any(), any(), any());
    }

    @Test
    void shouldRecordIgnoredWhenReorgedEventIsStale() {
        Payment existing = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.of(existing));
        when(repository.markSeenIfConfirming(any(), any(), any(), any())).thenReturn(0);
        when(repository.markWatchingIfSeen(any(), any(), any(), any())).thenReturn(0);
        when(repository.findCurrentState(any())).thenReturn(Optional.of(PaymentState.FINALIZED));

        Optional<ReorgOutcome> outcome = service.applyReorged(reorgedEvent());

        assertThat(outcome).isEmpty();
        verify(verificationRecordService, never()).record(any(), any(), any(), any(), any(), any());
        verify(verificationRecordService).recordIgnored(any(), eq(PaymentState.FINALIZED), eq(TRIGGER_EVENT_KEY), any());
    }

    /** FU-T115-1 (payment L11): a reorg after ATTESTED MUST move the payment to HELD rather than
     * silently rewriting an attested record. Before this, it was recorded as ignored (stale). */
    @Test
    void shouldHoldAnAttestedPaymentWhenItsTransactionIsReorgedAfterAttestation() {
        Payment existing = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.of(existing));
        when(repository.markSeenIfConfirming(any(), any(), any(), any())).thenReturn(0);
        when(repository.markWatchingIfSeen(any(), any(), any(), any())).thenReturn(0);
        when(repository.markHeldIfAttested(any(), eq(PaymentState.ATTESTED), eq(PaymentState.HELD), eq(NOW)))
                .thenReturn(1);

        Optional<ReorgOutcome> outcome = service.applyReorged(reorgedEvent());

        assertThat(outcome).isPresent();
        assertThat(outcome.get().invoiceId()).isEqualTo(INVOICE_ID);
        assertThat(outcome.get().newState()).isEqualTo(PaymentState.HELD);
        verify(verificationRecordService).record(any(), eq(PaymentState.ATTESTED), eq(PaymentState.HELD),
                eq(TRIGGER_EVENT_KEY), isNull(), eq(java.util.Map.of("reason", "reorged after attestation")));
        verify(verificationRecordService, never()).recordIgnored(any(), any(), any(), any());
    }

    /** A reorg reaching a FINALIZED payment (receipt not yet issued) stays out of this fix's scope:
     * still recorded as ignored, and never held by the post-attestation path. */
    @Test
    void shouldNotHoldAFinalizedPaymentOnReorg() {
        Payment existing = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);
        when(repository.findByChainAndTxHash(CHAIN, TX_HASH)).thenReturn(Optional.of(existing));
        when(repository.markHeldIfAttested(any(), eq(PaymentState.ATTESTED), eq(PaymentState.HELD), any())).thenReturn(0);
        when(repository.findCurrentState(any())).thenReturn(Optional.of(PaymentState.FINALIZED));

        Optional<ReorgOutcome> outcome = service.applyReorged(reorgedEvent());

        assertThat(outcome).isEmpty();
        verify(verificationRecordService, never()).record(any(), any(), any(), any(), any(), any());
        verify(verificationRecordService).recordIgnored(any(), eq(PaymentState.FINALIZED), eq(TRIGGER_EVENT_KEY), any());
    }

    @Test
    void applyReorgedShouldThrowNullPointerExceptionForNullArgument() {
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.applyReorged(null))
                .isInstanceOf(NullPointerException.class);
    }

    // --- null handling ---

    @Test
    void applySeenShouldThrowNullPointerExceptionForNullArguments() {
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.applySeen(null, seenEvent()))
                .isInstanceOf(NullPointerException.class);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.applySeen(openInvoice(), null))
                .isInstanceOf(NullPointerException.class);
    }

    @Test
    void applyFinalizedShouldThrowNullPointerExceptionForNullArguments() {
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.applyFinalized(null, finalizedEvent()))
                .isInstanceOf(NullPointerException.class);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.applyFinalized(openInvoice(), null))
                .isInstanceOf(NullPointerException.class);
    }

    // --- T17 (R20): findReceiptPrimitives / markHeldIfFinalized ---

    @Test
    void shouldReturnReceiptViewWhenPaymentExists() {
        Payment payment = Payment.createSeen(INVOICE_ID, CHAIN, TX_HASH, PAY_TO_ADDRESS, TOKEN_CONTRACT_ADDRESS, 1, NOW);
        when(repository.findById(99L)).thenReturn(Optional.of(payment));

        Optional<PaymentReceiptView> view = service.findReceiptPrimitives(99L);

        assertThat(view).isPresent();
        assertThat(view.get().chain()).isEqualTo(CHAIN);
        assertThat(view.get().txHash()).isEqualTo(TX_HASH);
    }

    @Test
    void shouldReturnEmptyReceiptViewWhenPaymentDoesNotExist() {
        when(repository.findById(99L)).thenReturn(Optional.empty());

        assertThat(service.findReceiptPrimitives(99L)).isEmpty();
    }

    @Test
    void shouldMarkHeldAndRecordVerificationWhenFinalized() {
        when(repository.markHeldIfFinalized(99L, PaymentState.FINALIZED, PaymentState.HELD, NOW)).thenReturn(1);

        boolean result = service.markHeldIfFinalized(99L, "sanctioned counterparty", TRIGGER_EVENT_KEY, NOW);

        assertThat(result).isTrue();
        verify(verificationRecordService).record(99L, PaymentState.FINALIZED, PaymentState.HELD,
                TRIGGER_EVENT_KEY, null, java.util.Map.of("blockedReason", "sanctioned counterparty"));
    }

    @Test
    void shouldToleratesNullBlockedReasonWithoutThrowing() {
        when(repository.markHeldIfFinalized(99L, PaymentState.FINALIZED, PaymentState.HELD, NOW)).thenReturn(1);

        boolean result = service.markHeldIfFinalized(99L, null, TRIGGER_EVENT_KEY, NOW);

        assertThat(result).isTrue();
        verify(verificationRecordService).record(99L, PaymentState.FINALIZED, PaymentState.HELD,
                TRIGGER_EVENT_KEY, null, java.util.Map.of("blockedReason", "(no reason provided)"));
    }

    @Test
    void shouldNotRecordVerificationWhenNotFinalized() {
        when(repository.markHeldIfFinalized(99L, PaymentState.FINALIZED, PaymentState.HELD, NOW)).thenReturn(0);

        boolean result = service.markHeldIfFinalized(99L, "reason", TRIGGER_EVENT_KEY, NOW);

        assertThat(result).isFalse();
        verify(verificationRecordService, never()).record(any(), any(), any(), any(), any(), any());
    }

    // --- T19 (R24): markAttestedIfFinalized ---

    @Test
    void shouldMarkAttestedAndRecordVerificationWhenFinalized() {
        java.util.UUID receiptUuid = java.util.UUID.randomUUID();
        when(repository.markAttestedIfFinalized(99L, PaymentState.FINALIZED, PaymentState.ATTESTED, NOW)).thenReturn(1);

        boolean result = service.markAttestedIfFinalized(99L, TRIGGER_EVENT_KEY, receiptUuid, NOW);

        assertThat(result).isTrue();
        verify(verificationRecordService).record(99L, PaymentState.FINALIZED, PaymentState.ATTESTED,
                TRIGGER_EVENT_KEY, null, java.util.Map.of("receiptUuid", receiptUuid.toString()));
    }

    @Test
    void shouldNotRecordVerificationWhenMarkAttestedIfFinalizedFindsNoLongerFinalized() {
        when(repository.markAttestedIfFinalized(99L, PaymentState.FINALIZED, PaymentState.ATTESTED, NOW)).thenReturn(0);

        boolean result = service.markAttestedIfFinalized(99L, TRIGGER_EVENT_KEY, java.util.UUID.randomUUID(), NOW);

        assertThat(result).isFalse();
        verify(verificationRecordService, never()).record(any(), any(), any(), any(), any(), any());
    }

    @Test
    void markAttestedIfFinalizedShouldThrowNullPointerExceptionForNullArguments() {
        org.assertj.core.api.Assertions.assertThatThrownBy(
                        () -> service.markAttestedIfFinalized(null, TRIGGER_EVENT_KEY, java.util.UUID.randomUUID(), NOW))
                .isInstanceOf(NullPointerException.class);
        org.assertj.core.api.Assertions.assertThatThrownBy(
                        () -> service.markAttestedIfFinalized(99L, null, java.util.UUID.randomUUID(), NOW))
                .isInstanceOf(NullPointerException.class);
        org.assertj.core.api.Assertions.assertThatThrownBy(
                        () -> service.markAttestedIfFinalized(99L, TRIGGER_EVENT_KEY, null, NOW))
                .isInstanceOf(NullPointerException.class);
        org.assertj.core.api.Assertions.assertThatThrownBy(
                        () -> service.markAttestedIfFinalized(99L, TRIGGER_EVENT_KEY, java.util.UUID.randomUUID(), null))
                .isInstanceOf(NullPointerException.class);
    }
}
