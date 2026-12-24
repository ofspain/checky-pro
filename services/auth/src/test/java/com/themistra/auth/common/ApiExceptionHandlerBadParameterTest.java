package com.themistra.auth.common;

import org.junit.jupiter.api.Test;
import org.springframework.core.MethodParameter;
import org.springframework.data.mapping.PropertyReferenceException;
import org.springframework.data.util.TypeInformation;
import org.springframework.http.ProblemDetail;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** FU-T89-1 / FU-T97-1 (measured live 2026-12-24): a malformed account UUID on any of the eleven
 * admin account endpoints or the audit filter, and an unknown audit sort property, answered 500
 * internal-error. They are the caller's mistake: 400 malformed-request. */
class ApiExceptionHandlerBadParameterTest {

    private final ApiExceptionHandler handler = new ApiExceptionHandler();

    @Test
    void aMalformedUuidParameterIsABadRequestNamingTheParameter() throws Exception {
        MethodParameter parameter = new MethodParameter(
                ApiExceptionHandlerBadParameterTest.class.getDeclaredMethod("takesAUuid", UUID.class), 0);
        ProblemDetail problem = handler.onTypeMismatch(new MethodArgumentTypeMismatchException(
                "not-a-uuid", UUID.class, "accountUuid", parameter, new IllegalArgumentException("Invalid UUID string")));

        assertThat(problem.getStatus()).isEqualTo(400);
        assertThat(problem.getType()).isEqualTo(ProblemTypes.MALFORMED_REQUEST);
        assertThat(problem.getDetail()).isEqualTo("'accountUuid' is not a valid value for this request");
        assertThat(problem.getDetail()).doesNotContain("not-a-uuid"); // the caller's value is not echoed
    }

    @Test
    void anUnknownSortPropertyIsABadRequest() {
        ProblemDetail problem = handler.onUnknownSortProperty(new PropertyReferenceException(
                "nope", TypeInformation.of(Object.class), List.of()));

        assertThat(problem.getStatus()).isEqualTo(400);
        assertThat(problem.getType()).isEqualTo(ProblemTypes.MALFORMED_REQUEST);
        assertThat(problem.getTitle()).isEqualTo("Invalid sort");
    }

    @SuppressWarnings("unused")
    private void takesAUuid(UUID accountUuid) {
    }
}
