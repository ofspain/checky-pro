package com.themistra.auth.authz;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

interface MerchantRequestRepository extends JpaRepository<MerchantRequest, UUID> {

    /** Pending requests, oldest first, with each asker's email. A native read of {@code accounts}, as
     * {@code AccountRoleAssignmentRepository.accountExists} does: authz may not depend on the
     * account module (D-017). */
    @Query(value = """
            SELECT r.account_uuid AS accountUuid, a.email::text AS email, r.requested_at AS requestedAt
            FROM merchant_requests r JOIN accounts a ON a.account_uuid = r.account_uuid
            WHERE r.status = 'PENDING'
            ORDER BY r.requested_at, r.account_uuid
            """, nativeQuery = true)
    List<PendingRow> findPendingWithEmail();

    interface PendingRow {
        UUID getAccountUuid();
        String getEmail();
        Instant getRequestedAt();
    }
}
