package com.themistra.auth.authz;

import com.themistra.auth.audit.AuditService;
import com.themistra.auth.authz.dto.MerchantRequestResponse;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * 2026-12-24, measured on the local stack: the Linux clock gives nanoseconds and Postgres keeps microseconds, so the
 * first answer to a request named a time that every later read of the same request contradicted. A fixed clock with
 * nanoseconds makes that visible on any host (macOS's own clock never showed it).
 */
class MerchantRequestTimesAreStoredPrecisionTest {

    private static final Instant NANOS = Instant.parse("2026-12-24T09:00:00.123456789Z");
    private static final Instant MICROS = Instant.parse("2026-12-24T09:00:00.123456Z");

    private final MerchantRequestRepository requests = mock(MerchantRequestRepository.class);
    private final RoleService roleService = mock(RoleService.class);
    private final MerchantRequestService service = new MerchantRequestService(
            requests, roleService, mock(AuditService.class), Clock.fixed(NANOS, ZoneOffset.UTC));

    @Test
    void theRequestTimeIsAnsweredAsItIsStored() {
        UUID asker = UUID.randomUUID();
        when(roleService.resolveEffectiveRoles(asker)).thenReturn(Set.of());
        when(requests.findById(asker)).thenReturn(Optional.empty());
        when(requests.save(any())).thenAnswer(call -> call.getArgument(0));

        MerchantRequestResponse asked = service.request(asker);

        assertThat(asked.requestedAt()).isEqualTo(MICROS);
    }

    @Test
    void theDecisionTimeIsAnsweredAsItIsStored() {
        UUID asker = UUID.randomUUID();
        when(requests.findById(asker)).thenReturn(Optional.of(MerchantRequest.open(asker, MICROS)));

        assertThat(service.decline(asker, UUID.randomUUID()).decidedAt()).isEqualTo(MICROS);
        when(requests.findById(asker)).thenReturn(Optional.of(MerchantRequest.open(asker, MICROS)));
        assertThat(service.approve(asker, UUID.randomUUID()).decidedAt()).isEqualTo(MICROS);
    }
}
