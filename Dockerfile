# AgriConnect FarmPriceSystem — Production Docker Image (Railway-ready)
FROM eclipse-temurin:17-jdk-alpine

WORKDIR /app

# Copy application files
COPY FarmPriceSystem ./FarmPriceSystem

# Compile Java backend sources & preserve initial seed CSVs for persistent volume mounts
WORKDIR /app/FarmPriceSystem/backend
RUN mkdir -p out data logs /app/seed-data && \
    cp -n data/*.csv /app/seed-data/ 2>/dev/null || true && \
    javac -d out -encoding UTF-8 Main.java ApiResponse.java CsvStore.java Auth.java Validator.java

# Cloud PaaS platforms (Railway, Render, Fly.io) inject PORT at runtime
ENV PORT=8080
EXPOSE 8080

# Seed missing user CSVs into mounted volume and refresh market cache CSVs on deploy
CMD ["sh", "-c", "mkdir -p data logs && for f in /app/seed-data/*.csv; do b=$(basename \"$f\"); if [ ! -e \"data/$b\" ] || [ \"$b\" = \"prices_cache.csv\" ] || [ \"$b\" = \"price_history.csv\" ]; then cp \"$f\" \"data/$b\"; fi; done; exec java -Djava.net.preferIPv4Stack=true -Dfile.encoding=UTF-8 -cp out Main"]
