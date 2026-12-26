package com.themistra.payment.hold.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Why COMPLIANCE closes the hold for good - required, and kept with the decision. */
public record ConfirmHoldRequest(@NotBlank @Size(max = 500) String reason) {
}
