package com.themistra.auth.authz;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.UUID;

interface AccountRoleAssignmentRepository extends JpaRepository<AccountRoleAssignment, AccountRoleId> {

    boolean existsByIdAccountUuidAndIdRoleId(UUID accountUuid, Long roleId);

    /** FU-T89-1: whether the account exists. A native query on {@code accounts.account_uuid}, the
     * key authz is built on, so authz still imports nothing from the account module (D-017) - the
     * mfa and apikey modules read the same table the same way. */
    @org.springframework.data.jpa.repository.Query(
            value = "SELECT EXISTS (SELECT 1 FROM accounts a WHERE a.account_uuid = :accountUuid)", nativeQuery = true)
    boolean accountExists(@org.springframework.data.repository.query.Param("accountUuid") UUID accountUuid);

    @Modifying
    @Query("delete from AccountRoleAssignment a where a.id.accountUuid = :accountUuid and a.id.roleId = :roleId")
    void deleteByAccountUuidAndRoleId(@Param("accountUuid") UUID accountUuid, @Param("roleId") Long roleId);
}
