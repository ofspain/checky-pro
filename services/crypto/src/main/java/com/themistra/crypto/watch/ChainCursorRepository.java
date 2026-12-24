package com.themistra.crypto.watch;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface ChainCursorRepository extends JpaRepository<ChainCursor, Long> {

    /** T16: {@code Watcher} looks up its own watch's cursor to advance {@code lastBlock} forward. */
    Optional<ChainCursor> findByWatchId(UUID watchId);

    /** T21: {@code AttestationService} (via {@link WatchService#findChainCursors}) resolves the
     * counterparty address(es) to screen for a given transaction. Returns a {@code List}, not an
     * {@code Optional} - {@code chain_cursors} has no unique constraint on {@code (chain, tx_hash)}
     * (verified directly against {@code V1__chain_baseline.sql}), so more than one watch can
     * legitimately observe the same transaction (e.g. a sweep, or two invoices paid in one tx).
     * Supported by the new {@code V10} index. */
    List<ChainCursor> findByChainAndTxHash(String chain, String txHash);

    /** R17 (amended 2026-12-24): every distinct payer recorded on another watch of the same chain
     * and pay-to address. The address is matched case-insensitively (an EVM address is the same
     * address in any casing; two distinct Base58 addresses differing only in case are vanishingly
     * unlikely, and would only widen the history). See {@link PayerPoisoningCheck}. */
    @Query("SELECT DISTINCT c.fromAddress FROM ChainCursor c, Watch w WHERE w.watchId = c.watchId "
            + "AND w.chain = :chain AND LOWER(w.address) = LOWER(:address) AND c.watchId <> :watchId "
            + "AND c.fromAddress IS NOT NULL")
    List<String> findSendersToAddressOnOtherWatches(@Param("chain") String chain, @Param("address") String address,
            @Param("watchId") UUID watchId);
}
