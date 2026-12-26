package com.themistra.auth.authz;

import com.themistra.auth.authz.dto.MerchantRequestResponse;
import com.themistra.auth.authz.dto.PendingMerchantRequestResponse;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

/** Pending merchant requests, and their decision (2026-12-24, owner). ADMIN only, as role grants are. */
@RestController
@RequestMapping("/admin/merchant-requests")
public class AdminMerchantRequestController {

    private final MerchantRequestService merchantRequests;

    public AdminMerchantRequestController(MerchantRequestService merchantRequests) {
        this.merchantRequests = merchantRequests;
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public List<PendingMerchantRequestResponse> pending() {
        return merchantRequests.pending();
    }

    @PostMapping("/{accountUuid}/approve")
    @PreAuthorize("hasRole('ADMIN')")
    public MerchantRequestResponse approve(@PathVariable UUID accountUuid, Authentication authentication) {
        return merchantRequests.approve(accountUuid, UUID.fromString(authentication.getName()));
    }

    @PostMapping("/{accountUuid}/decline")
    @PreAuthorize("hasRole('ADMIN')")
    public MerchantRequestResponse decline(@PathVariable UUID accountUuid, Authentication authentication) {
        return merchantRequests.decline(accountUuid, UUID.fromString(authentication.getName()));
    }
}
