# Build from the repo root (monorepo: needs the parent POM and every sibling module POM):
#   docker build -f services/notification/Dockerfile -t notification-service .
#
# Every module the root pom.xml declares has its pom.xml copied below. Maven validates the whole
# reactor even with -pl, so leaving one out fails the build ("Child module ... does not exist").
# DockerfileModulePomsTest checks this against the root pom's own module list.

# Maven 3.9.16, Temurin 21.0.12 (multi-arch index; spec/infra L19 as amended 2026-12-27)
FROM maven:3.9-eclipse-temurin-21@sha256:99e61abcff91a9b1333463bd8451fb18495d6eba9250ac66a338b518f8278320 AS build
WORKDIR /workspace
COPY pom.xml ./
COPY services/auth/pom.xml services/auth/
COPY services/crypto/pom.xml services/crypto/
COPY services/notification/pom.xml services/notification/
COPY services/payment/pom.xml services/payment/
RUN mvn -q -pl services/notification dependency:go-offline
COPY services/notification/src services/notification/src
RUN mvn -q -pl services/notification package -DskipTests

# OpenJDK 21.0.10, distroless nonroot (multi-arch index)
FROM gcr.io/distroless/java21-debian12:nonroot@sha256:7e37784d94dccbf5ccb195c73b295f5ad00cd266512dfbac12eb9c3c28f8077d
WORKDIR /app
COPY --from=build /workspace/services/notification/target/notification-service.jar app.jar
USER nonroot
EXPOSE 8082
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-jar", "app.jar"]
