package com.themistra.payment.common;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.InsufficientAuthenticationException;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.security.web.AuthenticationEntryPoint;

import static org.assertj.core.api.Assertions.assertThat;

/** FU-T104-1 (2026-12-24): fresh MERCHANT tokens were refused with 401 on POST for three minutes
 * and no service logged a line, so the cause could not be found afterwards. A refused bearer token
 * now logs why - never the token. */
@ExtendWith(OutputCaptureExtension.class)
class ProblemJsonEntryPointLoggingTest {

    private static final String TOKEN = "eyJhbGciOiJSUzI1NiJ9.SECRET-TOKEN-BODY.sig";

    private final AuthenticationEntryPoint entryPoint =
            new ResourceServerConfig().problemJsonAuthenticationEntryPoint(new ObjectMapper());

    @Test
    void aRefusedBearerTokenLogsTheMethodPathAndReasonButNotTheToken(CapturedOutput output) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/invoices");
        request.addHeader("Authorization", "Bearer " + TOKEN);
        MockHttpServletResponse response = new MockHttpServletResponse();

        entryPoint.commence(request, response, new InvalidBearerTokenException("Jwt expired at 2026-12-19T12:05:00Z"));

        assertThat(response.getStatus()).isEqualTo(401);
        assertThat(output.getOut()).contains("WARN").contains("POST /api/v1/invoices")
                .contains("Jwt expired at 2026-12-19T12:05:00Z")
                .doesNotContain("SECRET-TOKEN-BODY");
    }

    @Test
    void aRequestWithNoTokenLogsNothing(CapturedOutput output) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/invoices");
        MockHttpServletResponse response = new MockHttpServletResponse();

        entryPoint.commence(request, response, new InsufficientAuthenticationException("Full authentication is required"));

        assertThat(response.getStatus()).isEqualTo(401);
        assertThat(output.getOut()).doesNotContain("Full authentication is required");
    }
}
