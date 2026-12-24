package com.themistra.auth.token;

import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.session.Session;
import org.springframework.stereotype.Component;

import java.util.Set;

/**
 * D-032 (2026-12-24): ends an account's browser sign-in sessions - the SAS session behind the
 * httpOnly cookie that lets {@code /oauth2/authorize} sign a browser in again without a password.
 * A {@code checky-spa} login has no refresh-token family, so revoking families alone ended nothing
 * for a browser. Spring Session JDBC (V9) stores these sessions indexed by principal name, which is
 * the account UUID ({@code AccountUserDetailsService}).
 */
@Component
public class BrowserSessions {

    private final FindByIndexNameSessionRepository<? extends Session> sessions;

    public BrowserSessions(FindByIndexNameSessionRepository<? extends Session> sessions) {
        this.sessions = sessions;
    }

    /** Deletes every session of the principal, on every device; returns how many there were. */
    public int endAllFor(String principalName) {
        Set<String> ids = sessions.findByPrincipalName(principalName).keySet();
        ids.forEach(sessions::deleteById);
        return ids.size();
    }
}
