package com.themistra.auth.authz;

import com.themistra.auth.audit.AuditService;
import com.themistra.auth.audit.RecordAuditEventRequest;
import com.themistra.auth.authz.dto.CreateRoleRequest;
import com.themistra.auth.authz.dto.CreateRoleTemplateRequest;
import com.themistra.auth.authz.dto.RoleResponse;
import com.themistra.auth.authz.dto.RoleTemplateResponse;
import com.themistra.auth.mfa.MfaService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.lenient;

@ExtendWith(MockitoExtension.class)
class RoleServiceTest {

    private static final UUID ACCOUNT_UUID = UUID.randomUUID();
    private static final UUID ADMIN_UUID = UUID.randomUUID();

    @Mock
    private RoleRepository roleRepository;

    @Mock
    private RoleTemplateRepository roleTemplateRepository;

    @Mock
    private AccountRoleAssignmentRepository accountRoleAssignmentRepository;

    @Mock
    private AccountRoleTemplateAssignmentRepository accountRoleTemplateAssignmentRepository;

    @Mock
    private AuditService auditService;

    @Mock
    private MfaService mfaService;

    private RoleService service;

    @BeforeEach
    void setUp() {
        Clock fixed = Clock.fixed(Instant.parse("2026-07-13T00:00:00Z"), ZoneOffset.UTC);
        service = new RoleService(roleRepository, roleTemplateRepository,
                accountRoleAssignmentRepository, accountRoleTemplateAssignmentRepository,
                auditService, mfaService, fixed);
        // FU-T89-1: every assignment operation first checks the account exists; the existing cases
        // all target a real account.
        lenient().when(accountRoleAssignmentRepository.accountExists(any())).thenReturn(true);
    }

    /** FU-T89-1 (2026-12-24): assigning a role to an unknown account was a 500 - the audit row's
     * foreign key to accounts failed - while listing answered 200 and removing 204. Each is now
     * "account not found", and nothing is written. */
    @Test
    void everyAssignmentOperationOnAnUnknownAccountIsNotFoundAndWritesNothing() {
        UUID unknown = UUID.randomUUID();
        when(accountRoleAssignmentRepository.accountExists(unknown)).thenReturn(false);

        for (org.assertj.core.api.ThrowableAssert.ThrowingCallable call : java.util.List.<org.assertj.core.api.ThrowableAssert.ThrowingCallable>of(
                () -> service.assignRole(unknown, "COMPLIANCE", ADMIN_UUID),
                () -> service.removeRole(unknown, "COMPLIANCE", ADMIN_UUID),
                () -> service.assignRoleTemplate(unknown, "ANY", ADMIN_UUID),
                () -> service.removeRoleTemplate(unknown, "ANY", ADMIN_UUID),
                () -> service.effectiveRolesOfAccount(unknown))) {
            assertThatThrownBy(call).isInstanceOf(RoleTargetAccountNotFoundException.class);
        }
        verify(accountRoleAssignmentRepository, never()).save(any());
        verify(accountRoleTemplateAssignmentRepository, never()).save(any());
        verify(auditService, never()).record(any());
    }

    @Test
    void createRoleRejectsKnownDuplicate() {
        when(roleRepository.existsByName("MERCHANT")).thenReturn(true);

        assertThatThrownBy(() -> service.createRole(new CreateRoleRequest("MERCHANT", "desc")))
                .isInstanceOf(DuplicateRoleException.class);

        verify(roleRepository, never()).saveAndFlush(any());
    }

    @Test
    void createRoleMapsConstraintRaceToDuplicate() {
        when(roleRepository.existsByName("MERCHANT")).thenReturn(false);
        when(roleRepository.saveAndFlush(any())).thenThrow(new DataIntegrityViolationException("uq"));

        assertThatThrownBy(() -> service.createRole(new CreateRoleRequest("MERCHANT", "desc")))
                .isInstanceOf(DuplicateRoleException.class);
    }

    @Test
    void createRoleReturnsView() {
        when(roleRepository.existsByName("MERCHANT")).thenReturn(false);
        when(roleRepository.saveAndFlush(any()))
                .thenAnswer(inv -> inv.getArgument(0));

        RoleResponse response = service.createRole(new CreateRoleRequest("MERCHANT", "desc"));

        assertThat(response.name()).isEqualTo("MERCHANT");
        assertThat(response.description()).isEqualTo("desc");
    }

    @Test
    void createRoleTemplateExpandsNamesToRolesAndSucceeds() {
        Role merchant = Role.create("MERCHANT", null);
        Role user = Role.create("USER", null);
        when(roleTemplateRepository.existsByName("power-merchant")).thenReturn(false);
        when(roleRepository.findByNameIn(Set.of("MERCHANT", "USER")))
                .thenReturn(List.of(merchant, user));
        when(roleTemplateRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));

        RoleTemplateResponse response = service.createRoleTemplate(
                new CreateRoleTemplateRequest("power-merchant", "desc", Set.of("MERCHANT", "USER")));

        assertThat(response.name()).isEqualTo("power-merchant");
        assertThat(response.roleNames()).containsExactlyInAnyOrder("MERCHANT", "USER");
    }

    @Test
    void createRoleTemplateRejectsUnknownRoleName() {
        when(roleTemplateRepository.existsByName("bad-template")).thenReturn(false);
        when(roleRepository.findByNameIn(Set.of("GHOST"))).thenReturn(List.of());

        assertThatThrownBy(() -> service.createRoleTemplate(
                new CreateRoleTemplateRequest("bad-template", "desc", Set.of("GHOST"))))
                .isInstanceOf(RoleNotFoundException.class);

        verify(roleTemplateRepository, never()).saveAndFlush(any());
    }

    @Test
    void assignRoleIsIdempotentWhenAlreadyAssignedAndDoesNotAudit() {
        Role role = roleWithId(1L, "MERCHANT");
        when(roleRepository.findByName("MERCHANT")).thenReturn(Optional.of(role));
        when(accountRoleAssignmentRepository.existsByIdAccountUuidAndIdRoleId(ACCOUNT_UUID, 1L))
                .thenReturn(true);

        service.assignRole(ACCOUNT_UUID, "MERCHANT", ADMIN_UUID);

        verify(accountRoleAssignmentRepository, never()).save(any());
        verify(auditService, never()).record(any());
    }

    @Test
    void assignRoleSavesNewAssignmentAndAuditsWithActor() {
        Role role = roleWithId(1L, "MERCHANT");
        when(roleRepository.findByName("MERCHANT")).thenReturn(Optional.of(role));
        when(accountRoleAssignmentRepository.existsByIdAccountUuidAndIdRoleId(ACCOUNT_UUID, 1L))
                .thenReturn(false);
        when(mfaService.hasConfirmedTotpEnrollment(ACCOUNT_UUID)).thenReturn(true);

        service.assignRole(ACCOUNT_UUID, "MERCHANT", ADMIN_UUID);

        verify(accountRoleAssignmentRepository).save(any());
        ArgumentCaptor<RecordAuditEventRequest> captor = ArgumentCaptor.forClass(RecordAuditEventRequest.class);
        verify(auditService).record(captor.capture());
        assertThat(captor.getValue().eventType()).isEqualTo("role.assigned");
        assertThat(captor.getValue().accountUuid()).isEqualTo(ACCOUNT_UUID);
        assertThat(captor.getValue().actorUuid()).isEqualTo(ADMIN_UUID);
        assertThat(captor.getValue().details()).containsEntry("name", "MERCHANT");
    }

    @Test
    void assignRoleRejectsUnknownRoleName() {
        when(roleRepository.findByName("GHOST")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.assignRole(ACCOUNT_UUID, "GHOST", ADMIN_UUID))
                .isInstanceOf(RoleNotFoundException.class);
    }

    // ===== D-031: MFA-gated role grants =====

    @Test
    void assignRoleRejectsMerchantWithoutConfirmedMfaAndDoesNotMutate() {
        Role role = roleWithId(1L, "MERCHANT");
        when(roleRepository.findByName("MERCHANT")).thenReturn(Optional.of(role));
        when(accountRoleAssignmentRepository.existsByIdAccountUuidAndIdRoleId(ACCOUNT_UUID, 1L))
                .thenReturn(false);
        when(mfaService.hasConfirmedTotpEnrollment(ACCOUNT_UUID)).thenReturn(false);

        assertThatThrownBy(() -> service.assignRole(ACCOUNT_UUID, "MERCHANT", ADMIN_UUID))
                .isInstanceOf(RoleRequiresConfirmedMfaException.class);

        verify(accountRoleAssignmentRepository, never()).save(any());
        verify(auditService, never()).record(any());
    }

    @Test
    void assignRoleRejectsAdminWithoutConfirmedMfa() {
        Role role = roleWithId(2L, "ADMIN");
        when(roleRepository.findByName("ADMIN")).thenReturn(Optional.of(role));
        when(accountRoleAssignmentRepository.existsByIdAccountUuidAndIdRoleId(ACCOUNT_UUID, 2L))
                .thenReturn(false);
        when(mfaService.hasConfirmedTotpEnrollment(ACCOUNT_UUID)).thenReturn(false);

        assertThatThrownBy(() -> service.assignRole(ACCOUNT_UUID, "ADMIN", ADMIN_UUID))
                .isInstanceOf(RoleRequiresConfirmedMfaException.class);
    }

    @Test // D-031's whole point: USER/COMPLIANCE are never gated, so an account can enroll
          // while holding one of these before ever being promoted to a gated role
    void assignRoleNeverChecksMfaForANonGatedRole() {
        Role role = roleWithId(3L, "USER");
        when(roleRepository.findByName("USER")).thenReturn(Optional.of(role));
        when(accountRoleAssignmentRepository.existsByIdAccountUuidAndIdRoleId(ACCOUNT_UUID, 3L))
                .thenReturn(false);

        service.assignRole(ACCOUNT_UUID, "USER", ADMIN_UUID);

        verify(mfaService, never()).hasConfirmedTotpEnrollment(any());
        verify(accountRoleAssignmentRepository).save(any());
    }

    @Test
    void assignRoleAllowsMerchantWhenConfirmedMfaExists() {
        Role role = roleWithId(1L, "MERCHANT");
        when(roleRepository.findByName("MERCHANT")).thenReturn(Optional.of(role));
        when(accountRoleAssignmentRepository.existsByIdAccountUuidAndIdRoleId(ACCOUNT_UUID, 1L))
                .thenReturn(false);
        when(mfaService.hasConfirmedTotpEnrollment(ACCOUNT_UUID)).thenReturn(true);

        service.assignRole(ACCOUNT_UUID, "MERCHANT", ADMIN_UUID);

        verify(accountRoleAssignmentRepository).save(any());
    }

    @Test // idempotent re-assignment never re-checks MFA - matches
          // assignRoleIsIdempotentWhenAlreadyAssignedAndDoesNotAudit's own established precedent,
          // and avoids retroactively locking out an account that lost its enrollment since
          // the role was originally (legitimately) granted
    void assignRoleIdempotentReassignmentNeverChecksMfa() {
        Role role = roleWithId(1L, "MERCHANT");
        when(roleRepository.findByName("MERCHANT")).thenReturn(Optional.of(role));
        when(accountRoleAssignmentRepository.existsByIdAccountUuidAndIdRoleId(ACCOUNT_UUID, 1L))
                .thenReturn(true);

        service.assignRole(ACCOUNT_UUID, "MERCHANT", ADMIN_UUID);

        verify(mfaService, never()).hasConfirmedTotpEnrollment(any());
    }

    @Test // a template is gated identically to a direct grant, or it would trivially bypass the
          // guard - createRoleTemplate places no restriction on which roles a template may bundle
    void assignRoleTemplateRejectsTemplateBundlingMerchantWithoutConfirmedMfa() {
        RoleTemplate template = RoleTemplate.create(
                "power-merchant", "desc", Set.of(roleWithId(1L, "MERCHANT"), roleWithId(3L, "USER")));
        setTemplateId(template, 10L);
        when(roleTemplateRepository.findByName("power-merchant")).thenReturn(Optional.of(template));
        when(accountRoleTemplateAssignmentRepository
                .existsByIdAccountUuidAndIdRoleTemplateId(ACCOUNT_UUID, 10L)).thenReturn(false);
        when(mfaService.hasConfirmedTotpEnrollment(ACCOUNT_UUID)).thenReturn(false);

        assertThatThrownBy(() -> service.assignRoleTemplate(ACCOUNT_UUID, "power-merchant", ADMIN_UUID))
                .isInstanceOf(RoleRequiresConfirmedMfaException.class);

        verify(accountRoleTemplateAssignmentRepository, never()).save(any());
    }

    @Test
    void assignRoleTemplateNeverChecksMfaWhenNoGatedRoleIsBundled() {
        RoleTemplate template = RoleTemplate.create(
                "support-tier", "desc", Set.of(roleWithId(3L, "USER"), roleWithId(4L, "COMPLIANCE")));
        setTemplateId(template, 11L);
        when(roleTemplateRepository.findByName("support-tier")).thenReturn(Optional.of(template));
        when(accountRoleTemplateAssignmentRepository
                .existsByIdAccountUuidAndIdRoleTemplateId(ACCOUNT_UUID, 11L)).thenReturn(false);

        service.assignRoleTemplate(ACCOUNT_UUID, "support-tier", ADMIN_UUID);

        verify(mfaService, never()).hasConfirmedTotpEnrollment(any());
        verify(accountRoleTemplateAssignmentRepository).save(any());
    }

    @Test
    void removeRoleDeletesAndAuditsWhenAssigned() {
        Role role = roleWithId(1L, "MERCHANT");
        when(roleRepository.findByName("MERCHANT")).thenReturn(Optional.of(role));
        when(accountRoleAssignmentRepository.existsByIdAccountUuidAndIdRoleId(ACCOUNT_UUID, 1L))
                .thenReturn(true);

        service.removeRole(ACCOUNT_UUID, "MERCHANT", ADMIN_UUID);

        verify(accountRoleAssignmentRepository).deleteByAccountUuidAndRoleId(ACCOUNT_UUID, 1L);
        ArgumentCaptor<RecordAuditEventRequest> captor = ArgumentCaptor.forClass(RecordAuditEventRequest.class);
        verify(auditService).record(captor.capture());
        assertThat(captor.getValue().eventType()).isEqualTo("role.removed");
    }

    @Test
    void removeRoleIsIdempotentWhenNotAssigned() {
        Role role = roleWithId(1L, "MERCHANT");
        when(roleRepository.findByName("MERCHANT")).thenReturn(Optional.of(role));
        when(accountRoleAssignmentRepository.existsByIdAccountUuidAndIdRoleId(ACCOUNT_UUID, 1L))
                .thenReturn(false);

        service.removeRole(ACCOUNT_UUID, "MERCHANT", ADMIN_UUID);

        verify(accountRoleAssignmentRepository, never()).deleteByAccountUuidAndRoleId(any(), any());
        verify(auditService, never()).record(any());
    }

    @Test
    void listRolesMapsAllRolesToResponses() {
        when(roleRepository.findAll()).thenReturn(List.of(
                roleWithId(1L, "USER"), roleWithId(2L, "ADMIN")));

        assertThat(service.listRoles())
                .extracting(RoleResponse::name)
                .containsExactlyInAnyOrder("USER", "ADMIN");
    }

    @Test
    void listRoleTemplatesMapsAllTemplatesToResponses() {
        RoleTemplate template = RoleTemplate.create("power-merchant", "desc", Set.of(roleWithId(1L, "MERCHANT")));
        when(roleTemplateRepository.findAll()).thenReturn(List.of(template));

        assertThat(service.listRoleTemplates())
                .extracting(RoleTemplateResponse::name)
                .containsExactly("power-merchant");
    }

    @Test
    void resolveEffectiveRolesUnionsDirectAndTemplateExpandedRoles() {
        when(roleRepository.findDirectRoleNamesForAccount(ACCOUNT_UUID))
                .thenReturn(Set.of("USER"));

        RoleTemplate template = RoleTemplate.create(
                "power-merchant", "desc",
                Set.of(roleWithId(2L, "MERCHANT"), roleWithId(3L, "COMPLIANCE")));
        when(roleTemplateRepository.findAssignedToAccount(ACCOUNT_UUID)).thenReturn(List.of(template));

        Set<String> effective = service.resolveEffectiveRoles(ACCOUNT_UUID);

        assertThat(effective).containsExactlyInAnyOrder("USER", "MERCHANT", "COMPLIANCE");
    }

    @Test
    void resolveEffectiveRolesIsEmptyWhenNothingAssigned() {
        when(roleRepository.findDirectRoleNamesForAccount(ACCOUNT_UUID)).thenReturn(Set.of());
        when(roleTemplateRepository.findAssignedToAccount(ACCOUNT_UUID)).thenReturn(List.of());

        assertThat(service.resolveEffectiveRoles(ACCOUNT_UUID)).isEmpty();
    }

    private static Role roleWithId(long id, String name) {
        Role role = Role.create(name, null);
        setId(role, id);
        return role;
    }

    private static void setId(Role role, long id) {
        try {
            var field = Role.class.getDeclaredField("id");
            field.setAccessible(true);
            field.set(role, id);
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }

    private static void setTemplateId(RoleTemplate template, long id) {
        try {
            var field = RoleTemplate.class.getDeclaredField("id");
            field.setAccessible(true);
            field.set(template, id);
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }
}
