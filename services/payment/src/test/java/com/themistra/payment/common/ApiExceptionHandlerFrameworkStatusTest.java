package com.themistra.payment.common;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** Measured live 2026-12-24: the Exception catch-all turned two ordinary framework answers into
 * 500 internal-error - POST /api/v1/invoices with text/plain (or no Content-Type), and any unknown
 * path. They are the caller's mistake, so a 415 and a 404, not "contact support". */
class ApiExceptionHandlerFrameworkStatusTest {

    private final ApiExceptionHandler handler = new ApiExceptionHandler();

    @Test
    void anUnsupportedContentTypeIsAFourFifteenNamingWhatIsAccepted() {
        ResponseEntity<ProblemDetail> response = handler.onUnsupportedMediaType(
                new HttpMediaTypeNotSupportedException(MediaType.TEXT_PLAIN, List.of(MediaType.APPLICATION_JSON)));

        assertThat(response.getStatusCode().value()).isEqualTo(415);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().getStatus()).isEqualTo(415);
        assertThat(response.getBody().getType()).isEqualTo(ProblemTypes.UNSUPPORTED_MEDIA_TYPE);
        assertThat(response.getHeaders().getAccept()).containsExactly(MediaType.APPLICATION_JSON);
    }

    @Test
    void anUnknownPathIsAFourOhFour() {
        ProblemDetail problem = handler.onNoResource(new NoResourceFoundException(HttpMethod.GET, "api/v1/nope"));

        assertThat(problem.getStatus()).isEqualTo(404);
        assertThat(problem.getType()).isEqualTo(ProblemTypes.NOT_FOUND);
    }
}
