package com.themistra.auth.authz;

import com.themistra.auth.TestcontainersConfiguration;
import com.themistra.auth.account.AccountNotFoundException;
import com.themistra.auth.account.AccountService;
import com.themistra.auth.account.dto.AccountResponse;
import com.themistra.auth.account.dto.RegisterAccountRequest;
import com.themistra.auth.authz.dto.MerchantRequestResponse;
import com.themistra.auth.authz.dto.PendingMerchantRequestResponse;
import com.themistra.auth.mfa.MfaService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.security.GeneralSecurityException;
import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** 2026-12-24 (owner): a user asks for merchant access in the app; an admin finds them by email and
 * approves or declines. Approval goes through RoleService.assignRole, so D-031's "MERCHANT needs a
 * confirmed TOTP enrollment" still holds. Real Postgres (V10). */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
class MerchantRequestIntegrationTest {

    private static final String PASSWORD = "correct-horse-battery";

    @Autowired private MerchantRequestService merchantRequests;
    @Autowired private AccountService accountService;
    @Autowired private RoleService roleService;
    @Autowired private MfaService mfaService;

    private UUID activeAccount(String email) {
        AccountResponse registered = accountService.register(new RegisterAccountRequest(email, PASSWORD));
        accountService.activateEmail(registered.accountUuid(), registered.accountUuid());
        return registered.accountUuid();
    }

    private void confirmTotp(UUID accountUuid) {
        MfaService.BeginEnrollResult begun = mfaService.beginEnroll(accountUuid);
        mfaService.confirm(accountUuid, code(begun.secret(), Instant.now()));
    }

    private static String unique(String prefix) {
        return prefix + "-" + UUID.randomUUID() + "@example.com";
    }

    @Test
    void aRequestIsPendingAndListedWithTheEmailAndAskingTwiceKeepsOne() {
        String email = unique("asks");
        UUID account = activeAccount(email);
        assertThat(merchantRequests.statusOf(account)).isEmpty();

        MerchantRequestResponse first = merchantRequests.request(account);
        MerchantRequestResponse again = merchantRequests.request(account);

        assertThat(first.status()).isEqualTo("PENDING");
        assertThat(again.requestedAt()).isEqualTo(first.requestedAt());
        assertThat(merchantRequests.statusOf(account)).contains(first);
        assertThat(merchantRequests.pending()).filteredOn(p -> p.accountUuid().equals(account))
                .containsExactly(new PendingMerchantRequestResponse(account, email, first.requestedAt()));
    }

    @Test
    void approvalNeedsTwoStepSignInAndThenGrantsMerchant() {
        UUID admin = activeAccount(unique("admin"));
        UUID account = activeAccount(unique("approved"));
        merchantRequests.request(account);

        assertThatThrownBy(() -> merchantRequests.approve(account, admin))
                .isInstanceOf(RoleRequiresConfirmedMfaException.class);
        assertThat(merchantRequests.statusOf(account)).get().extracting(MerchantRequestResponse::status).isEqualTo("PENDING");
        assertThat(roleService.resolveEffectiveRoles(account)).doesNotContain("MERCHANT");

        confirmTotp(account);
        MerchantRequestResponse approved = merchantRequests.approve(account, admin);

        assertThat(approved.status()).isEqualTo("APPROVED");
        assertThat(approved.decidedAt()).isNotNull();
        assertThat(roleService.resolveEffectiveRoles(account)).contains("MERCHANT");
        assertThat(merchantRequests.pending()).noneMatch(p -> p.accountUuid().equals(account));
    }

    @Test
    void aDeclinedRequestLeavesTheRolesAloneAndCanBeMadeAgain() {
        UUID admin = activeAccount(unique("admin"));
        UUID account = activeAccount(unique("declined"));
        merchantRequests.request(account);

        assertThat(merchantRequests.decline(account, admin).status()).isEqualTo("DECLINED");
        assertThat(roleService.resolveEffectiveRoles(account)).doesNotContain("MERCHANT");
        assertThat(merchantRequests.pending()).noneMatch(p -> p.accountUuid().equals(account));

        assertThat(merchantRequests.request(account).status()).isEqualTo("PENDING");
        assertThat(merchantRequests.statusOf(account)).get().extracting(MerchantRequestResponse::decidedAt).isNull();
    }

    @Test
    void aMerchantCannotAskAndOnlyAPendingRequestCanBeDecided() {
        UUID admin = activeAccount(unique("admin"));
        UUID merchant = activeAccount(unique("merchant"));
        confirmTotp(merchant);
        roleService.assignRole(merchant, "MERCHANT", admin);

        assertThatThrownBy(() -> merchantRequests.request(merchant)).isInstanceOf(AlreadyMerchantException.class);

        UUID nobody = activeAccount(unique("never-asked"));
        assertThatThrownBy(() -> merchantRequests.approve(nobody, admin)).isInstanceOf(MerchantRequestNotFoundException.class);
        assertThatThrownBy(() -> merchantRequests.decline(nobody, admin)).isInstanceOf(MerchantRequestNotFoundException.class);

        UUID decided = activeAccount(unique("decided"));
        merchantRequests.request(decided);
        merchantRequests.decline(decided, admin);
        assertThatThrownBy(() -> merchantRequests.approve(decided, admin)).isInstanceOf(MerchantRequestNotFoundException.class);
    }

    @Test
    void anAdminFindsAnAccountByEmailWhateverItsCaseAndSpacing() {
        String email = unique("found");
        UUID account = activeAccount(email);

        assertThat(accountService.getByEmail("  " + email.toUpperCase() + " ").accountUuid()).isEqualTo(account);
        assertThatThrownBy(() -> accountService.getByEmail(unique("nobody"))).isInstanceOf(AccountNotFoundException.class);
    }

    private static String code(byte[] secret, Instant now) {
        long counter = Math.floorDiv(now.getEpochSecond(), 30);
        byte[] counterBytes = new byte[8];
        for (int i = 7; i >= 0; i--) {
            counterBytes[i] = (byte) (counter & 0xFF);
            counter >>= 8;
        }
        try {
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(secret, "HmacSHA1"));
            byte[] hash = mac.doFinal(counterBytes);
            int offset = hash[hash.length - 1] & 0x0F;
            int binary = ((hash[offset] & 0x7F) << 24) | ((hash[offset + 1] & 0xFF) << 16)
                    | ((hash[offset + 2] & 0xFF) << 8) | (hash[offset + 3] & 0xFF);
            return String.format("%06d", binary % 1_000_000);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
