package com.themistra.auth.token;

import com.themistra.auth.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.session.Session;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** D-032 (2026-12-24), against real Postgres: the SAS sign-in session is stored by Spring Session
 * JDBC (V9), indexed by principal (the account UUID), and revoke-all ends exactly that account's
 * sessions - another account's survive. */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
class BrowserSessionsEndOnRevokeAllIntegrationTest {

    @Autowired
    private FindByIndexNameSessionRepository<? extends Session> sessions;

    @Autowired
    private SessionService sessionService;

    @SuppressWarnings({"unchecked", "rawtypes"})
    private String signedInSessionFor(UUID accountUuid) {
        FindByIndexNameSessionRepository repository = sessions;
        Session session = repository.createSession();
        session.setAttribute(FindByIndexNameSessionRepository.PRINCIPAL_NAME_INDEX_NAME, accountUuid.toString());
        repository.save(session);
        return session.getId();
    }

    @Test
    void revokeAllEndsEveryBrowserSessionOfTheAccountAndNoOtherAccounts() {
        UUID target = UUID.randomUUID();
        UUID bystander = UUID.randomUUID();
        String first = signedInSessionFor(target);
        String second = signedInSessionFor(target);
        String other = signedInSessionFor(bystander);
        assertThat(sessions.findByPrincipalName(target.toString())).containsOnlyKeys(first, second);

        sessionService.revokeAll(target);

        assertThat(sessions.findByPrincipalName(target.toString())).isEmpty();
        assertThat(sessions.findById(first)).isNull();
        assertThat(sessions.findByPrincipalName(bystander.toString())).containsOnlyKeys(other);
    }
}
