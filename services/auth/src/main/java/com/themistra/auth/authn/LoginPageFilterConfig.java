package com.themistra.auth.authn;

import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Declares {@link LoginPageFilter} and disables Boot's automatic servlet registration of it, as
 * {@code RateLimitFilterConfig} does (T31): it must run only inside the application chain, after the
 * CSRF filter. Registered globally, it would answer {@code GET /login} before that filter, with no
 * token on the page, and every sign-in would be refused.
 */
@Configuration
public class LoginPageFilterConfig {

    @Bean
    public LoginPageFilter loginPageFilter() {
        return new LoginPageFilter();
    }

    @Bean
    public FilterRegistrationBean<LoginPageFilter> preventLoginPageAutoRegistration(LoginPageFilter loginPageFilter) {
        FilterRegistrationBean<LoginPageFilter> registration = new FilterRegistrationBean<>(loginPageFilter);
        registration.setEnabled(false);
        return registration;
    }
}
