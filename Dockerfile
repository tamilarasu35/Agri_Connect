# AgriConnect FarmPriceSystem — Production Docker Image
FROM eclipse-temurin:17-jdk-alpine

WORKDIR /app

# Copy application files
COPY FarmPriceSystem ./FarmPriceSystem

# Compile Java backend sources with UTF-8 encoding
WORKDIR /app/FarmPriceSystem/backend
RUN mkdir -p out data logs && \
    javac -d out -encoding UTF-8 Main.java ApiResponse.java CsvStore.java Auth.java Validator.java

# Cloud PaaS platforms (Render, Railway, Fly.io) inject PORT at runtime
ENV PORT=8080
EXPOSE 8080

CMD ["java", "-Dfile.encoding=UTF-8", "-cp", "out", "Main"]
