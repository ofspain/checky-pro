"""AC6b only: in a THROWAWAY worktree, make payment's producer start from Spring Boot's Kafka properties.

Never applied to the main checkout. Usage: python3 -I apply-producer-fix.py <worktree>
"""
import pathlib, sys
p = pathlib.Path(sys.argv[1]) / "services/payment/src/main/java/com/themistra/payment/events/KafkaProducerConfig.java"
s = p.read_text()
old_sig = '''    public ProducerFactory<String, String> outboxProducerFactory(
            @Value("${spring.kafka.bootstrap-servers}") String bootstrapServers) {
        Map<String, Object> props = new HashMap<>();
        props.put(ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, bootstrapServers);
'''
new_sig = '''    public ProducerFactory<String, String> outboxProducerFactory(
            org.springframework.boot.autoconfigure.kafka.KafkaProperties kafkaProperties,
            org.springframework.beans.factory.ObjectProvider<org.springframework.boot.ssl.SslBundles> sslBundles) {
        // Start from Boot's producer properties (bootstrap, security.protocol, ssl.*, spring.kafka.properties.*),
        // then pin the settings this relay depends on.
        Map<String, Object> props = new HashMap<>(kafkaProperties.buildProducerProperties(sslBundles.getIfAvailable()));
'''
assert s.count(old_sig) == 1, "producer factory signature not found"
p.write_text(s.replace(old_sig, new_sig))
print("patched", p)
