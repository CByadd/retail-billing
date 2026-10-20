# Built by Render on its own servers; Docker is not needed on your machine.
FROM eclipse-temurin:25-jdk AS build
WORKDIR /app
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN sh mvnw -q -B dependency:go-offline
COPY src src
RUN sh mvnw -q -B package -DskipTests

FROM eclipse-temurin:25-jre
WORKDIR /app
RUN useradd --system --uid 10001 app
USER app
COPY --from=build /app/target/billing-0.0.1-SNAPSHOT.jar app.jar
EXPOSE 8080
# Tuned for a 512 MB / 0.1 CPU free instance: small heap share, single-threaded GC, faster startup.
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=60", "-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-Xss512k", "-jar", "app.jar"]
