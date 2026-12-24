package com.themistra.payment.invoice;

import com.themistra.payment.common.CryptoServiceUnavailableException;
import com.themistra.payment.common.WatchRegistrationRefusedException;
import com.themistra.payment.common.ProblemTypes;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Maps this module's domain exceptions to RFC 9457 responses (agents.md). Mirrors {@code
 * crypto-service}'s own {@code WatchExceptionHandler} shape (this service's own first
 * {@code @RestControllerAdvice}, T06). {@code @Order(HIGHEST_PRECEDENCE)} is load-bearing,
 * mirroring that same precedent exactly — a domain-specific advice needs this to reliably
 * outrank any global fallback handler. Each handler sets a real {@link ProblemTypes} constant
 * (originally a uniform {@code "about:blank"} placeholder from Phase 9, Kimi Phase 8 finding 5,
 * replaced with the actual stable catalogue in T23/R29) — {@code WatchExceptionHandler} itself
 * sets neither. */
@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE)
public class InvoiceExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(InvoiceExceptionHandler.class);

    @ExceptionHandler(InvalidInvoiceRequestException.class)
    ProblemDetail onInvalidRequest(InvalidInvoiceRequestException e) {
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.BAD_REQUEST);
        problem.setType(ProblemTypes.INVALID_INVOICE_REQUEST);
        problem.setTitle("Invalid invoice request");
        problem.setDetail(e.getMessage());
        return problem;
    }

    /** FU-T104-2 (2026-12-24): crypto refused the merchant's own input. A 400 on those fields, in
     * {@code ApiExceptionHandler}'s bean-validation shape, which the SPA already maps onto its form. */
    @ExceptionHandler(WatchRegistrationRefusedException.class)
    ProblemDetail onWatchRegistrationRefused(WatchRegistrationRefusedException e) {
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.BAD_REQUEST);
        problem.setType(ProblemTypes.VALIDATION_ERROR);
        problem.setTitle("Validation failed");
        problem.setProperty("violations", e.fields().stream()
                .map(field -> java.util.Map.of("field", field, "message", REFUSAL_MESSAGES.getOrDefault(field, "is not valid")))
                .toList());
        return problem;
    }

    private static final java.util.Map<String, String> REFUSAL_MESSAGES = java.util.Map.of(
            "payToAddress", "is not a valid address on this chain",
            "tokenContractAddress", "is not a valid address on this chain",
            "amount", "is not a valid amount",
            "chain", "is not a supported chain");

    /** A {@code registerWatch}/token-fetch failure is an upstream dependency failure, never the
     * merchant's fault (AC6) - never includes the wrapped cause's own message, which may carry
     * internal detail (agents.md: no internal detail in a 4xx/5xx body). */
    @ExceptionHandler(CryptoServiceUnavailableException.class)
    ProblemDetail onCryptoServiceUnavailable(CryptoServiceUnavailableException e) {
        // 2026-10-21: the 503 body is deliberately generic, so the cause must be in the log or the
        // failure can't be diagnosed. The message names the invoice only; the cause's class (not its
        // message, which could echo a request) says timeout vs refused vs 4xx/5xx.
        Throwable cause = e.getCause();
        log.warn("{} (cause: {})", e.getMessage(), cause == null ? "none" : cause.getClass().getSimpleName());
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.SERVICE_UNAVAILABLE);
        problem.setType(ProblemTypes.CRYPTO_SERVICE_UNAVAILABLE);
        problem.setTitle("Crypto Service unavailable");
        problem.setDetail("The invoice could not be created because an upstream dependency is unavailable.");
        return problem;
    }

    /** R28/L10 (T07): the same {@code 404} for "doesn't exist" and "exists but isn't the
     * caller's" - no detail message at all, so the body itself carries no signal distinguishing
     * the two (mirrors {@code auth-service}'s own {@code SessionExceptionHandler}). */
    @ExceptionHandler(InvoiceNotFoundException.class)
    ProblemDetail onInvoiceNotFound(InvoiceNotFoundException e) {
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.NOT_FOUND);
        problem.setType(ProblemTypes.NOT_FOUND);
        problem.setTitle("Invoice not found");
        return problem;
    }
}
