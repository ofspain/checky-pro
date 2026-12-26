package com.themistra.auth.authz;

import com.themistra.auth.audit.AuditOutcome;
import com.themistra.auth.audit.AuditService;
import com.themistra.auth.audit.RecordAuditEventRequest;
import com.themistra.auth.authz.dto.MerchantRequestResponse;
import com.themistra.auth.authz.dto.PendingMerchantRequestResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Merchant access on request (2026-12-24, owner). A user asks; an admin approves or declines. Approval
 * is {@link RoleService#assignRole}, so its rules hold unchanged - in particular D-031: MERCHANT needs
 * a confirmed TOTP enrollment, and an approval without one fails with
 * {@link RoleRequiresConfirmedMfaException} and leaves the request pending.
 */
@Service
public class MerchantRequestService {

    private static final String MERCHANT = "MERCHANT";

    private final MerchantRequestRepository requests;
    private final RoleService roleService;
    private final AuditService auditService;
    private final Clock clock;

    public MerchantRequestService(MerchantRequestRepository requests, RoleService roleService,
                                  AuditService auditService, Clock clock) {
        this.requests = requests;
        this.roleService = roleService;
        this.auditService = auditService;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Optional<MerchantRequestResponse> statusOf(UUID accountUuid) {
        return requests.findById(accountUuid).map(MerchantRequestService::toResponse);
    }

    /** Idempotent while pending: asking again keeps the original request time. A decided request is
     * reopened. Refused for an account that already holds MERCHANT. */
    @Transactional
    public MerchantRequestResponse request(UUID accountUuid) {
        if (roleService.resolveEffectiveRoles(accountUuid).contains(MERCHANT)) {
            throw new AlreadyMerchantException();
        }
        Optional<MerchantRequest> existing = requests.findById(accountUuid);
        if (existing.isPresent() && existing.get().isPending()) {
            return toResponse(existing.get());
        }
        MerchantRequest request = existing.orElseGet(() -> MerchantRequest.open(accountUuid, now()));
        request.reopen(now());
        requests.save(request);
        audit("merchant_request.created", accountUuid, accountUuid);
        return toResponse(request);
    }

    @Transactional(readOnly = true)
    public List<PendingMerchantRequestResponse> pending() {
        return requests.findPendingWithEmail().stream()
                .map(row -> new PendingMerchantRequestResponse(row.getAccountUuid(), row.getEmail(), row.getRequestedAt()))
                .toList();
    }

    @Transactional
    public MerchantRequestResponse approve(UUID accountUuid, UUID actorUuid) {
        MerchantRequest request = pendingRequest(accountUuid);
        roleService.assignRole(accountUuid, MERCHANT, actorUuid);
        request.decide(MerchantRequest.APPROVED, actorUuid, now());
        audit("merchant_request.approved", accountUuid, actorUuid);
        return toResponse(request);
    }

    @Transactional
    public MerchantRequestResponse decline(UUID accountUuid, UUID actorUuid) {
        MerchantRequest request = pendingRequest(accountUuid);
        request.decide(MerchantRequest.DECLINED, actorUuid, now());
        audit("merchant_request.declined", accountUuid, actorUuid);
        return toResponse(request);
    }

    /** Postgres keeps microseconds; a nanosecond answer would differ from every later read of the same request
     * (measured on the local stack, 2026-12-24: the Linux clock gives nanoseconds, macOS's did not). */
    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MICROS);
    }

    private MerchantRequest pendingRequest(UUID accountUuid) {
        return requests.findById(accountUuid).filter(MerchantRequest::isPending)
                .orElseThrow(MerchantRequestNotFoundException::new);
    }

    private void audit(String eventType, UUID accountUuid, UUID actorUuid) {
        auditService.record(new RecordAuditEventRequest(
                eventType, AuditOutcome.SUCCESS, accountUuid, actorUuid, null, null, null, Map.of()));
    }

    private static MerchantRequestResponse toResponse(MerchantRequest request) {
        return new MerchantRequestResponse(request.getStatus(), request.getRequestedAt(), request.getDecidedAt());
    }
}
