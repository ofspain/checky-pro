package com.themistra.auth.authn;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.http.MediaType;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Serves {@code GET /login}: the SAS-hosted sign-in page (frontend L2), with an optional code field.
 *
 * <p>Spring Security's generated page offers {@code username} and {@code password} only, while
 * {@link TotpAuthenticationDetailsSource} reads {@code mfaCode} from the same POST (task 20's
 * single-request MFA, O4). A browser therefore had nowhere to type the code: every account with a
 * confirmed TOTP enrollment, and so every MERCHANT and ADMIN (R24), could not sign in. Raised as
 * frontend T27's OQ1 (2026-10-29); measured again in frontend T134 Phase 0; fixed on the owner's
 * decision of 2026-12-22. O4 allowed "a minimal custom ... template"; this writes the page itself, so
 * no template engine is added.
 *
 * <p>It runs where the generated page would ({@code SecurityChainsConfig}), after the CSRF filter, and
 * answers {@code GET /login} only: authorization, the POST, the failure and success handlers and the
 * rate limit are untouched. The field is optional: an account without an enrollment ignores it
 * ({@code TotpAuthenticationProvider}). Whatever failed, {@code ?error} shows one sentence, so the page
 * says nothing about which part was wrong (R21: indistinguishable from bad credentials).
 *
 * <p>Declared in {@link LoginPageFilterConfig}, which keeps it out of the servlet container's own filters.
 */
public class LoginPageFilter extends OncePerRequestFilter {

    static final String PATH = "/login";

    // The SPA's registration and reset screens, on the same single origin as this page (the edge
    // serves both; the email links use the same /app paths).

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !"GET".equals(request.getMethod()) || !PATH.equals(request.getRequestURI());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws IOException {
        CsrfToken csrf = (CsrfToken) request.getAttribute(CsrfToken.class.getName());
        String notice = request.getParameter("error") != null
                ? "<p role=\"alert\">Sign-in failed. Check your email, password and code, and try again.</p>"
                : request.getParameter("logout") != null ? "<p role=\"status\">You have been signed out.</p>" : "";
        String csrfInput = csrf == null ? ""
                : "<input type=\"hidden\" name=\"" + escape(csrf.getParameterName()) + "\" value=\""
                        + escape(csrf.getToken()) + "\">";
        String page = """
                <!DOCTYPE html>
                <html lang="en">
                <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <title>Sign in</title>
                </head>
                <body>
                <main>
                <h1>Sign in</h1>
                %s
                <form method="post" action="/login">
                <p><label for="username">Email</label><br>
                <input id="username" name="username" type="email" autocomplete="username" required autofocus></p>
                <p><label for="password">Password</label><br>
                <input id="password" name="password" type="password" autocomplete="current-password" required></p>
                <p><label for="mfaCode">Authentication or recovery code</label><br>
                <input id="mfaCode" name="mfaCode" type="text" autocomplete="one-time-code" aria-describedby="mfaCode-hint"><br>
                <span id="mfaCode-hint">Only if you have set up two-step sign-in.</span></p>
                %s
                <p><button type="submit">Sign in</button></p>
                </form>
                <p><a href="/app/register">Create an account</a></p>
                <p><a href="/app/reset/request">Forgot your password?</a></p>
                </main>
                </body>
                </html>
                """.formatted(notice, csrfInput);
        response.setStatus(HttpServletResponse.SC_OK);
        response.setContentType(MediaType.TEXT_HTML_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write(page);
    }

    static String escape(String value) {
        StringBuilder out = new StringBuilder(value.length());
        for (char c : value.toCharArray()) {
            switch (c) {
                case '&' -> out.append("&amp;");
                case '<' -> out.append("&lt;");
                case '>' -> out.append("&gt;");
                case '"' -> out.append("&quot;");
                case '\'' -> out.append("&#39;");
                default -> out.append(c);
            }
        }
        return out.toString();
    }
}
