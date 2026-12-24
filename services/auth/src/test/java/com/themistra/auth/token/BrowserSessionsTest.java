package com.themistra.auth.token;

import org.junit.jupiter.api.Test;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.session.MapSession;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.ArgumentMatchers.any;

class BrowserSessionsTest {

    @SuppressWarnings("unchecked")
    private final FindByIndexNameSessionRepository<MapSession> repository = mock(FindByIndexNameSessionRepository.class);

    private final BrowserSessions browserSessions = new BrowserSessions(repository);

    @Test
    void endsEverySessionOfThePrincipalAndCountsThem() {
        when(repository.findByPrincipalName("account-1")).thenReturn(Map.of("s1", new MapSession("s1"), "s2", new MapSession("s2")));

        assertThat(browserSessions.endAllFor("account-1")).isEqualTo(2);

        verify(repository).deleteById("s1");
        verify(repository).deleteById("s2");
    }

    @Test
    void anAccountWithNoSessionEndsNothing() {
        when(repository.findByPrincipalName("account-1")).thenReturn(Map.of());

        assertThat(browserSessions.endAllFor("account-1")).isZero();

        verify(repository, never()).deleteById(any());
    }
}
