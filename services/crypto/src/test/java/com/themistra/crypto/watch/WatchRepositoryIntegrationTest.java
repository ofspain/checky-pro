package com.themistra.crypto.watch;

import com.themistra.crypto.token.AddressValidator;
import com.themistra.crypto.watch.dto.RegisterWatchRequest;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.autoconfigure.domain.EntityScan;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * AC7 (real, DB-enforced grants added by `V6__crypto_app_watches_grant.sql`) and the full
 * register/unregister flow, proven end-to-end against a real Postgres. Mirrors {@code
 * TokenAllowlistRepositoryIntegrationTest}'s (T11) own narrow-context pattern exactly: the datasource
 * connects as `crypto_app` (not the migration-owning role), so every repository call here already
 * exercises the real grant, not a hypothetical one.
 *
 * <p>{@code cryptoAppCanInsertSelectAndUpdateButNotDeleteOnChainCursors} was updated for T16's
 * {@code V7__crypto_app_watcher_grants.sql}, which added `UPDATE` on `chain_cursors` ({@code Watcher}
 * advances `last_block` forward) - this test originally asserted `UPDATE` was denied, correct only
 * until that later migration existed.</p>
 */
@Testcontainers
@SpringBootTest(classes = WatchRepositoryIntegrationTest.TestConfig.class,
        webEnvironment = SpringBootTest.WebEnvironment.NONE)
class WatchRepositoryIntegrationTest {

    private static final String VALID_EVM_ADDRESS = "0x5AEDA56215b167893e80B4fE645BA6d5Bab767DE";

    @Container
    private static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>(DockerImageName.parse("postgres:16-alpine"));

    private static final String CRYPTO_APP_PASSWORD = "it-crypto-app-password";

    @DynamicPropertySource
    static void datasourceProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", () -> "crypto_app");
        registry.add("spring.datasource.password", () -> CRYPTO_APP_PASSWORD);
    }

    @BeforeAll
    static void migrateAndProvisionLocalPassword() throws SQLException {
        Flyway.configure()
                .dataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())
                .schemas("chain")
                .load()
                .migrate();

        try (Connection admin = adminConnection(); Statement statement = admin.createStatement()) {
            statement.execute("ALTER ROLE crypto_app PASSWORD '" + CRYPTO_APP_PASSWORD + "'");
        }
    }

    @Autowired
    private WatchService watchService;

    @Autowired
    private WatchRepository watchRepository;

    @Autowired
    private ChainCursorRepository chainCursorRepository;

    @Test
    void fullRegisterThenUnregisterFlowPersistsCorrectlyAndIsIdempotent() {
        RegisterWatchRequest request = new RegisterWatchRequest(UUID.randomUUID(), "ETHEREUM",
                VALID_EVM_ADDRESS, VALID_EVM_ADDRESS, "1000000", Instant.now().plus(1, ChronoUnit.DAYS));

        Watch watch = watchService.register(request);
        assertThat(watchRepository.findByWatchId(watch.watchId())).isPresent();
        assertThat(chainCursorRepository.findAll())
                .anySatisfy(cursor -> {
                    assertThat(cursor.watchId()).isEqualTo(watch.watchId());
                    assertThat(cursor.chain()).isEqualTo("ETHEREUM");
                    assertThat(cursor.lastBlock()).isEqualTo(-1L);
                    assertThat(cursor.lastFinalizedBlock()).isNull();
                });

        watchService.unregister(watch.watchId());
        assertThat(watchRepository.findByWatchId(watch.watchId()).orElseThrow().status())
                .isEqualTo(WatchStatus.UNREGISTERED);

        // idempotent re-DELETE: no exception, no further state change
        watchService.unregister(watch.watchId());
        assertThat(watchRepository.findByWatchId(watch.watchId()).orElseThrow().status())
                .isEqualTo(WatchStatus.UNREGISTERED);
    }

    @Test
    void unregisterOnAnUnknownWatchIdThrowsWatchNotFoundException() {
        assertThatThrownBy(() -> watchService.unregister(UUID.randomUUID()))
                .isInstanceOf(WatchNotFoundException.class);
    }

    @Test
    void unregisterOnAManuallySeededExpiredWatchIsANoOp() throws SQLException {
        // T15 Phase 3 Finding 6 / required test: EXPIRED is never set by this task's own code, but the
        // schema allows it and a future scheduler will set it - DELETE against one must still be a
        // safe no-op, not an error.
        RegisterWatchRequest request = new RegisterWatchRequest(UUID.randomUUID(), "ETHEREUM",
                VALID_EVM_ADDRESS, VALID_EVM_ADDRESS, "1000000", Instant.now().plus(1, ChronoUnit.DAYS));
        Watch watch = watchService.register(request);

        try (Connection admin = adminConnection(); Statement statement = admin.createStatement()) {
            statement.execute("UPDATE chain.watches SET status = 'EXPIRED' WHERE watch_id = '"
                    + watch.watchId() + "'");
        }

        watchService.unregister(watch.watchId());

        assertThat(watchRepository.findByWatchId(watch.watchId()).orElseThrow().status())
                .isEqualTo(WatchStatus.EXPIRED);
    }

    @Test
    void cryptoAppCanInsertSelectAndUpdateButNotDeleteOnWatches() throws SQLException {
        String watchId = UUID.randomUUID().toString();
        try (Connection app = connectAsCryptoApp(); Statement statement = app.createStatement()) {
            statement.execute("INSERT INTO chain.watches "
                    + "(watch_id, invoice_uuid, chain, address, token_contract_address, expected_amount, "
                    + "expires_at, created_at) VALUES ('" + watchId + "', '" + UUID.randomUUID()
                    + "', 'ETHEREUM', '" + VALID_EVM_ADDRESS + "', '" + VALID_EVM_ADDRESS
                    + "', 1000000, now() + interval '1 day', now())");

            statement.execute("UPDATE chain.watches SET status = 'UNREGISTERED' WHERE watch_id = '"
                    + watchId + "'");

            // Phase 11 (Kimi Issue 2): an explicit raw SELECT as crypto_app - the repository-level
            // reads elsewhere in this class happen through Spring Data, which would mask a migration
            // that accidentally omitted SELECT.
            try (var resultSet = statement.executeQuery(
                    "SELECT status FROM chain.watches WHERE watch_id = '" + watchId + "'")) {
                assertThat(resultSet.next()).isTrue();
                assertThat(resultSet.getString("status")).isEqualTo("UNREGISTERED");
            }

            assertThatThrownBy(() -> statement.execute("DELETE FROM chain.watches WHERE watch_id = '"
                    + watchId + "'"))
                    .isInstanceOf(SQLException.class)
                    .hasMessageContaining("permission denied");
        }
        cleanUpWatchAsAdmin(watchId);
    }

    @Test
    void cryptoAppCanInsertSelectAndUpdateButNotDeleteOnChainCursors() throws SQLException {
        // T16's own V7__crypto_app_watcher_grants.sql added UPDATE on chain_cursors (Watcher advances
        // last_block forward) - this test originally asserted UPDATE was denied (correct at the time,
        // T15's own V6 deliberately withheld it); updated here to match the current, real grant rather
        // than left stale.
        String watchId = UUID.randomUUID().toString();
        try (Connection app = connectAsCryptoApp(); Statement statement = app.createStatement()) {
            statement.execute("INSERT INTO chain.chain_cursors (chain, watch_id, last_block, updated_at) "
                    + "VALUES ('ETHEREUM', '" + watchId + "', -1, now())");

            // Phase 11 (Kimi Issue 2): explicit raw SELECT as crypto_app.
            try (var resultSet = statement.executeQuery(
                    "SELECT last_block FROM chain.chain_cursors WHERE watch_id = '" + watchId + "'")) {
                assertThat(resultSet.next()).isTrue();
                assertThat(resultSet.getLong("last_block")).isEqualTo(-1L);
            }

            statement.execute(
                    "UPDATE chain.chain_cursors SET last_block = 100 WHERE watch_id = '" + watchId + "'");
            try (var resultSet = statement.executeQuery(
                    "SELECT last_block FROM chain.chain_cursors WHERE watch_id = '" + watchId + "'")) {
                assertThat(resultSet.next()).isTrue();
                assertThat(resultSet.getLong("last_block")).isEqualTo(100L);
            }

            assertThatThrownBy(() -> statement.execute(
                    "DELETE FROM chain.chain_cursors WHERE watch_id = '" + watchId + "'"))
                    .isInstanceOf(SQLException.class)
                    .hasMessageContaining("permission denied");
        }
        cleanUpChainCursorAsAdmin(watchId);
    }

    @Test
    void findChainCursorsReturnsEveryCursorSharingTheSameChainAndTxHash() throws SQLException {
        // T21 Phase 3 Finding #3 (verified against this exact DDL - no unique constraint on
        // (chain, tx_hash)): two distinct watches can legitimately observe the same transaction.
        String watchIdA = UUID.randomUUID().toString();
        String watchIdB = UUID.randomUUID().toString();
        String sharedTxHash = "0xshared-" + UUID.randomUUID();
        try (Connection admin = adminConnection(); Statement statement = admin.createStatement()) {
            statement.execute("INSERT INTO chain.chain_cursors "
                    + "(chain, watch_id, last_block, tx_hash, from_address, updated_at) "
                    + "VALUES ('ETHEREUM', '" + watchIdA + "', -1, '" + sharedTxHash
                    + "', '0xfrom-a', now())");
            statement.execute("INSERT INTO chain.chain_cursors "
                    + "(chain, watch_id, last_block, tx_hash, from_address, updated_at) "
                    + "VALUES ('ETHEREUM', '" + watchIdB + "', -1, '" + sharedTxHash
                    + "', '0xfrom-b', now())");
        }

        java.util.List<ChainCursor> found = watchService.findChainCursors("ETHEREUM", sharedTxHash);

        assertThat(found).hasSize(2);
        assertThat(found).extracting(ChainCursor::fromAddress)
                .containsExactlyInAnyOrder("0xfrom-a", "0xfrom-b");

        try (Connection admin = adminConnection(); Statement statement = admin.createStatement()) {
            statement.execute("DELETE FROM chain.chain_cursors WHERE tx_hash = '" + sharedTxHash + "'");
        }
    }

    private void cleanUpWatchAsAdmin(String watchId) throws SQLException {
        try (Connection admin = adminConnection(); Statement statement = admin.createStatement()) {
            statement.execute("DELETE FROM chain.watches WHERE watch_id = '" + watchId + "'");
        }
    }

    private void cleanUpChainCursorAsAdmin(String watchId) throws SQLException {
        try (Connection admin = adminConnection(); Statement statement = admin.createStatement()) {
            statement.execute("DELETE FROM chain.chain_cursors WHERE watch_id = '" + watchId + "'");
        }
    }

    @Test
    void findUnregisteredWithUnfinalizedSeenTransactionListsOnlyStoppedWatchesStillAwaitingFinality()
            throws SQLException {
        // Open-issues sweep (2026-10-19): the query WatcherRegistry uses to keep finality/reorg
        // tracking alive after unregister, run against the real schema as crypto_app.
        UUID registeredSeen = registerWatch();
        UUID unregisteredSeen = registerWatch();
        UUID unregisteredFinalized = registerWatch();
        UUID unregisteredNeverSeen = registerWatch();
        UUID expiredSeen = registerWatch();
        markSeen(registeredSeen);
        markSeen(unregisteredSeen);
        markSeen(unregisteredFinalized);
        markSeen(expiredSeen);
        try (Connection admin = adminConnection(); Statement statement = admin.createStatement()) {
            statement.execute("UPDATE chain.chain_cursors SET last_finalized_block = 150 WHERE watch_id = '"
                    + unregisteredFinalized + "'");
            statement.execute("UPDATE chain.watches SET status = 'EXPIRED' WHERE watch_id = '" + expiredSeen + "'");
        }
        watchService.unregister(unregisteredSeen);
        watchService.unregister(unregisteredFinalized);
        watchService.unregister(unregisteredNeverSeen);

        Set<UUID> ours = Set.of(registeredSeen, unregisteredSeen, unregisteredFinalized, unregisteredNeverSeen,
                expiredSeen);
        List<UUID> listed = watchRepository.findUnregisteredWithUnfinalizedSeenTransaction().stream()
                .map(Watch::watchId)
                .filter(ours::contains)
                .toList();

        assertThat(listed).containsExactlyInAnyOrder(unregisteredSeen, expiredSeen);
    }

    private UUID registerWatch() {
        return watchService.register(new RegisterWatchRequest(UUID.randomUUID(), "ETHEREUM", VALID_EVM_ADDRESS,
                VALID_EVM_ADDRESS, "1000000", Instant.now().plus(1, ChronoUnit.DAYS))).watchId();
    }

    private static void markSeen(UUID watchId) throws SQLException {
        try (Connection admin = adminConnection(); Statement statement = admin.createStatement()) {
            statement.execute("UPDATE chain.chain_cursors SET tx_hash = '0xseen-" + watchId + "' WHERE watch_id = '"
                    + watchId + "'");
        }
    }

    /** Seeds a watch on {@code address} whose cursor recorded {@code fromAddress} as its payer
     * ({@code null}: no transaction seen yet). Raw SQL, so test addresses need no valid checksum. */
    private static UUID seedWatchPaidBy(String chain, String address, String fromAddress) throws SQLException {
        UUID watchId = UUID.randomUUID();
        try (Connection admin = adminConnection(); Statement statement = admin.createStatement()) {
            statement.execute(("INSERT INTO chain.watches (watch_id, invoice_uuid, chain, address, "
                    + "token_contract_address, expected_amount, status, expires_at, created_at) VALUES "
                    + "('%s', gen_random_uuid(), '%s', '%s', '0xtoken', 10, 'REGISTERED', now() + interval '1 day', now())")
                    .formatted(watchId, chain, address));
            statement.execute(("INSERT INTO chain.chain_cursors (chain, watch_id, last_block, updated_at, tx_hash, "
                    + "from_address) VALUES ('%s', '%s', -1, now(), %s, %s)").formatted(chain, watchId,
                    fromAddress == null ? "NULL" : "'0x" + UUID.randomUUID().toString().replace("-", "") + "'",
                    fromAddress == null ? "NULL" : "'" + fromAddress + "'"));
        }
        return watchId;
    }

    /** R17 (amended 2026-12-24): the history a payer is compared against. */
    @Test
    void findSendersToAddressOnOtherWatchesReturnsOnlyEarlierPayersOfTheSameAddressOnTheSameChain()
            throws SQLException {
        String payTo = "0xPayTo" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        UUID current = seedWatchPaidBy("ETHEREUM", payTo, "0xCurrentPayer");
        seedWatchPaidBy("ETHEREUM", payTo, "0xEarlierPayer");
        seedWatchPaidBy("ETHEREUM", payTo.toLowerCase(), "0xPayerViaLowercasedAddress");
        seedWatchPaidBy("ETHEREUM", payTo, "0xEarlierPayer"); // the same payer twice: listed once
        seedWatchPaidBy("ETHEREUM", payTo, null); // a watch that has seen nothing yet
        seedWatchPaidBy("ETHEREUM", payTo + "Other", "0xPayerOfAnotherAddress");
        seedWatchPaidBy("TRON", payTo, "TPayerOnAnotherChain");

        List<String> senders = chainCursorRepository.findSendersToAddressOnOtherWatches("ETHEREUM", payTo, current);

        assertThat(senders).containsExactlyInAnyOrder("0xEarlierPayer", "0xPayerViaLowercasedAddress");
    }

    private static Connection adminConnection() throws SQLException {
        return DriverManager.getConnection(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
    }

    private static Connection connectAsCryptoApp() throws SQLException {
        return DriverManager.getConnection(POSTGRES.getJdbcUrl(), "crypto_app", CRYPTO_APP_PASSWORD);
    }

    @Configuration
    @EnableAutoConfiguration
    @EntityScan(basePackageClasses = Watch.class)
    @EnableJpaRepositories(basePackageClasses = WatchRepository.class)
    @Import(AddressValidator.class)
    static class TestConfig {

        @Bean
        Clock clock() {
            return Clock.systemUTC();
        }

        @Bean
        WatchService watchService(WatchRepository watchRepository, ChainCursorRepository chainCursorRepository,
                AddressValidator addressValidator, Clock clock) {
            return new WatchService(watchRepository, chainCursorRepository, addressValidator, clock);
        }
    }
}
