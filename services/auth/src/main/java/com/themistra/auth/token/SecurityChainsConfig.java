package com.themistra.auth.token;

import com.themistra.auth.authn.LoginFailureHandler;
import com.themistra.auth.authn.LoginPageFilter;
import com.themistra.auth.authn.LoginSuccessHandler;
import com.themistra.auth.authn.TotpAuthenticationDetailsSource;
import com.themistra.auth.authn.TotpAuthenticationProvider;
import com.themistra.auth.common.PublicEndpoints;
import com.themistra.auth.ratelimit.RateLimitFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.oauth2.server.authorization.config.annotation.web.configurers.OAuth2AuthorizationServerConfigurer;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.security.web.authentication.LoginUrlAuthenticationEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.authentication.ui.DefaultLoginPageGeneratingFilter;
import org.springframework.security.web.session.DisableEncodeUrlFilter;
import org.springframework.security.web.util.matcher.MediaTypeRequestMatcher;

/**
 * Two filter chains (target-design §5):
 *
 * 1. SAS protocol chain — /oauth2/*, /.well-known/*, /userinfo, OIDC enabled. Browser flows
 *    without a session are sent to /login; the MFA step (D-014) plugs into this chain's
 *    authentication in a later stage.
 * 2. Application chain — the CI-enforced public list (PublicEndpoints), then JWT-authenticated
 *    APIs (this service is a resource server for its own management endpoints) with the
 *    {@code roles} claim mapped to ROLE_* authorities so method security means something.
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityChainsConfig {

    @Bean
    @Order(1)
    public SecurityFilterChain authorizationServerChain(
            HttpSecurity http, RateLimitFilter rateLimitFilter) throws Exception {
        OAuth2AuthorizationServerConfigurer authorizationServer =
                OAuth2AuthorizationServerConfigurer.authorizationServer();

        http
                .securityMatcher(authorizationServer.getEndpointsMatcher())
                .with(authorizationServer, server -> server.oidc(Customizer.withDefaults()))
                .authorizeHttpRequests(auth -> auth.anyRequest().authenticated())
                .exceptionHandling(ex -> ex.defaultAuthenticationEntryPointFor(
                        new LoginUrlAuthenticationEntryPoint("/login"),
                        new MediaTypeRequestMatcher(MediaType.TEXT_HTML)))
                // T31, R41/D4: runs before SAS processes the /oauth2/token grant at all, so an
                // exhausted refresh-token bucket never reaches token validation/rotation work.
                .addFilterBefore(rateLimitFilter, DisableEncodeUrlFilter.class);

        return http.build();
    }

    @Bean
    @Order(2)
    public SecurityFilterChain applicationChain(
            HttpSecurity http, JwtAuthenticationConverter jwtAuthenticationConverter,
            LoginFailureHandler loginFailureHandler, LoginSuccessHandler loginSuccessHandler,
            TotpAuthenticationProvider totpAuthenticationProvider,
            TotpAuthenticationDetailsSource totpAuthenticationDetailsSource,
            RateLimitFilter rateLimitFilter, LoginPageFilter loginPageFilter) throws Exception {
        http
                .authorizeHttpRequests(auth -> {
                    auth.requestMatchers(PublicEndpoints.PATTERNS).permitAll();
                    PublicEndpoints.METHOD_SCOPED.forEach(
                            m -> auth.requestMatchers(m.method(), m.pattern()).permitAll());
                    auth.anyRequest().authenticated();
                })
                // APIs are bearer-authenticated and stateless; CSRF protects only the
                // session-backed login/authorize pages. Bearer requests are exempt through the
                // resource-server configurer. The anonymous public endpoints are exempt here
                // (frontend start, 2026-10-21): each one is authorized by what its body carries
                // (a new account's details, a one-time token, an email, or an API key), never by
                // the session cookie, so there is nothing for a forged request to ride on. Before
                // this, the exemption named /api/**, a prefix this service does not serve, and the
                // SPA's registration, verification and reset calls were all refused (a caller with
                // no page to scrape has no way to obtain a CSRF token).
                .csrf(csrf -> csrf.ignoringRequestMatchers(publicEndpointMatchers()))
                .oauth2ResourceServer(rs -> rs.jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter)))
                // Registering a provider directly on HttpSecurity (rather than relying on the
                // global AuthenticationManager AuthenticationConfiguration would otherwise build
                // from every UserDetailsService/AuthenticationProvider bean in the context) scopes
                // this chain's AuthenticationManager to exactly this provider (task 20, D-014):
                // password and the conditional TOTP/recovery-code step are verified together, in
                // one request, by TotpAuthenticationProvider — it must be the *only* provider this
                // filter's manager can reach, or a co-existing DaoAuthenticationProvider could
                // authenticate password alone and skip MFA. The resource-server JWT filter above
                // uses its own dedicated manager and is unaffected by this local registration.
                .authenticationProvider(totpAuthenticationProvider)
                .formLogin(form -> form
                        .authenticationDetailsSource(totpAuthenticationDetailsSource)
                        .failureHandler(loginFailureHandler)
                        .successHandler(loginSuccessHandler))
                // T31, R41/D4: runs before UsernamePasswordAuthenticationFilter, i.e. before any
                // password/TOTP verification work for /login, and well before the
                // password-reset controller method for the same reason.
                .addFilterBefore(rateLimitFilter, UsernamePasswordAuthenticationFilter.class)
                // Serves GET /login with the optional mfaCode field, where the generated page would
                // (after CsrfFilter, so its token is present); the generated page is never reached.
                .addFilterBefore(loginPageFilter, DefaultLoginPageGeneratingFilter.class);

        return http.build();
    }

    private static RequestMatcher[] publicEndpointMatchers() {
        return PublicEndpoints.METHOD_SCOPED.stream()
                .map(m -> PathPatternRequestMatcher.withDefaults().matcher(m.method(), m.pattern()))
                .toArray(RequestMatcher[]::new);
    }

    @Bean
    public JwtAuthenticationConverter jwtAuthenticationConverter(
            JwtRoleAuthoritiesConverter rolesConverter) {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(rolesConverter);
        return converter;
    }
}
