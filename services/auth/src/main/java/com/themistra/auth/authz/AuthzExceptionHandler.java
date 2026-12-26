package com.themistra.auth.authz;

import com.themistra.auth.common.ProblemTypes;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** All admin-only, so no enumeration-safety concern applies here (unlike account registration).
 *
 * <p>{@code @Order(HIGHEST_PRECEDENCE)} is load-bearing — see {@code SessionExceptionHandler}'s
 * Javadoc for why a domain-specific advice needs this to reliably outrank
 * {@code ApiExceptionHandler}'s catch-all {@code Exception.class} handler.</p>
 */
@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE)
public class AuthzExceptionHandler {

    @ExceptionHandler({RoleNotFoundException.class, RoleTemplateNotFoundException.class})
    ProblemDetail onNotFound(RuntimeException e) {
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.NOT_FOUND);
        problem.setType(ProblemTypes.NOT_FOUND);
        problem.setTitle("Role or role template not found");
        problem.setDetail(e.getMessage());
        return problem;
    }

    /** FU-T89-1: as {@code AccountExceptionHandler} answers an unknown account - no UUID echoed. */
    @ExceptionHandler(MerchantRequestNotFoundException.class)
    ProblemDetail onMerchantRequestNotFound(MerchantRequestNotFoundException e) {
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.NOT_FOUND);
        problem.setType(ProblemTypes.NOT_FOUND);
        problem.setTitle("Merchant request not found");
        return problem;
    }

    @ExceptionHandler(AlreadyMerchantException.class)
    ProblemDetail onAlreadyMerchant(AlreadyMerchantException e) {
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.CONFLICT);
        problem.setType(ProblemTypes.INVALID_STATE);
        problem.setTitle("Already a merchant");
        problem.setDetail(e.getMessage());
        return problem;
    }

    @ExceptionHandler(RoleTargetAccountNotFoundException.class)
    ProblemDetail onTargetAccountNotFound(RoleTargetAccountNotFoundException e) {
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.NOT_FOUND);
        problem.setType(ProblemTypes.NOT_FOUND);
        problem.setTitle("Account not found");
        return problem;
    }

    @ExceptionHandler({DuplicateRoleException.class, DuplicateRoleTemplateException.class})
    ProblemDetail onDuplicate(RuntimeException e) {
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.CONFLICT);
        problem.setType(ProblemTypes.CONFLICT);
        problem.setTitle(e.getMessage());
        return problem;
    }

    /** R24/D-031: reuses the same {@code ProblemTypes.INVALID_STATE} type
     * {@code AccountExceptionHandler.onInvalidState} already uses for "this account does not
     * permit this transition" — the identical real-world meaning, here applied to a role grant
     * instead of an account-status change. */
    @ExceptionHandler(RoleRequiresConfirmedMfaException.class)
    ProblemDetail onRoleRequiresConfirmedMfa(RoleRequiresConfirmedMfaException e) {
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.CONFLICT);
        problem.setType(ProblemTypes.INVALID_STATE);
        problem.setTitle("Account does not permit this transition");
        problem.setDetail(e.getMessage());
        return problem;
    }
}
