package com.themistra.auth.authz;

import com.themistra.auth.common.ProblemTypes;
import org.junit.jupiter.api.Test;
import org.springframework.http.ProblemDetail;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** FU-T89-1: the same answer the six other admin account endpoints give an unknown account. */
class AuthzExceptionHandlerAccountNotFoundTest {

    @Test
    void anUnknownTargetAccountIsTheAccountModulesOwnNotFound() {
        ProblemDetail problem = new AuthzExceptionHandler()
                .onTargetAccountNotFound(new RoleTargetAccountNotFoundException(UUID.randomUUID()));

        assertThat(problem.getStatus()).isEqualTo(404);
        assertThat(problem.getType()).isEqualTo(ProblemTypes.NOT_FOUND);
        assertThat(problem.getTitle()).isEqualTo("Account not found");
        assertThat(problem.getDetail()).isNull(); // like AccountExceptionHandler: no UUID echoed
    }
}
