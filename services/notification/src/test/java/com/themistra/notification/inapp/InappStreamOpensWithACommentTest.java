package com.themistra.notification.inapp;

import com.themistra.notification.common.ResourceServerConfig;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** FU-T124-1 (2026-12-24): a new stream wrote nothing until its first notification, so its headers
 * (and the edge's) came only then and the SPA could not tell "connected" from "still connecting" -
 * after a drop it showed "reconnecting" on a quiet stream indefinitely. The stream now opens with an
 * SSE comment, which every SSE client ignores as data. Real registry, not a mock. */
@WebMvcTest(InappStreamController.class)
@Import({ResourceServerConfig.class, InappStreamRegistry.class})
class InappStreamOpensWithACommentTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void aNewStreamWritesACommentBeforeAnyNotification() throws Exception {
        MvcResult result = mockMvc.perform(get("/notifications/stream")
                        .with(jwt().jwt(builder -> builder.subject(UUID.randomUUID().toString()))))
                .andExpect(status().isOk())
                .andExpect(request().asyncStarted())
                .andReturn();

        assertThat(result.getResponse().getContentAsString()).isEqualTo(":ok\n\n");
    }
}
