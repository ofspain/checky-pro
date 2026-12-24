package com.themistra.crypto.watch;

import com.themistra.crypto.token.AddressPoisoningDetector;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Locale;

/**
 * L9/R17: decides whether a watch's payer looks like address poisoning - an address resembling, but
 * differing from, someone who paid the same pay-to address before.
 *
 * <p><b>History (R17 amended 2026-12-24, owner).</b> The senders recorded on OTHER watches of the
 * same chain and pay-to address. R17 first said "for the same watch", but a watch holds exactly one
 * transaction ({@link ChainCursor#recordSeenTransaction} keeps the first), so that history was always
 * empty and the flag could never be raised. Merchants usually reuse one receiving address, so this is
 * close to the merchant's own payer history; an address used once has none, and is never flagged.</p>
 *
 * <p><b>Symmetric, on purpose.</b> Once a lookalike has paid an address, the genuine payer paying
 * again is flagged too: each resembles the other. A payer already in the history is not exempted,
 * since that would let an attacker pay once from the lookalike and be silent from then on. Only an
 * exact match is skipped (the detector's own rule).</p>
 *
 * <p><b>Case.</b> {@link AddressPoisoningDetector} compares exactly and leaves normalizing to its
 * caller. EVM addresses ({@code 0x...}) are case-insensitive, so both sides are lowercased: a payer
 * returning in another casing is the same payer, not a lookalike. Tron's Base58 is case-sensitive and
 * is compared as stored.</p>
 */
@Component
public class PayerPoisoningCheck {

    private final ChainCursorRepository chainCursorRepository;
    private final AddressPoisoningDetector detector;

    PayerPoisoningCheck(ChainCursorRepository chainCursorRepository, AddressPoisoningDetector detector) {
        this.chainCursorRepository = chainCursorRepository;
        this.detector = detector;
    }

    public boolean isSuspected(Watch watch, ChainCursor cursor) {
        String payer = cursor.fromAddress();
        if (payer == null) {
            return false;
        }
        List<String> history = chainCursorRepository
                .findSendersToAddressOnOtherWatches(watch.chain(), watch.address(), watch.watchId())
                .stream().map(PayerPoisoningCheck::normalize).toList();
        return detector.detectPoisoning(normalize(payer), history).isPresent();
    }

    private static String normalize(String address) {
        return address != null && address.startsWith("0x") ? address.toLowerCase(Locale.ROOT) : address;
    }
}
