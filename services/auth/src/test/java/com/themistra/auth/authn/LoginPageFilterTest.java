package com.themistra.auth.authn;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.DefaultCsrfToken;

/** Frontend T134 (T27 OQ1): the SAS-hosted sign-in page, on its own. Integration: SasLoginIntegrationTest. */
class LoginPageFilterTest {

    private final LoginPageFilter filter = new LoginPageFilter();

    private record Served(MockHttpServletResponse response, boolean passedOn) {
    }

    private Served serve(String method, String uri, String query, CsrfToken csrf) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest(method, uri);
        if (query != null) {
            request.setQueryString(query);
            request.addParameter(query.split("=")[0], query.contains("=") ? query.split("=", 2)[1] : "");
        }
        if (csrf != null) {
            request.setAttribute(CsrfToken.class.getName(), csrf);
        }
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();
        filter.doFilter(request, response, chain);
        return new Served(response, chain.getRequest() != null);
    }

    private static List<String> inputNames(String html) {
        List<String> names = new ArrayList<>();
        Matcher input = Pattern.compile("<input\\b[^>]*>").matcher(html);
        while (input.find()) {
            Matcher name = Pattern.compile("\\bname=\"([^\"]+)\"").matcher(input.group());
            if (name.find()) {
                names.add(name.group(1));
            }
        }
        return names;
    }

    private static final CsrfToken CSRF = new DefaultCsrfToken("X-CSRF-TOKEN", "_csrf", "token-value");

    @Test
    void getLoginServesThePageWithTheCodeFieldAndTheCsrfToken() throws Exception {
        Served served = serve("GET", "/login", null, CSRF);

        assertThat(served.passedOn()).isFalse();
        assertThat(served.response().getStatus()).isEqualTo(200);
        assertThat(served.response().getContentType()).startsWith("text/html");
        String page = served.response().getContentAsString();
        assertThat(inputNames(page)).containsExactly("username", "password", "mfaCode", "_csrf");
        assertThat(page).contains("<form method=\"post\" action=\"/login\">")
                .contains("name=\"_csrf\" value=\"token-value\"")
                .contains("<label for=\"mfaCode\">")
                .doesNotContain("role=\"alert\"").doesNotContain("role=\"status\"");
        // The code field is optional: an account without an enrollment leaves it empty.
        assertThat(page).containsPattern("<input id=\"mfaCode\"[^>]*>")
                .doesNotContainPattern("<input id=\"mfaCode\"[^>]*\\brequired\\b");
    }

    @Test
    void afterAFailureThePageSaysOneSentenceWhateverFailed() throws Exception {
        String page = serve("GET", "/login", "error", CSRF).response().getContentAsString();

        assertThat(page).contains("<p role=\"alert\">Sign-in failed. Check your email, password and code, and try again.</p>");
        assertThat(inputNames(page)).containsExactly("username", "password", "mfaCode", "_csrf");
    }

    /** 2026-12-24: a visitor with no account, or no password, had no way off this page. The links
     * point at the SPA's own screens on the single origin, outside the form, so they submit nothing. */
    @Test
    void thePageLinksToRegistrationAndPasswordResetOutsideTheForm() throws Exception {
        String page = serve("GET", "/login", null, CSRF).response().getContentAsString();

        assertThat(page).contains("<a href=\"/app/register\">Create an account</a>")
                .contains("<a href=\"/app/reset/request\">Forgot your password?</a>");
        assertThat(page.indexOf("/app/register")).isGreaterThan(page.indexOf("</form>"));
        assertThat(inputNames(page)).containsExactly("username", "password", "mfaCode", "_csrf");
    }

    @Test
    void afterSigningOutThePageSaysSo() throws Exception {
        String page = serve("GET", "/login", "logout", CSRF).response().getContentAsString();

        assertThat(page).contains("<p role=\"status\">You have been signed out.</p>").doesNotContain("role=\"alert\"");
    }

    @Test
    void theCsrfTokenIsEscaped() throws Exception {
        String page = serve("GET", "/login", null, new DefaultCsrfToken("X", "_csrf", "a\"><script>x</script>&"))
                .response().getContentAsString();

        assertThat(page).contains("value=\"a&quot;&gt;&lt;script&gt;x&lt;/script&gt;&amp;\"").doesNotContain("<script>");
    }

    @Test
    void withoutACsrfTokenNoHiddenFieldIsInvented() throws Exception {
        assertThat(inputNames(serve("GET", "/login", null, null).response().getContentAsString()))
                .containsExactly("username", "password", "mfaCode");
    }

    @Test
    void everyOtherRequestPassesOnUntouched() throws Exception {
        for (String[] request : new String[][] {{"POST", "/login"}, {"GET", "/login/other"}, {"GET", "/oauth2/authorize"}, {"HEAD", "/login"}}) {
            Served served = serve(request[0], request[1], null, CSRF);
            assertThat(served.passedOn()).as(String.join(" ", request)).isTrue();
            assertThat(served.response().getContentAsString()).as(String.join(" ", request)).isEmpty();
        }
    }
}
