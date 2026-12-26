package com.themistra.auth.authz;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.themistra.auth.TestcontainersConfiguration;
import com.themistra.auth.account.AccountService;
import com.themistra.auth.account.dto.AccountResponse;
import com.themistra.auth.account.dto.RegisterAccountRequest;
import com.themistra.auth.apikey.ApiKeyTokenIssuer;
import com.themistra.auth.mfa.MfaService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.security.GeneralSecurityException;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** 2026-12-24 (owner): the merchant-request and email-search endpoints over real HTTP - who may call
 * each, and what each answers. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class MerchantRequestHttpIntegrationTest {

    private static final String PASSWORD = "correct-horse-battery-staple-42";

    @LocalServerPort private int port;
    @Autowired private TestRestTemplate restTemplate;
    @Autowired private AccountService accountService;
    @Autowired private RoleService roleService;
    @Autowired private MfaService mfaService;
    @Autowired private ApiKeyTokenIssuer apiKeyTokenIssuer;
    @Autowired private ObjectMapper objectMapper;

    @Test
    void aUserAsksAndSeesTheirOwnRequest() throws Exception {
        String user = bearerFor(activeAccount("asker").accountUuid());

        assertThat(call(user, HttpMethod.GET, "/accounts/me/merchant-request").getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        ResponseEntity<String> asked = call(user, HttpMethod.POST, "/accounts/me/merchant-request");
        assertThat(asked.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(json(asked).get("status").asText()).isEqualTo("PENDING");
        ResponseEntity<String> seen = call(user, HttpMethod.GET, "/accounts/me/merchant-request");
        assertThat(json(seen).get("status").asText()).isEqualTo("PENDING");
        assertThat(json(seen).get("requestedAt").asText()).isEqualTo(json(asked).get("requestedAt").asText());
    }

    @Test
    void aNonAdminIsRefusedEveryAdminEndpoint() {
        AccountResponse plain = activeAccount("plain");
        String bearer = bearerFor(plain.accountUuid());

        assertThat(call(bearer, HttpMethod.GET, "/admin/merchant-requests").getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(call(bearer, HttpMethod.POST, "/admin/merchant-requests/" + plain.accountUuid() + "/approve").getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(call(bearer, HttpMethod.POST, "/admin/merchant-requests/" + plain.accountUuid() + "/decline").getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(call(bearer, HttpMethod.GET, "/admin/accounts?email=" + plain.email()).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(roleService.resolveEffectiveRoles(plain.accountUuid())).doesNotContain("MERCHANT");
    }

    @Test
    void anAdminFindsTheAskerByEmailListsTheRequestAndApprovesIt() throws Exception {
        String admin = adminBearer();
        AccountResponse asker = activeAccount("approved");
        call(bearerFor(asker.accountUuid()), HttpMethod.POST, "/accounts/me/merchant-request");

        ResponseEntity<String> found = call(admin, HttpMethod.GET, "/admin/accounts?email=" + asker.email().toUpperCase());
        assertThat(found.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(json(found).get("accountUuid").asText()).isEqualTo(asker.accountUuid().toString());
        assertThat(call(admin, HttpMethod.GET, "/admin/accounts?email=nobody-" + UUID.randomUUID() + "@example.com")
                .getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);

        JsonNode pending = json(call(admin, HttpMethod.GET, "/admin/merchant-requests"));
        assertThat(pending.findValuesAsText("email")).contains(asker.email());

        ResponseEntity<String> refused = call(admin, HttpMethod.POST, "/admin/merchant-requests/" + asker.accountUuid() + "/approve");
        assertThat(refused.getStatusCode()).as("MERCHANT needs two-step sign-in first (D-031)").isEqualTo(HttpStatus.CONFLICT);

        mfaConfirm(asker.accountUuid());
        ResponseEntity<String> approved = call(admin, HttpMethod.POST, "/admin/merchant-requests/" + asker.accountUuid() + "/approve");
        assertThat(approved.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(json(approved).get("status").asText()).isEqualTo("APPROVED");
        assertThat(roleService.resolveEffectiveRoles(asker.accountUuid())).contains("MERCHANT");

        ResponseEntity<String> mine = call(bearerFor(asker.accountUuid()), HttpMethod.POST, "/accounts/me/merchant-request");
        assertThat(mine.getStatusCode()).as("a merchant has nothing to ask for").isEqualTo(HttpStatus.CONFLICT);
        assertThat(call(admin, HttpMethod.POST, "/admin/merchant-requests/" + UUID.randomUUID() + "/decline").getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
    }

    private ResponseEntity<String> call(String bearer, HttpMethod method, String path) {
        HttpHeaders headers = new HttpHeaders();
        headers.set(HttpHeaders.AUTHORIZATION, "Bearer " + bearer);
        return restTemplate.exchange("http://localhost:" + port + path, method, new HttpEntity<>(headers), String.class);
    }

    private JsonNode json(ResponseEntity<String> response) throws Exception {
        return objectMapper.readTree(response.getBody());
    }

    private AccountResponse activeAccount(String label) {
        AccountResponse registered = accountService.register(new RegisterAccountRequest(
                "merchant-request-" + label + "-" + UUID.randomUUID() + "@example.com", PASSWORD));
        accountService.activateEmail(registered.accountUuid(), registered.accountUuid());
        return registered;
    }

    private String adminBearer() {
        UUID admin = activeAccount("admin").accountUuid();
        mfaConfirm(admin);
        roleService.assignRole(admin, "ADMIN", null);
        return bearerFor(admin);
    }

    private String bearerFor(UUID accountUuid) {
        return apiKeyTokenIssuer.issue(accountUuid, List.of()).accessToken();
    }

    private void mfaConfirm(UUID accountUuid) {
        MfaService.BeginEnrollResult begun = mfaService.beginEnroll(accountUuid);
        mfaService.confirm(accountUuid, totp(begun.secret(), Instant.now()));
    }

    private static String totp(byte[] secret, Instant at) {
        try {
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(secret, "HmacSHA1"));
            byte[] hash = mac.doFinal(ByteBuffer.allocate(8).putLong(at.getEpochSecond() / 30).array());
            int offset = hash[hash.length - 1] & 0x0f;
            int binary = ((hash[offset] & 0x7f) << 24) | ((hash[offset + 1] & 0xff) << 16)
                    | ((hash[offset + 2] & 0xff) << 8) | (hash[offset + 3] & 0xff);
            return String.format("%06d", binary % 1_000_000);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
