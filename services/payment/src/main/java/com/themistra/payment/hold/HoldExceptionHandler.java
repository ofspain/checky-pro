package com.themistra.payment.hold;

import com.themistra.payment.common.CryptoServiceUnavailableException;
import com.themistra.payment.common.ProblemTypes;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** The hold endpoints' own outcomes. Scoped to this package (by name: a class reference to the controller would
 * break the no-dependency-on-controllers rule), so the invoice module's 503 wording ("the
 * invoice could not be created") never answers for a hold. */
@RestControllerAdvice(basePackages = "com.themistra.payment.hold")
@Order(Ordered.HIGHEST_PRECEDENCE)
public class HoldExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(HoldExceptionHandler.class);

    @ExceptionHandler(HoldNotFoundException.class)
    ProblemDetail onNotFound(HoldNotFoundException e) {
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.NOT_FOUND);
        problem.setType(ProblemTypes.NOT_FOUND);
        problem.setTitle("Hold not found");
        return problem;
    }

    @ExceptionHandler(WrongHoldActionException.class)
    ProblemDetail onWrongAction(WrongHoldActionException e) {
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.CONFLICT);
        problem.setType(ProblemTypes.INVALID_HOLD_ACTION);
        problem.setTitle("Not available for this hold");
        problem.setDetail(e.getMessage());
        return problem;
    }

    @ExceptionHandler(CryptoServiceUnavailableException.class)
    ProblemDetail onCryptoServiceUnavailable(CryptoServiceUnavailableException e) {
        Throwable cause = e.getCause();
        log.warn("{} (cause: {})", e.getMessage(), cause == null ? "none" : cause.getClass().getSimpleName());
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.SERVICE_UNAVAILABLE);
        problem.setType(ProblemTypes.CRYPTO_SERVICE_UNAVAILABLE);
        problem.setTitle("Crypto Service unavailable");
        problem.setDetail("No decision was made: the payment is still held. Try again.");
        return problem;
    }
}
