package com.themistra.payment.hold;

import com.themistra.payment.hold.dto.ConfirmHoldRequest;
import com.themistra.payment.hold.dto.HeldPaymentResponse;
import com.themistra.payment.hold.dto.HoldDecisionResponse;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

/** Held payments (2026-12-26, owner): COMPLIANCE decides; ADMIN may read the queue. */
@RestController
@RequestMapping("/api/v1/holds")
public class HoldController {

    private final HoldService holdService;

    public HoldController(HoldService holdService) {
        this.holdService = holdService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('COMPLIANCE', 'ADMIN')")
    public List<HeldPaymentResponse> openHolds() {
        return holdService.openHolds();
    }

    @PostMapping("/{paymentUuid}/confirm")
    @PreAuthorize("hasRole('COMPLIANCE')")
    public HoldDecisionResponse confirm(@PathVariable UUID paymentUuid, @Valid @RequestBody ConfirmHoldRequest request,
                                        @AuthenticationPrincipal Jwt jwt) {
        return holdService.confirm(paymentUuid, request.reason(), UUID.fromString(jwt.getSubject()));
    }

    @PostMapping("/{paymentUuid}/rescreen")
    @PreAuthorize("hasRole('COMPLIANCE')")
    public HoldDecisionResponse rescreen(@PathVariable UUID paymentUuid, @AuthenticationPrincipal Jwt jwt) {
        return holdService.rescreen(paymentUuid, UUID.fromString(jwt.getSubject()));
    }

    @PostMapping("/{paymentUuid}/reverify")
    @PreAuthorize("hasRole('COMPLIANCE')")
    public HoldDecisionResponse reverify(@PathVariable UUID paymentUuid, @AuthenticationPrincipal Jwt jwt) {
        return holdService.reverify(paymentUuid, UUID.fromString(jwt.getSubject()));
    }
}
