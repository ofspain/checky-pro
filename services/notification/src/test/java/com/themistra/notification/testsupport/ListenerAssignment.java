package com.themistra.notification.testsupport;

import static org.awaitility.Awaitility.await;

import java.time.Duration;
import org.springframework.kafka.config.KafkaListenerEndpointRegistry;
import org.springframework.kafka.listener.MessageListenerContainer;

/**
 * Waits until every Kafka listener in the context has been assigned its partitions.
 *
 * <p>The service reads with {@code auto-offset-reset=latest}, so a record sent before a new consumer group holds its
 * partitions is never read. On a long-lived local broker the group's assignment was usually quick enough. On a fresh
 * broker (a CI runner, FU-T03-1) it was not. There, a test that sent at once lost its record and timed out, whenever
 * earlier test classes' cached contexts were still in the broker's groups.
 */
public final class ListenerAssignment {

    private ListenerAssignment() {
    }

    public static void awaitAll(KafkaListenerEndpointRegistry registry) {
        for (MessageListenerContainer container : registry.getListenerContainers()) {
            await("partitions assigned to " + container.getListenerId())
                    .atMost(Duration.ofSeconds(60))
                    .until(() -> container.getAssignedPartitions() != null
                            && !container.getAssignedPartitions().isEmpty());
        }
    }
}
