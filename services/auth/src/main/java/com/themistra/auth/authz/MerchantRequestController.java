package com.themistra.auth.authz;

import com.themistra.auth.authz.dto.MerchantRequestResponse;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/** The caller's own merchant request (2026-12-24, owner). */
@RestController
@RequestMapping("/accounts/me/merchant-request")
public class MerchantRequestController {

    private final MerchantRequestService merchantRequests;

    public MerchantRequestController(MerchantRequestService merchantRequests) {
        this.merchantRequests = merchantRequests;
    }

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public MerchantRequestResponse mine(Authentication authentication) {
        return merchantRequests.statusOf(caller(authentication)).orElseThrow(MerchantRequestNotFoundException::new);
    }

    @PostMapping
    @PreAuthorize("isAuthenticated()")
    public MerchantRequestResponse ask(Authentication authentication) {
        return merchantRequests.request(caller(authentication));
    }

    private static UUID caller(Authentication authentication) {
        return UUID.fromString(authentication.getName());
    }
}
