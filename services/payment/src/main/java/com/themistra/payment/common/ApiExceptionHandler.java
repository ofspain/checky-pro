package com.themistra.payment.common;

import jakarta.validation.ConstraintViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.authorization.AuthorizationDeniedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.util.Set;

import java.util.List;
import java.util.UUID;

/**
 * Framework-level RFC 9457 mapping (T06 Phase 7, agents.md Security rule) — this service's first
 * global error handler, added alongside its first controller ({@code InvoiceController}).
 * Domain exceptions are mapped by their own module's advice (e.g. {@code
 * InvoiceExceptionHandler}) when that module's API lands; this class must never import from a
 * feature module. Mirrors {@code crypto-service}'s own {@code ApiExceptionHandler}, with one
 * deliberate departure: every {@code ProblemDetail} here also sets a real {@link ProblemTypes}
 * constant (originally a uniform {@code "about:blank"} placeholder from Phase 9, Kimi Phase 8
 * finding 5, replaced with the actual stable catalogue in T23/R29) — {@code crypto-service}'s
 * own version sets neither.
 *
 * <p>{@code @Order(LOWEST_PRECEDENCE)} is load-bearing, not decorative — see {@code
 * InvoiceExceptionHandler}'s own {@code @Order(HIGHEST_PRECEDENCE)} Javadoc for why a domain-
 * specific advice needs to reliably outrank this class's catch-all {@code Exception.class}
 * handler.</p>
 */
@RestControllerAdvice
@Order(Ordered.LOWEST_PRECEDENCE)
public class ApiExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    record Violation(String field, String message) {
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ProblemDetail onValidationFailure(MethodArgumentNotValidException e) {
        List<Violation> violations = e.getBindingResult().getFieldErrors().stream()
                .map(fe -> new Violation(fe.getField(), fe.getDefaultMessage()))
                .toList();
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.BAD_REQUEST);
        problem.setType(ProblemTypes.VALIDATION_ERROR);
        problem.setTitle("Validation failed");
        problem.setProperty("violations", violations);
        return problem;
    }

    @ExceptionHandler(ConstraintViolationException.class)
    ProblemDetail onConstraintViolation(ConstraintViolationException e) {
        List<Violation> violations = e.getConstraintViolations().stream()
                .map(v -> new Violation(v.getPropertyPath().toString(), v.getMessage()))
                .toList();
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.BAD_REQUEST);
        problem.setType(ProblemTypes.VALIDATION_ERROR);
        problem.setTitle("Validation failed");
        problem.setProperty("violations", violations);
        return problem;
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ProblemDetail onUnreadableBody(HttpMessageNotReadableException e) {
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.BAD_REQUEST);
        problem.setType(ProblemTypes.MALFORMED_REQUEST);
        problem.setTitle("Malformed request body");
        return problem;
    }

    /** Phase 10 — a genuinely new discovery, not previously tested anywhere in this codebase
     * (confirmed: {@code auth-service}'s own {@code @PreAuthorize} test explicitly avoided a
     * live MockMvc check for this exact reason, calling it "a bigger infrastructure decision").
     * {@code @PreAuthorize}'s own denial throws {@link AuthorizationDeniedException} - a
     * <b>different</b> exception from the filter-chain-level {@code AccessDeniedException}
     * {@code ResourceServerConfig}'s own manual {@code problemJsonAccessDeniedHandler} handles.
     * Without this, every current {@code @PreAuthorize}-protected endpoint in this service (and,
     * by the same mirrored template, every sibling service using {@code @PreAuthorize}) returns
     * {@code 500}, not {@code 403}, for a role-denied caller - confirmed empirically via
     * {@code InvoiceControllerTest} before this handler existed. */
    /**
     * A wrong method is a 405, not a 500.
     *
     * <p>Spring raises this before any handler runs, so without a mapping it fell through to the
     * catch-all below and every wrong-method request was reported as an internal error with a
     * support reference. That was true of this service's whole API; it only became visible when a
     * public path lost its {@code GET} handler and a plain browser request started producing
     * 500s. The {@code Allow} header is set because a 405 without one tells the caller nothing.</p>
     */
    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    ResponseEntity<ProblemDetail> onMethodNotAllowed(HttpRequestMethodNotSupportedException e) {
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.METHOD_NOT_ALLOWED);
        problem.setType(ProblemTypes.METHOD_NOT_ALLOWED);
        problem.setTitle("Method not allowed");
        problem.setDetail("Request method '" + e.getMethod() + "' is not supported on this path.");

        HttpHeaders headers = new HttpHeaders();
        Set<HttpMethod> allowed = e.getSupportedHttpMethods();
        if (allowed != null && !allowed.isEmpty()) {
            headers.setAllow(allowed);
        }
        return new ResponseEntity<>(problem, headers, HttpStatus.METHOD_NOT_ALLOWED);
    }

    @ExceptionHandler(AuthorizationDeniedException.class)
    ProblemDetail onAuthorizationDenied(AuthorizationDeniedException e) {
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.FORBIDDEN);
        problem.setType(ProblemTypes.FORBIDDEN);
        problem.setTitle("Forbidden");
        problem.setDetail("The token does not carry the required access.");
        return problem;
    }

    /** T22 - the first endpoint in this service with a required {@code @RequestParam}
     * (`ExportController`'s `from`/`to`). Without this, a missing required query param falls
     * through to {@link #onUnexpected}, returning 500 for a plain caller input error - a
     * generic, framework-level request-binding failure, same class as {@link
     * MethodArgumentTypeMismatchException} below, not something a feature module's own advice
     * should each have to handle separately. */
    @ExceptionHandler(MissingServletRequestParameterException.class)
    ProblemDetail onMissingParameter(MissingServletRequestParameterException e) {
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.BAD_REQUEST);
        problem.setType(ProblemTypes.MISSING_REQUIRED_PARAMETER);
        problem.setTitle("Missing request parameter");
        problem.setDetail("'" + e.getParameterName() + "' is required");
        return problem;
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    ProblemDetail onTypeMismatch(MethodArgumentTypeMismatchException e) {
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.BAD_REQUEST);
        problem.setType(ProblemTypes.MALFORMED_REQUEST_PARAMETER);
        problem.setTitle("Malformed request parameter");
        problem.setDetail("'" + e.getName() + "' is not a valid value for this request");
        return problem;
    }

    /** Measured 2026-12-24: without this, the catch-all below answered a text/plain POST with 500.
     * {@code Accept} names what would have worked, as the 405's {@code Allow} does. */
    @ExceptionHandler(org.springframework.web.HttpMediaTypeNotSupportedException.class)
    ResponseEntity<ProblemDetail> onUnsupportedMediaType(org.springframework.web.HttpMediaTypeNotSupportedException e) {
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.UNSUPPORTED_MEDIA_TYPE);
        problem.setType(ProblemTypes.UNSUPPORTED_MEDIA_TYPE);
        problem.setTitle("Unsupported media type");
        problem.setDetail("The request body must be sent as application/json.");
        HttpHeaders headers = new HttpHeaders();
        if (!e.getSupportedMediaTypes().isEmpty()) {
            headers.setAccept(e.getSupportedMediaTypes());
        }
        return new ResponseEntity<>(problem, headers, HttpStatus.UNSUPPORTED_MEDIA_TYPE);
    }

    /** Measured 2026-12-24: without this, any unknown path answered 500 "contact support". */
    @ExceptionHandler(org.springframework.web.servlet.resource.NoResourceFoundException.class)
    ProblemDetail onNoResource(org.springframework.web.servlet.resource.NoResourceFoundException e) {
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.NOT_FOUND);
        problem.setType(ProblemTypes.NOT_FOUND);
        problem.setTitle("Not found");
        problem.setDetail("No such path.");
        return problem;
    }

    @ExceptionHandler(Exception.class)
    ProblemDetail onUnexpected(Exception e) {
        String traceId = currentTraceId();
        log.error("Unhandled exception [trace_id={}]", traceId, e);

        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.INTERNAL_SERVER_ERROR);
        problem.setType(ProblemTypes.INTERNAL_ERROR);
        problem.setTitle("Internal error");
        problem.setDetail("An unexpected error occurred. Reference trace_id when contacting support.");
        problem.setProperty("trace_id", traceId);
        return problem;
    }

    private static String currentTraceId() {
        String traceId = MDC.get("traceId");
        return traceId != null ? traceId : UUID.randomUUID().toString();
    }
}
