package com.themistra.crypto.watch;

import com.themistra.crypto.token.AddressPoisoningDetector;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** R17 (amended 2026-12-24, owner): the payer is compared with the senders of earlier payments to
 * the same pay-to address on OTHER watches - a watch holds one transaction, so "the same watch" had
 * no history at all and the flag could never be raised. */
@ExtendWith(MockitoExtension.class)
class PayerPoisoningCheckTest {

    private static final Instant NOW = Instant.parse("2026-12-24T00:00:00Z");
    private static final String PAY_TO = "0x786939d90d26A6f8301fc995732cE6A1010b4F23";
    private static final String KNOWN_PAYER = "0xAbCd1234567890123456789012345678901234Ef";

    @Mock
    private ChainCursorRepository chainCursorRepository;

    private PayerPoisoningCheck check;
    private Watch watch;

    @BeforeEach
    void setUp() {
        check = new PayerPoisoningCheck(chainCursorRepository, new AddressPoisoningDetector());
        watch = Watch.register(UUID.randomUUID(), UUID.randomUUID(), "ETHEREUM", PAY_TO, "0xtoken",
                BigDecimal.TEN, NOW.plus(1, ChronoUnit.DAYS), NOW);
    }

    private ChainCursor cursorPaidBy(String fromAddress) {
        ChainCursor cursor = ChainCursor.placeholder("ETHEREUM", watch.watchId(), NOW);
        cursor.recordSeenTransaction("0xtx", BigDecimal.TEN, fromAddress, PAY_TO, NOW);
        return cursor;
    }

    private void historyIs(String... senders) {
        when(chainCursorRepository.findSendersToAddressOnOtherWatches("ETHEREUM", PAY_TO, watch.watchId()))
                .thenReturn(List.of(senders));
    }

    @Test
    void flagsAPayerSharingTheFirstSixCharactersOfAnEarlierPayerButDiffering() {
        historyIs(KNOWN_PAYER);

        assertThat(check.isSuspected(watch, cursorPaidBy("0xAbCd9999999999999999999999999999999999Aa"))).isTrue();
    }

    @Test
    void flagsAPayerSharingTheLastFourCharactersOfAnEarlierPayerButDiffering() {
        historyIs(KNOWN_PAYER);

        assertThat(check.isSuspected(watch, cursorPaidBy("0x9999999999999999999999999999999999Ff34Ef"))).isTrue();
    }

    @Test
    void doesNotFlagTheSamePayerReturningInADifferentCase() {
        // EVM addresses are case-insensitive; the detector is not, by design (caller normalizes).
        // The first six characters are case-free, so compared as stored the two would share a
        // prefix, differ, and be flagged: this case fails if normalizing is removed.
        String payer = "0x1234567890aBcDeF1234567890AbCdEf12345678";
        historyIs(payer);

        assertThat(check.isSuspected(watch, cursorPaidBy(payer.toLowerCase()))).isFalse();
    }

    @Test
    void flagsALookalikeThatDiffersFromTheEarlierPayerOnlyInCaseOfOtherCharacters() {
        // Case-folding must not hide a lookalike: same first six once lowered, different address.
        historyIs(KNOWN_PAYER);

        assertThat(check.isSuspected(watch, cursorPaidBy("0xabcd0000000000000000000000000000000000ff"))).isTrue();
    }

    /** Measured live 2026-12-24: after a lookalike paid the address, the real payer paying again
     * is flagged too. Deliberate: exempting a payer already in the history would let an attacker
     * pay once from the lookalike and be silent from then on. */
    @Test
    void flagsAKnownPayerReturningOnceALookalikeOfThemHasPaidTheSameAddress() {
        historyIs(KNOWN_PAYER, "0xAbCd9999999999999999999999999999999999Aa");

        assertThat(check.isSuspected(watch, cursorPaidBy(KNOWN_PAYER))).isTrue();
    }

    @Test
    void doesNotFlagAnUnrelatedPayer() {
        historyIs(KNOWN_PAYER);

        assertThat(check.isSuspected(watch, cursorPaidBy("0x1111111111111111111111111111111111112222"))).isFalse();
    }

    @Test
    void doesNotFlagTheFirstPaymentToAnAddress() {
        historyIs();

        assertThat(check.isSuspected(watch, cursorPaidBy(KNOWN_PAYER))).isFalse();
    }

    @Test
    void doesNotFlagOrQueryWhenTheCursorHasNoPayer() {
        ChainCursor cursor = ChainCursor.placeholder("ETHEREUM", watch.watchId(), NOW);

        assertThat(check.isSuspected(watch, cursor)).isFalse();
        verify(chainCursorRepository, never()).findSendersToAddressOnOtherWatches(any(), any(), any());
    }

    @Test
    void comparesTronAddressesExactlyWithoutCaseFolding() {
        // Base58 is case-sensitive: "TAbc..." and "Tabc..." are different addresses.
        Watch tronWatch = Watch.register(UUID.randomUUID(), UUID.randomUUID(), "TRON", "TPayTo", "Ttoken",
                BigDecimal.TEN, NOW.plus(1, ChronoUnit.DAYS), NOW);
        when(chainCursorRepository.findSendersToAddressOnOtherWatches("TRON", "TPayTo", tronWatch.watchId()))
                .thenReturn(List.of("TXyZ12aaaaaaaaaaaaaaaaaaaaaaaaaa"));
        ChainCursor cursor = ChainCursor.placeholder("TRON", tronWatch.watchId(), NOW);
        cursor.recordSeenTransaction("tx", BigDecimal.TEN, "Txyz12bbbbbbbbbbbbbbbbbbbbbbbbbb", "TPayTo", NOW);

        assertThat(check.isSuspected(tronWatch, cursor)).isFalse();
    }
}
