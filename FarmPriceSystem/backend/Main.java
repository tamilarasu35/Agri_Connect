import com.sun.net.httpserver.*;
import java.io.*;
import java.net.*;
import java.net.http.*;
import java.nio.file.*;
import java.security.SecureRandom;
import java.text.SimpleDateFormat;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.concurrent.*;

/**
 * Main.java — AgriConnect FarmPriceSystem HTTP Server (Complete Backend)
 *
 * Architecture: Single-binary Java HTTP server using com.sun.net.httpserver
 * Database:     CSV flat-files (data/*.csv) — thread-safe via CsvStore
 * Auth:         Session tokens (64-char hex, 24h TTL) stored in data/sessions.csv
 * Security:     SHA-256 PIN hashing, CORS headers, rate limiting, input sanitization
 * Logging:      Request/error logs written to logs/server.log + logs/error.log
 *
 * API Endpoints (20+):
 *   GET  /api/health
 *   POST /api/register
 *   POST /api/login
 *   POST /api/auth/logout
 *   GET  /api/farmers/me          [AUTH]
 *   PUT  /api/farmers/me          [AUTH]
 *   GET  /api/prices
 *   GET  /api/prices/summary
 *   POST /api/prices/predict
 *   GET  /api/orders              [AUTH optional]
 *   POST /api/orders              [AUTH]
 *   POST /api/orders/update       [AUTH]
 *   DELETE /api/orders            [AUTH]
 *   POST /api/buyers/register
 *   GET  /api/buyers/me           [AUTH]
 *   GET  /api/buyers
 *   GET  /api/trust/score         [AUTH]
 *   POST /api/trust/rate          [AUTH]
 *   POST /api/trust/otp/generate  [AUTH]
 *   POST /api/trust/otp/confirm
 *   GET  /api/reports/transactions [AUTH]
 *   GET  /api/reports/savings      [AUTH]
 *   GET  /api/advisory/top-crops
 *   GET  /api/advisory/festivals
 *   POST /api/advisory/crowd-report [AUTH]
 *
 * Compile:  javac -d out Main.java ApiResponse.java CsvStore.java Auth.java Validator.java
 * Run:      java -cp out Main
 * Access:   http://localhost:8080
 */
public class Main {

    // ── Server configuration ────────────────────────────────────────────────
    static final int    PORT          = resolvePort();
    static final String FRONTEND_DIR  = "../frontend";
    static final String LANGUAGES_DIR = "../languages";
    static final String DATA_DIR      = "data";
    static final String LOGS_DIR      = "logs";
    static final long   SERVER_START  = System.currentTimeMillis();

    static int resolvePort() {
        String envPort = System.getenv("PORT");
        if (envPort != null && !envPort.trim().isEmpty()) {
            try { return Integer.parseInt(envPort.trim()); } catch (NumberFormatException ignored) {}
        }
        return 8080;
    }

    // ── Price cache (refreshed from live gov feed or prices_cache.csv) ──────
    static volatile List<Map<String, String>> PRICE_CACHE      = new ArrayList<>();
    static volatile long                      PRICE_CACHE_TIME = 0;
    static final long                         PRICE_CACHE_TTL  = 5L * 60 * 1000L; // 5-min in-memory read cache

    // ── Official Government Data API configuration (Secured on Backend) ──────
    static final String DEFAULT_GOV_API_KEY   = "579b464db66ec23bdd000001cdd3946e44ce4aad7209ff7b23ac571b";
    static final String DATA_GOV_API_KEY      = resolveGovApiKey();
    static final String DATA_GOV_RESOURCE_ID  = "9ef84268-d588-465a-a308-a864a43d0070";
    static volatile long LAST_GOV_FETCH_TIME  = 0;
    static volatile long LAST_GOV_ATTEMPT_TIME = 0;
    static volatile int  LAST_GOV_STATUS      = 0;
    static volatile String LAST_GOV_SYNC_AT   = "Not yet synced";
    static volatile int  LAST_GOV_RECORD_COUNT = 0;
    static final long    GOV_FETCH_CACHE_TTL  = 6L * 60 * 60 * 1000L;  // 6-hour live sync window (4x/day)
    static final long    GOV_RETRY_COOLDOWN_MS = 15L * 60 * 1000L;     // 15-min backoff on 429/network error

    // ── Open-Meteo Weather cache (10-min TTL per rounded coordinate) ───────
    static final Map<String, String> WEATHER_CACHE_JSON = new ConcurrentHashMap<>();
    static final Map<String, Long>   WEATHER_CACHE_TIME = new ConcurrentHashMap<>();
    static final long                WEATHER_CACHE_TTL  = 10L * 60 * 1000L;

    static String resolveGovApiKey() {
        String env = System.getenv("DATA_GOV_API_KEY");
        if (env != null && !env.trim().isEmpty()) return env.trim();
        File cfg = new File("config.properties");
        if (cfg.exists()) {
            try (FileInputStream fis = new FileInputStream(cfg)) {
                Properties props = new Properties();
                props.load(fis);
                String k = props.getProperty("DATA_GOV_API_KEY");
                if (k != null && !k.trim().isEmpty()) return k.trim();
            } catch (Exception ignored) {}
        }
        return DEFAULT_GOV_API_KEY;
    }

    // ── In-memory OTP store: orderId → {otpString, expiresAtMs} ───────────
    static final Map<String, String> OTP_VALUES  = new ConcurrentHashMap<>();
    static final Map<String, Long>   OTP_EXPIRY  = new ConcurrentHashMap<>();
    static final long                OTP_TTL_MS  = 5L * 60 * 1000; // 5 minutes

    // ───────────────────────────────────────────────────────────────────────
    // MAIN — Server startup and context registration
    // ───────────────────────────────────────────────────────────────────────
    public static void main(String[] args) throws Exception {
        // Create required directories
        new File(DATA_DIR).mkdirs();
        new File(LOGS_DIR).mkdirs();

        // Load price cache on startup
        refreshPriceCache();

        // Create HTTP server with a 10-thread pool
        HttpServer server = HttpServer.create(new InetSocketAddress(PORT), 50);
        server.setExecutor(Executors.newFixedThreadPool(10));

        // ── Health ────────────────────────────────────────────────────────
        server.createContext("/api/health",                  new HealthHandler());

        // ── Authentication ────────────────────────────────────────────────
        server.createContext("/api/register",                new RegisterHandler());
        server.createContext("/api/login",                   new LoginHandler());
        server.createContext("/api/auth/logout",             new LogoutHandler());

        // ── Farmers (note: more-specific paths first) ─────────────────────
        server.createContext("/api/farmers/me",              new FarmerMeHandler());

        // ── Prices ────────────────────────────────────────────────────────
        server.createContext("/api/prices/summary",          new PricesSummaryHandler());
        server.createContext("/api/prices/predict",          new PricesPredictHandler());
        server.createContext("/api/prices/status",           new PricesStatusHandler());
        server.createContext("/api/prices/varieties",        new PricesVarietiesHandler());
        server.createContext("/api/prices",                  new PricesHandler());

        // ── Real-Time Weather (Open-Meteo API) ────────────────────────────
        server.createContext("/api/weather",                 new WeatherHandler());

        // ── Orders ────────────────────────────────────────────────────────
        server.createContext("/api/orders/update",           new UpdateOrderHandler());
        server.createContext("/api/orders",                  new OrdersHandler());

        // ── Buyers ────────────────────────────────────────────────────────
        server.createContext("/api/buyers/register",         new RegisterBuyerHandler());
        server.createContext("/api/buyers/me",               new BuyerMeHandler());
        server.createContext("/api/buyers",                  new BuyersListHandler());

        // ── Trust & OTP ───────────────────────────────────────────────────
        server.createContext("/api/trust/otp/generate",      new OtpGenerateHandler());
        server.createContext("/api/trust/otp/confirm",       new OtpConfirmHandler());
        server.createContext("/api/trust/rate",              new TrustRateHandler());
        server.createContext("/api/trust/score",             new TrustScoreHandler());

        // ── Reports ───────────────────────────────────────────────────────
        server.createContext("/api/reports/transactions",    new ReportsTransactionsHandler());
        server.createContext("/api/reports/savings",         new ReportsSavingsHandler());

        // ── Advisory ─────────────────────────────────────────────────────
        server.createContext("/api/advisory/top-crops",      new AdvisoryTopCropsHandler());
        server.createContext("/api/advisory/festivals",       new AdvisoryFestivalsHandler());
        server.createContext("/api/advisory/crowd-report",   new AdvisoryCrowdReportHandler());

        // ── Static assets ─────────────────────────────────────────────────
        server.createContext("/languages/",                  new LanguageFileHandler());
        server.createContext("/",                            new StaticFileHandler());

        // ── Background maintenance ────────────────────────────────────────
        // Runs every 5 min: clean expired sessions/OTPs, check daily/6h gov sync window
        new Timer("maintenance", true).scheduleAtFixedRate(new TimerTask() {
            @Override public void run() {
                Auth.cleanExpiredSessions();
                long now = System.currentTimeMillis();
                OTP_EXPIRY.entrySet().removeIf(e -> now > e.getValue());
                OTP_VALUES.keySet().removeIf(k -> !OTP_EXPIRY.containsKey(k));
                try { getOrRefreshPriceCache(); } catch (Exception ignored) {}
            }
        }, 300_000L, 300_000L);

        server.start();
        Logger.info("SERVER", "AgriConnect started on http://localhost:" + PORT);
        System.out.println("===========================================");
        System.out.println("  \uD83C\uDF3E AgriConnect Server started!");
        System.out.println("  \uD83D\uDCE1 http://localhost:" + PORT);
        System.out.println("  \uD83D\uDDC2  Data directory : " + new File(DATA_DIR).getAbsolutePath());
        System.out.println("  \uD83D\uDCC4 Log directory  : " + new File(LOGS_DIR).getAbsolutePath());
        System.out.println("===========================================");
    }

    // ───────────────────────────────────────────────────────────────────────
    // STATIC FILE HANDLER — serves frontend HTML/CSS/JS/images
    // ───────────────────────────────────────────────────────────────────────
    static class StaticFileHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            String path = ex.getRequestURI().getPath();
            if (path.equals("/")) path = "/index.html";
            // Prevent path traversal attacks
            File file = new File(FRONTEND_DIR + path).getCanonicalFile();
            File base = new File(FRONTEND_DIR).getCanonicalFile();
            if (!file.getPath().startsWith(base.getPath())) { send404(ex); return; }
            if (!file.exists() || file.isDirectory()) { send404(ex); return; }

            byte[] bytes = Files.readAllBytes(file.toPath());
            Headers h = ex.getResponseHeaders();
            h.set("Content-Type",              getContentType(file.getName()));
            h.set("Access-Control-Allow-Origin","*");
            h.set("X-Content-Type-Options",    "nosniff");
            h.set("X-Frame-Options",           "SAMEORIGIN");
            // Cache static assets for 1 hour; never cache HTML
            if (file.getName().endsWith(".html"))
                h.set("Cache-Control", "no-cache, no-store, must-revalidate");
            else
                h.set("Cache-Control", "public, max-age=3600");
            ex.sendResponseHeaders(200, bytes.length);
            ex.getResponseBody().write(bytes);
            ex.getResponseBody().close();
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // LANGUAGE FILE HANDLER — serves .properties i18n files
    // ───────────────────────────────────────────────────────────────────────
    static class LanguageFileHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            String path     = ex.getRequestURI().getPath();
            String filename = path.substring("/languages/".length());
            // Validate: only allow *.properties, no path traversal
            if (!filename.matches("[a-z]+\\.properties")) { send404(ex); return; }
            File file = new File(LANGUAGES_DIR + "/" + filename).getCanonicalFile();
            if (!file.exists()) { send404(ex); return; }

            byte[] bytes = Files.readAllBytes(file.toPath());
            Headers h = ex.getResponseHeaders();
            h.set("Content-Type",               "text/plain; charset=UTF-8");
            h.set("Access-Control-Allow-Origin", "*");
            h.set("Cache-Control",               "public, max-age=300"); // 5-min cache
            ex.sendResponseHeaders(200, bytes.length);
            ex.getResponseBody().write(bytes);
            ex.getResponseBody().close();
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // GET /api/health — Server health check
    // ───────────────────────────────────────────────────────────────────────
    static class HealthHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            long uptimeSec = (System.currentTimeMillis() - SERVER_START) / 1000;
            boolean govLive = (LAST_GOV_STATUS == 200) && (System.currentTimeMillis() - LAST_GOV_FETCH_TIME < 24L * 3600 * 1000);
            try {
                int farmers = new CsvStore(DATA_DIR + "/farmers.csv").count();
                int orders  = new CsvStore(DATA_DIR + "/orders.csv").count();
                String data = "{\"status\":\"ok\",\"uptime_sec\":" + uptimeSec
                            + ",\"farmers\":" + farmers
                            + ",\"orders\":"  + orders
                            + ",\"gov_api\":{\"status\":" + LAST_GOV_STATUS
                            + ",\"is_live\":" + govLive
                            + ",\"last_sync\":" + ApiResponse.str(LAST_GOV_SYNC_AT)
                            + ",\"records_synced\":" + LAST_GOV_RECORD_COUNT
                            + ",\"using_custom_key\":" + (!DEFAULT_GOV_API_KEY.equals(DATA_GOV_API_KEY))
                            + "}"
                            + ",\"weather_api\":{\"provider\":\"Open-Meteo\",\"https\":true}"
                            + ",\"version\":\"2.1.0\""
                            + ",\"timestamp\":" + ApiResponse.str(now()) + "}";
                sendJSON(ex, 200, ApiResponse.ok(data, "Server is healthy"));
            } catch (Exception e) {
                sendJSON(ex, 200, ApiResponse.ok(
                    "{\"status\":\"ok\",\"uptime_sec\":" + uptimeSec + "}", "Server is running"));
            }
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // POST /api/register — Farmer registration
    // ───────────────────────────────────────────────────────────────────────
    static class RegisterHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            if (!isMethod(ex, "POST")) { sendJSON(ex, 405, ApiResponse.methodNotAllowed()); return; }

            long t0 = System.currentTimeMillis();
            Map<String, String> p = readBody(ex);

            // ── Input validation
            String name     = Validator.sanitizeName(p.getOrDefault("name", ""));
            String phone    = p.getOrDefault("phone", "").trim();
            String location = Validator.sanitize(p.getOrDefault("location", ""));
            String crops    = Validator.sanitize(p.getOrDefault("crops", ""));
            String language = p.getOrDefault("language", "english").toLowerCase().trim();

            String err;
            if ((err = Validator.validateName(name))     != null) { sendJSON(ex, 400, ApiResponse.validationError(err)); return; }
            if ((err = Validator.validatePhone(phone))   != null) { sendJSON(ex, 400, ApiResponse.validationError(err)); return; }
            if ((err = Validator.validateLocation(location)) != null) { sendJSON(ex, 400, ApiResponse.validationError(err)); return; }
            if (crops.isEmpty()) { sendJSON(ex, 400, ApiResponse.validationError("Select at least one crop")); return; }
            if (!Validator.ALLOWED_LANGUAGES.contains(language)) language = "english";

            // ── Check for existing farmer (update profile if returning)
            CsvStore farmers = new CsvStore(DATA_DIR + "/farmers.csv");
            Map<String, String> existing = farmers.findOne("phone", phone);

            String id, pin, hashedPin, token;
            boolean isNew;

            if (existing != null) {
                // Returning farmer — update profile (name, location, crops, language)
                id        = existing.get("id");
                hashedPin = existing.get("pin");
                isNew     = false;
                Map<String, String> updates = new LinkedHashMap<>();
                updates.put("name",     name);
                updates.put("location", location);
                updates.put("crops",    crops);
                updates.put("language", language);
                farmers.updateWhere("id", id, updates);
                pin = null; // don't reveal existing PIN
            } else {
                // New farmer — generate PIN and hash it
                pin = String.format("%04d", new Random().nextInt(10000));
                hashedPin = Auth.hashPin(phone, pin);
                id  = "F" + System.currentTimeMillis();
                isNew = true;

                Map<String, String> row = new LinkedHashMap<>();
                row.put("id",           id);
                row.put("name",         name);
                row.put("phone",        phone);
                row.put("location",     location);
                row.put("crops",        crops);
                row.put("pin",          hashedPin);
                row.put("registeredAt", now());
                row.put("language",     language);
                row.put("trustScore",   "0");
                farmers.append(row);
            }

            // ── Create session token
            token = Auth.createSession(id, "farmer");

            // ── Log registration (no PIN in log)
            Logger.info("REGISTER", "farmer=" + id + " phone=" + phone + " new=" + isNew);

            // ── Build response
            String data = "{\"id\":"     + ApiResponse.str(id)
                        + ",\"name\":"   + ApiResponse.str(name)
                        + ",\"phone\":"  + ApiResponse.str(phone)
                        + ",\"token\":"  + ApiResponse.str(token)
                        + ",\"isNew\":"  + isNew
                        + (isNew && pin != null ? ",\"pin\":" + ApiResponse.str(pin) : "")
                        + "}";
            sendJSON(ex, isNew ? 201 : 200,
                ApiResponse.ok(data, isNew ? "Registration successful" : "Profile updated"));
            Logger.logRequest("POST", "/api/register", isNew ? 201 : 200, t0);
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // POST /api/login — Farmer/Buyer login with rate limiting
    // ───────────────────────────────────────────────────────────────────────
    static class LoginHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            if (!isMethod(ex, "POST")) { sendJSON(ex, 405, ApiResponse.methodNotAllowed()); return; }

            long   t0  = System.currentTimeMillis();
            String ip  = Auth.getClientIP(ex);

            // ── Rate limit check
            if (Auth.isRateLimited(ip)) {
                Logger.warn("RATE_LIMIT", "ip=" + ip + " blocked login");
                sendJSON(ex, 429, ApiResponse.rateLimitError());
                return;
            }

            Map<String, String> p    = readBody(ex);
            String phone = p.getOrDefault("phone", "").trim();
            String pin   = p.getOrDefault("pin",   "").trim();
            String role  = p.getOrDefault("role",  "farmer").toLowerCase().trim();

            // ── Validate inputs
            String err;
            if ((err = Validator.validatePhone(phone)) != null) { sendJSON(ex, 400, ApiResponse.validationError(err)); return; }
            if ((err = Validator.validatePin(pin))     != null) { sendJSON(ex, 400, ApiResponse.validationError(err)); return; }

            Auth.recordAttempt(ip);

            // ── Look up in the appropriate CSV
            String csvPath = "buyer".equals(role) ? DATA_DIR + "/buyers.csv" : DATA_DIR + "/farmers.csv";
            CsvStore store = new CsvStore(csvPath);
            Map<String, String> user = store.findOne("phone", phone);

            if (user == null) {
                Logger.warn("LOGIN_FAIL", "phone=" + phone + " reason=not_found ip=" + ip);
                sendJSON(ex, 401, ApiResponse.unauthorized("Invalid phone number or PIN"));
                return;
            }

            // ── PIN verification (with legacy plain-text migration)
            String storedPin = user.get("pin");
            boolean pinMatch;
            if (Auth.isHashed(storedPin)) {
                // Modern path: compare hashes
                pinMatch = Auth.hashPin(phone, pin).equals(storedPin);
            } else {
                // Legacy path: plain-text PIN (migrate to hash on success)
                pinMatch = pin.equals(storedPin);
                if (pinMatch) {
                    // Migrate to hashed PIN transparently
                    store.updateWhere("phone", phone,
                        Map.of("pin", Auth.hashPin(phone, pin)));
                    Logger.info("PIN_MIGRATE", "phone=" + phone + " migrated to hashed PIN");
                }
            }

            if (!pinMatch) {
                Logger.warn("LOGIN_FAIL", "phone=" + phone + " reason=wrong_pin ip=" + ip);
                sendJSON(ex, 401, ApiResponse.unauthorized("Invalid phone number or PIN"));
                return;
            }

            // ── Successful login
            Auth.clearRateLimit(ip);
            String id    = user.get("id");
            String token = Auth.createSession(id, "buyer".equals(role) ? "buyer" : "farmer");
            Logger.info("LOGIN_OK", "id=" + id + " role=" + role + " ip=" + ip);

            String data = "{\"id\":"       + ApiResponse.str(id)
                        + ",\"name\":"     + ApiResponse.str(user.getOrDefault("name", ""))
                        + ",\"phone\":"    + ApiResponse.str(phone)
                        + ",\"location\":" + ApiResponse.str(user.getOrDefault("location", ""))
                        + ",\"role\":"     + ApiResponse.str("buyer".equals(role) ? "buyer" : "farmer")
                        + ",\"token\":"    + ApiResponse.str(token)
                        + ",\"language\":" + ApiResponse.str(user.getOrDefault("language", "english"))
                        + "}";
            sendJSON(ex, 200, ApiResponse.ok(data, "Login successful"));
            Logger.logRequest("POST", "/api/login", 200, t0);
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // POST /api/auth/logout — Invalidate session token
    // ───────────────────────────────────────────────────────────────────────
    static class LogoutHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            if (!isMethod(ex, "POST")) { sendJSON(ex, 405, ApiResponse.methodNotAllowed()); return; }
            String token = Auth.extractToken(ex);
            if (token != null) Auth.invalidateSession(token);
            sendJSON(ex, 200, ApiResponse.okNull("Logged out successfully"));
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // GET /api/farmers/me   — Get farmer profile  [AUTH]
    // PUT /api/farmers/me   — Update farmer profile [AUTH]
    // ───────────────────────────────────────────────────────────────────────
    static class FarmerMeHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            long t0 = System.currentTimeMillis();

            Map<String, String> session = Auth.requireAuth(ex);
            if (session == null) { sendJSON(ex, 401, ApiResponse.unauthorized("Login required")); return; }

            String userId = session.get("user_id");
            CsvStore farmers = new CsvStore(DATA_DIR + "/farmers.csv");

            if (isMethod(ex, "GET")) {
                Map<String, String> farmer = farmers.findOne("id", userId);
                if (farmer == null) { sendJSON(ex, 404, ApiResponse.notFound("Farmer")); return; }
                // Never expose the hashed PIN in the response
                farmer.remove("pin");
                sendJSON(ex, 200, ApiResponse.ok(CsvStore.mapToJSON(farmer), "Profile loaded"));
                Logger.logRequest("GET", "/api/farmers/me", 200, t0);

            } else if (isMethod(ex, "PUT")) {
                Map<String, String> p = readBody(ex);
                Map<String, String> updates = new LinkedHashMap<>();
                // Only update fields that were provided
                if (!p.getOrDefault("name",     "").isEmpty()) updates.put("name",     Validator.sanitizeName(p.get("name")));
                if (!p.getOrDefault("location", "").isEmpty()) updates.put("location", Validator.sanitize(p.get("location")));
                if (!p.getOrDefault("crops",    "").isEmpty()) updates.put("crops",    Validator.sanitize(p.get("crops")));
                if (!p.getOrDefault("language", "").isEmpty()) updates.put("language", Validator.sanitize(p.get("language")));

                if (updates.isEmpty()) { sendJSON(ex, 400, ApiResponse.validationError("No fields to update")); return; }

                boolean updated = farmers.updateWhere("id", userId, updates);
                if (!updated) { sendJSON(ex, 404, ApiResponse.notFound("Farmer")); return; }

                Map<String, String> farmer = farmers.findOne("id", userId);
                if (farmer != null) farmer.remove("pin");
                sendJSON(ex, 200, ApiResponse.ok(farmer != null ? CsvStore.mapToJSON(farmer) : "{}", "Profile updated"));
                Logger.logRequest("PUT", "/api/farmers/me", 200, t0);
            } else {
                sendJSON(ex, 405, ApiResponse.methodNotAllowed());
            }
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // GET /api/prices — Query price for a specific crop + mandi/district + qty
    // ───────────────────────────────────────────────────────────────────────
    static class PricesHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            if (!isMethod(ex, "GET")) { sendJSON(ex, 405, ApiResponse.methodNotAllowed()); return; }

            long t0 = System.currentTimeMillis();
            Map<String, String> q = Validator.parseQuery(ex.getRequestURI().getQuery());
            String crop     = Validator.sanitize(q.getOrDefault("crop",     "")).trim();
            String variety  = Validator.sanitize(q.getOrDefault("variety",  "")).trim();
            String mandi    = Validator.sanitize(q.getOrDefault("mandi",    "")).trim();
            String district = Validator.sanitize(q.getOrDefault("district", "")).trim();
            String qtyStr   = q.getOrDefault("qty", "1").trim();
            boolean strict  = "true".equalsIgnoreCase(q.getOrDefault("strict", "false"));

            if (crop.isEmpty()) {
                sendJSON(ex, 400, ApiResponse.validationError("The 'crop' query parameter is required"));
                return;
            }

            List<Map<String, String>> cache = getOrRefreshPriceCache();

            // 8-tier priority: exact mandi+variety > exact mandi > district+variety > district > nearby+variety > nearby > state+variety > state
            Map<String, String> exactMandiVar = null, exactMandiGen = null;
            Map<String, String> districtVar   = null, districtGen   = null;
            Map<String, String> nearbyVar     = null, nearbyGen     = null;
            Map<String, String> stateVar      = null, stateGen      = null;

            List<String> nearbyList = getNearbyDistricts(mandi.isEmpty() ? district : mandi);
            Set<String> availableVarieties = new LinkedHashSet<>();

            for (Map<String, String> row : cache) {
                String c = row.getOrDefault("crop", "");
                if (!c.equalsIgnoreCase(crop)) continue;

                String rv = row.getOrDefault("variety", "").trim();
                if (!rv.isEmpty()) availableVarieties.add(rv);

                boolean vMatch = !variety.isEmpty() && varietyMatches(rv, variety);
                String m   = row.getOrDefault("mandi", "");
                String d   = row.getOrDefault("district", "");
                String mkt = row.getOrDefault("market", "");

                if (!mandi.isEmpty() && (m.equalsIgnoreCase(mandi)
                        || m.toLowerCase().contains(mandi.toLowerCase())
                        || d.equalsIgnoreCase(mandi)
                        || mkt.toLowerCase().contains(mandi.toLowerCase()))) {
                    if (vMatch && (exactMandiVar == null || isMoreRecentDate(row.get("date"), exactMandiVar.get("date")))) {
                        exactMandiVar = row;
                    }
                    if (exactMandiGen == null || isMoreRecentDate(row.get("date"), exactMandiGen.get("date"))) {
                        exactMandiGen = row;
                    }
                    continue;
                }
                if (!district.isEmpty() && (d.equalsIgnoreCase(district)
                        || d.toLowerCase().contains(district.toLowerCase())
                        || m.equalsIgnoreCase(district))) {
                    if (vMatch && (districtVar == null || isMoreRecentDate(row.get("date"), districtVar.get("date")))) {
                        districtVar = row;
                    }
                    if (districtGen == null || isMoreRecentDate(row.get("date"), districtGen.get("date"))) {
                        districtGen = row;
                    }
                    continue;
                }
                if (!nearbyList.isEmpty()) {
                    String mdLower = (m + " " + d).toLowerCase();
                    for (String nb : nearbyList) {
                        if (mdLower.contains(nb)) {
                            if (vMatch && (nearbyVar == null || isMoreRecentDate(row.get("date"), nearbyVar.get("date")))) {
                                nearbyVar = row;
                            }
                            if (nearbyGen == null || isMoreRecentDate(row.get("date"), nearbyGen.get("date"))) {
                                nearbyGen = row;
                            }
                            break;
                        }
                    }
                }
                if (vMatch && (stateVar == null || isMoreRecentDate(row.get("date"), stateVar.get("date")))) {
                    stateVar = row;
                }
                if (stateGen == null || isMoreRecentDate(row.get("date"), stateGen.get("date"))) {
                    stateGen = row;
                }
            }

            Map<String, String> found = null;
            String matchedBy = "none";
            boolean varietyMatched = false;

            if (exactMandiVar != null)      { found = exactMandiVar; matchedBy = "exact_mandi";     varietyMatched = true; }
            else if (exactMandiGen != null) { found = exactMandiGen; matchedBy = "exact_mandi";     varietyMatched = variety.isEmpty(); }
            else if (districtVar != null)   { found = districtVar;   matchedBy = "district";        varietyMatched = true; }
            else if (districtGen != null)   { found = districtGen;   matchedBy = "district";        varietyMatched = variety.isEmpty(); }
            else if (!strict) {
                if (nearbyVar != null)      { found = nearbyVar;     matchedBy = "nearby_district"; varietyMatched = true; }
                else if (nearbyGen != null) { found = nearbyGen;     matchedBy = "nearby_district"; varietyMatched = variety.isEmpty(); }
                else if (stateVar != null)  { found = stateVar;      matchedBy = "state_fallback";  varietyMatched = true; }
                else if (stateGen != null)  { found = stateGen;      matchedBy = "state_fallback";  varietyMatched = variety.isEmpty(); }
            }

            if (found == null) {
                String msg = strict
                    ? "No APMC arrival reported for " + crop + (variety.isEmpty() ? "" : " (" + variety + ")") + " in " + (mandi.isEmpty() ? district : mandi) + "."
                    : "No APMC price record found for crop: " + crop;
                sendJSON(ex, 404, ApiResponse.notFound(msg));
                Logger.logRequest("GET", "/api/prices", 404, t0);
                return;
            }

            double qty   = Math.max(1.0, parseDouble(qtyStr, 1.0));
            double min   = parseDouble(found.getOrDefault("min_price", "0"), 0);
            double max   = parseDouble(found.getOrDefault("max_price", "0"), 0);
            double modal = parseDouble(found.getOrDefault("modal_price", "0"), 0);
            double total = modal * qty;

            boolean isLive = (LAST_GOV_STATUS == 200) && (System.currentTimeMillis() - LAST_GOV_FETCH_TIME < 24L * 3600 * 1000);
            String actualMandi = found.getOrDefault("mandi", "Tamil Nadu");
            String actualDist  = found.getOrDefault("district", actualMandi);
            if (actualDist.isEmpty()) actualDist = actualMandi;
            String actualMkt   = found.getOrDefault("market", actualMandi + " APMC");
            if (actualMkt.isEmpty()) actualMkt = actualMandi + " APMC";
            String actualVar   = found.getOrDefault("variety", "").trim();

            String source = isLive
                ? "Government APMC Agmarknet (data.gov.in Live)"
                : "APMC Cached Dataset (data.gov.in rate-limited/cached)";

            StringBuilder varArr = new StringBuilder("[");
            boolean vf = true;
            for (String av : availableVarieties) {
                if (!vf) varArr.append(",");
                varArr.append(ApiResponse.str(av));
                vf = false;
            }
            varArr.append("]");

            String data = "{"
                + "\"crop\":"               + ApiResponse.str(found.getOrDefault("crop", crop))
                + ",\"variety\":"           + ApiResponse.str(actualVar)
                + ",\"requested_variety\":" + ApiResponse.str(variety)
                + ",\"variety_matched\":"   + varietyMatched
                + ",\"available_varieties\":" + varArr.toString()
                + ",\"mandi\":"             + ApiResponse.str(actualMandi)
                + ",\"requested_mandi\":"   + ApiResponse.str(mandi)
                + ",\"matched_by\":"        + ApiResponse.str(matchedBy)
                + ",\"district\":"          + ApiResponse.str(actualDist)
                + ",\"market\":"            + ApiResponse.str(actualMkt)
                + ",\"min_price\":"         + min
                + ",\"max_price\":"         + max
                + ",\"modal_price\":"       + modal
                + ",\"unit\":\"INR/kg\""
                + ",\"quantity\":"          + qty
                + ",\"total\":"             + String.format(Locale.US, "%.2f", total)
                + ",\"date\":"              + ApiResponse.str(found.getOrDefault("date", today()))
                + ",\"is_live\":"           + isLive
                + ",\"last_synced\":"       + ApiResponse.str(LAST_GOV_SYNC_AT)
                + ",\"source\":"            + ApiResponse.str(source)
                + "}";

            sendJSON(ex, 200, ApiResponse.ok(data, isLive ? "Live APMC price fetched" : "Cached APMC price loaded"));
            Logger.logRequest("GET", "/api/prices", 200, t0);
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // GET /api/prices/varieties — List real varieties available per crop/mandi
    // ───────────────────────────────────────────────────────────────────────
    static class PricesVarietiesHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            if (!isMethod(ex, "GET")) { sendJSON(ex, 405, ApiResponse.methodNotAllowed()); return; }

            Map<String, String> q = Validator.parseQuery(ex.getRequestURI().getQuery());
            String crop  = Validator.sanitize(q.getOrDefault("crop", "")).trim();
            String mandi = Validator.sanitize(q.getOrDefault("mandi", "")).trim();

            Map<String, Map<String, String>> byVar = new LinkedHashMap<>();
            for (Map<String, String> row : getOrRefreshPriceCache()) {
                if (!crop.isEmpty() && !crop.equalsIgnoreCase(row.getOrDefault("crop", ""))) continue;
                if (!mandi.isEmpty() && !mandi.equalsIgnoreCase(row.getOrDefault("mandi", ""))
                        && !mandi.equalsIgnoreCase(row.getOrDefault("district", ""))) continue;
                String v = row.getOrDefault("variety", "Standard").trim();
                if (v.isEmpty()) v = "Standard";
                String k = (row.getOrDefault("crop", "") + "|" + v + "|" + row.getOrDefault("mandi", "")).toLowerCase();
                byVar.put(k, row);
            }
            sendJSON(ex, 200, ApiResponse.ok(CsvStore.listToJSON(new ArrayList<>(byVar.values())), "Varieties loaded"));
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // GET /api/prices/status — Truthful APMC API availability & freshness status
    // ───────────────────────────────────────────────────────────────────────
    static class PricesStatusHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            if (!isMethod(ex, "GET")) { sendJSON(ex, 405, ApiResponse.methodNotAllowed()); return; }

            boolean isLive = (LAST_GOV_STATUS == 200) && (System.currentTimeMillis() - LAST_GOV_FETCH_TIME < 24L * 3600 * 1000);
            String data = "{"
                + "\"gov_api_provider\":\"data.gov.in (Agmarknet Daily APMC)\""
                + ",\"resource_id\":"    + ApiResponse.str(DATA_GOV_RESOURCE_ID)
                + ",\"https\":true"
                + ",\"key_configured\":" + (DATA_GOV_API_KEY != null && !DATA_GOV_API_KEY.isEmpty())
                + ",\"using_custom_key\":" + (!DEFAULT_GOV_API_KEY.equals(DATA_GOV_API_KEY))
                + ",\"last_http_status\":" + LAST_GOV_STATUS
                + ",\"is_live\":"        + isLive
                + ",\"last_sync_at\":"   + ApiResponse.str(LAST_GOV_SYNC_AT)
                + ",\"cached_rows\":"    + PRICE_CACHE.size()
                + "}";
            sendJSON(ex, 200, ApiResponse.ok(data, "APMC API status"));
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // GET /api/prices/summary — Summary across commodities for a mandi
    // ───────────────────────────────────────────────────────────────────────
    static class PricesSummaryHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            if (!isMethod(ex, "GET")) { sendJSON(ex, 405, ApiResponse.methodNotAllowed()); return; }

            long t0 = System.currentTimeMillis();
            Map<String, String> q = Validator.parseQuery(ex.getRequestURI().getQuery());
            String mandi = Validator.sanitize(q.getOrDefault("mandi", "Coimbatore")).trim();
            if ("true".equalsIgnoreCase(q.get("refresh"))) {
                if (LAST_GOV_STATUS != 200 && (System.currentTimeMillis() - LAST_GOV_ATTEMPT_TIME > 30_000L)) {
                    LAST_GOV_ATTEMPT_TIME = 0;
                }
                syncGovMandiPrices();
            }

            List<Map<String, String>> prices = getOrRefreshPriceCache();
            List<String> nearbyList = getNearbyDistricts(mandi);
            Map<String, Map<String, String>> byCrop = new LinkedHashMap<>();
            Map<String, Integer> bestRank = new LinkedHashMap<>();
            for (Map<String, String> row : prices) {
                String c = row.getOrDefault("crop", "");
                if (c.isEmpty()) continue;
                String m = row.getOrDefault("mandi", "");
                String d = row.getOrDefault("district", "");
                String key = c.toLowerCase();

                int rank = 3; // state fallback
                if (!mandi.isEmpty() && (m.equalsIgnoreCase(mandi) || d.equalsIgnoreCase(mandi))) {
                    rank = 1; // exact mandi
                } else {
                    String mdLower = (m + " " + d).toLowerCase();
                    for (String nb : nearbyList) {
                        if (mdLower.contains(nb)) { rank = 2; break; }
                    }
                }

                int prevRank = bestRank.getOrDefault(key, 99);
                Map<String, String> prevRow = byCrop.get(key);
                if (rank < prevRank || (rank == prevRank && prevRow != null && isMoreRecentDate(row.get("date"), prevRow.get("date")))) {
                    bestRank.put(key, rank);
                    byCrop.put(key, row);
                }
            }

            // Read history once for authentic trend calculation
            List<Map<String, String>> allHistory = new CsvStore(DATA_DIR + "/price_history.csv").readAll();
            boolean isLive = (LAST_GOV_STATUS == 200) && (System.currentTimeMillis() - LAST_GOV_FETCH_TIME < 24L * 3600 * 1000);

            StringBuilder arr = new StringBuilder("[");
            boolean first = true;
            for (Map<String, String> row : byCrop.values()) {
                if (!first) arr.append(",");
                String crop  = row.getOrDefault("crop", "");
                String rowM  = row.getOrDefault("mandi", mandi);
                double min   = parseDouble(row.getOrDefault("min_price",   "0"), 0);
                double max   = parseDouble(row.getOrDefault("max_price",   "0"), 0);
                double modal = parseDouble(row.getOrDefault("modal_price", "0"), 0);

                List<Double> series = extractSeries(allHistory, crop, rowM);
                String trend = "stable";
                double trendPct = 0.0;
                if (series.size() >= 2) {
                    double prev = series.get(series.size() - 2);
                    if (prev > 0) {
                        trendPct = Math.round(((modal - prev) / prev) * 1000.0) / 10.0;
                        if (modal > prev) trend = "up";
                        else if (modal < prev) trend = "down";
                    }
                }

                arr.append("{\"crop\":"        + ApiResponse.str(crop)
                         + ",\"variety\":"     + ApiResponse.str(row.getOrDefault("variety", ""))
                         + ",\"mandi\":"       + ApiResponse.str(rowM)
                         + ",\"district\":"    + ApiResponse.str(row.getOrDefault("district", rowM))
                         + ",\"min\":"         + min
                         + ",\"max\":"         + max
                         + ",\"modal\":"       + modal
                         + ",\"trend\":"       + ApiResponse.str(trend)
                         + ",\"trend_percent\":" + String.format(Locale.US, "%.1f", trendPct)
                         + ",\"is_live\":"     + isLive
                         + ",\"date\":"        + ApiResponse.str(row.getOrDefault("date", today()))
                         + "}");
                first = false;
            }
            arr.append("]");
            sendJSON(ex, 200, ApiResponse.ok(arr.toString(), "Price summary loaded"));
            Logger.logRequest("GET", "/api/prices/summary", 200, t0);
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // POST or GET /api/prices/predict — District-Level Regression + Advisory Link
    // ───────────────────────────────────────────────────────────────────────
    static class PricesPredictHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            if (!isMethod(ex, "POST") && !isMethod(ex, "GET")) { sendJSON(ex, 405, ApiResponse.methodNotAllowed()); return; }

            long t0 = System.currentTimeMillis();
            Map<String, String> p = isMethod(ex, "POST") ? readBody(ex) : new LinkedHashMap<>();
            Map<String, String> q = Validator.parseQuery(ex.getRequestURI().getQuery());
            String crop    = Validator.sanitize(p.getOrDefault("crop",    q.getOrDefault("crop", ""))).trim();
            String variety = Validator.sanitize(p.getOrDefault("variety", q.getOrDefault("variety", ""))).trim();
            String mandi   = Validator.sanitize(p.getOrDefault("mandi",   q.getOrDefault("mandi", ""))).trim();
            if (crop.isEmpty()) {
                sendJSON(ex, 400, ApiResponse.validationError("The 'crop' parameter is required"));
                return;
            }

            // Look up current modal from active cache (exact mandi+variety > exact mandi > nearby > state fallback)
            double currentModal = 0;
            String matchedMandi = mandi;
            String canonicalCrop = crop;
            int bestModalRank = 99;
            List<String> nearbyPredList = getNearbyDistricts(mandi);
            Map<String, String> bestModalRow = null;
            for (Map<String, String> row : getOrRefreshPriceCache()) {
                if (crop.equalsIgnoreCase(row.getOrDefault("crop", ""))) {
                    canonicalCrop = row.getOrDefault("crop", crop);
                    String rowM = row.getOrDefault("mandi", "");
                    String rowD = row.getOrDefault("district", "");
                    String rowV = row.getOrDefault("variety", "");
                    boolean vMatch = !variety.isEmpty() && varietyMatches(rowV, variety);
                    int baseRank = 5;
                    if (!mandi.isEmpty() && (mandi.equalsIgnoreCase(rowM) || mandi.equalsIgnoreCase(rowD))) {
                        baseRank = 1;
                    } else {
                        String mdLower = (rowM + " " + rowD).toLowerCase();
                        for (String nb : nearbyPredList) {
                            if (mdLower.contains(nb)) { baseRank = 3; break; }
                        }
                    }
                    int rank = vMatch ? baseRank : (baseRank + 1);
                    if (rank < bestModalRank || (rank == bestModalRank && bestModalRow != null && isMoreRecentDate(row.get("date"), bestModalRow.get("date")))) {
                        double val = parseDouble(row.get("modal_price"), 0);
                        if (val > 0) {
                            bestModalRank = rank;
                            bestModalRow = row;
                            currentModal = val;
                            matchedMandi = rowM;
                        }
                    }
                }
            }

            if (currentModal <= 0) {
                sendJSON(ex, 404, ApiResponse.notFound("No APMC price data available to predict for crop: " + crop));
                Logger.logRequest("POST", "/api/prices/predict", 404, t0);
                return;
            }

            // Build deduplicated time series from price_history.csv (mandi-specific first, else state aggregate)
            List<Map<String, String>> allHistory = new CsvStore(DATA_DIR + "/price_history.csv").readAll();
            List<Double> mandiSeries = extractSeries(allHistory, canonicalCrop, matchedMandi);
            String scope = "mandi_specific";
            List<Double> series = mandiSeries;
            if (series.size() < 3) {
                List<Double> stateSeries = extractSeries(allHistory, canonicalCrop, "");
                if (stateSeries.size() > series.size()) {
                    series = stateSeries;
                    scope = "state_aggregate";
                }
            }

            // Anchor on latest currentModal if different from last point
            if (series.isEmpty() || Math.abs(series.get(series.size() - 1) - currentModal) > 0.01) {
                series = new ArrayList<>(series);
                series.add(currentModal);
            }

            double predicted = currentModal;
            double confidence = 0;
            String trend = "stable";

            if (series.size() >= 2) {
                int n = Math.min(series.size(), 14);
                List<Double> recent = series.subList(series.size() - n, series.size());
                double sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0;
                for (int i = 0; i < recent.size(); i++) {
                    double x = i + 1;
                    double y = recent.get(i);
                    sumX  += x;
                    sumY  += y;
                    sumXY += x * y;
                    sumX2 += x * x;
                    sumY2 += y * y;
                }
                int N = recent.size();
                double denom = (N * sumX2 - sumX * sumX);
                double slope = denom != 0 ? (N * sumXY - sumX * sumY) / denom : 0;
                double intercept = (sumY - slope * sumX) / N;
                double rawPred = Math.max(1.0, intercept + slope * (N + 1));

                // Clamp single-day jump to +/-15% of current modal for realistic agricultural bounds
                predicted = Math.max(currentModal * 0.85, Math.min(currentModal * 1.15, rawPred));

                double varX = N * sumX2 - sumX * sumX;
                double varY = N * sumY2 - sumY * sumY;
                double r2;
                if (varY == 0) {
                    r2 = 0.75; // flat historical price series
                } else {
                    double r = (N * sumXY - sumX * sumY) / Math.sqrt(varX * varY);
                    r2 = r * r;
                }
                // Scale confidence by sample size + R^2 (2 points -> low confidence, >=6 points -> higher)
                double sampleFactor = Math.min(1.0, N / 6.0);
                confidence = Math.round(Math.max(40, Math.min(95, (r2 * 60 + 35) * sampleFactor)));
                double pctMove = ((predicted - currentModal) / currentModal) * 100.0;
                trend = pctMove > 1.0 ? "up" : pctMove < -1.0 ? "down" : "stable";
            } else {
                confidence = 35;
            }

            // Link prediction to upcoming festival demand if within 30 days
            String festivalNote = "";
            try {
                List<Map<String, String>> fests = loadComputedFestivals();
                for (Map<String, String> f : fests) {
                    long daysAway = (long) parseDouble(f.get("days_away"), 999);
                    String impactCrop = f.getOrDefault("impact_crop", "");
                    if (daysAway >= 0 && daysAway <= 30 && impactCrop.toLowerCase().contains(canonicalCrop.toLowerCase())) {
                        festivalNote = f.get("festival") + " in " + daysAway + " days (" + f.get("impact_percent") + "% demand factor)";
                        break;
                    }
                }
            } catch (Exception ignored) {}

            double changePct = currentModal > 0 ? Math.round(((predicted - currentModal) / currentModal) * 1000.0) / 10.0 : 0.0;
            String advice = generateAdvice(trend, predicted, currentModal, canonicalCrop, festivalNote);
            boolean isLive = (LAST_GOV_STATUS == 200) && (System.currentTimeMillis() - LAST_GOV_FETCH_TIME < 24L * 3600 * 1000);

            String data = "{"
                + "\"crop\":"           + ApiResponse.str(canonicalCrop)
                + ",\"mandi\":"         + ApiResponse.str(matchedMandi.isEmpty() ? "Tamil Nadu" : matchedMandi)
                + ",\"current\":"       + String.format(Locale.US, "%.2f", currentModal)
                + ",\"predicted\":"     + String.format(Locale.US, "%.2f", predicted)
                + ",\"change_percent\":" + String.format(Locale.US, "%.1f", changePct)
                + ",\"trend\":"         + ApiResponse.str(trend)
                + ",\"confidence\":"    + String.format(Locale.US, "%.0f", confidence)
                + ",\"data_points\":"   + series.size()
                + ",\"scope\":"         + ApiResponse.str(scope)
                + ",\"festival_note\":" + ApiResponse.str(festivalNote)
                + ",\"is_live\":"       + isLive
                + ",\"advice\":"        + ApiResponse.str(advice)
                + "}";
            sendJSON(ex, 200, ApiResponse.ok(data, "Prediction generated from APMC time-series"));
            Logger.logRequest("POST", "/api/prices/predict", 200, t0);
        }

        private String generateAdvice(String trend, double pred, double current, String crop, String festivalNote) {
            String base;
            if ("up".equals(trend))
                base = "Prices for " + crop + " are trending upward (₹" + Math.round(current) + " → ₹" + Math.round(pred) + "/kg). Consider holding for 24-48 hours.";
            else if ("down".equals(trend))
                base = "Prices for " + crop + " show downward pressure (₹" + Math.round(current) + " → ₹" + Math.round(pred) + "/kg). Consider selling harvested lot today.";
            else
                base = "Market rates for " + crop + " are stable around ₹" + Math.round(current) + "/kg. Proceed based on harvest readiness.";
            if (!festivalNote.isEmpty()) base += " Seasonal alert: " + festivalNote + ".";
            return base;
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // GET /api/weather — Real-Time Weather & Soil Moisture via Open-Meteo API
    // ───────────────────────────────────────────────────────────────────────
    static class WeatherHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            if (!isMethod(ex, "GET")) { sendJSON(ex, 405, ApiResponse.methodNotAllowed()); return; }

            long t0 = System.currentTimeMillis();
            Map<String, String> q = Validator.parseQuery(ex.getRequestURI().getQuery());
            double lat = parseDouble(q.get("lat"), 11.0168); // default to Coimbatore
            double lng = parseDouble(q.get("lng"), 76.9558);
            String district = Validator.sanitize(q.getOrDefault("district", "Coimbatore")).trim();
            if (district.isEmpty()) district = "Coimbatore";

            String cacheKey = String.format(Locale.US, "%.2f,%.2f:%s", lat, lng, district.toLowerCase());
            Long cachedAt = WEATHER_CACHE_TIME.get(cacheKey);
            String cachedJson = WEATHER_CACHE_JSON.get(cacheKey);
            if (cachedAt != null && cachedJson != null && (System.currentTimeMillis() - cachedAt < WEATHER_CACHE_TTL)) {
                sendJSON(ex, 200, ApiResponse.ok(cachedJson, "Real-time weather loaded (cached)"));
                Logger.logRequest("GET", "/api/weather", 200, t0);
                return;
            }

            try {
                HttpClient client = HttpClient.newBuilder()
                    .connectTimeout(Duration.ofSeconds(4))
                    .build();
                String url = "https://api.open-meteo.com/v1/forecast?latitude=" + lat
                    + "&longitude=" + lng
                    + "&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,precipitation"
                    + "&hourly=soil_moisture_0_to_1cm,soil_temperature_0cm"
                    + "&forecast_days=1&timezone=Asia%2FKolkata";
                HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(6))
                    .GET()
                    .build();
                HttpResponse<String> resp = client.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() == 200) {
                    String body = resp.body();
                    int curIdx = body.indexOf("\"current\":");
                    if (curIdx != -1) {
                        int bOpen = body.indexOf('{', curIdx);
                        int bClose = body.indexOf('}', bOpen);
                        if (bOpen != -1 && bClose != -1) {
                            String curJson = body.substring(bOpen, bClose + 1);
                            Map<String, String> cur = parseJSON(curJson);
                            double temp = parseDouble(cur.get("temperature_2m"), Double.NaN);
                            double hum  = parseDouble(cur.get("relative_humidity_2m"), Double.NaN);
                            double wind = parseDouble(cur.get("wind_speed_10m"), 0.0);
                            double rain = parseDouble(cur.get("precipitation"), 0.0);
                            int wCode   = (int) parseDouble(cur.get("weather_code"), 0);

                            if (!Double.isNaN(temp) && !Double.isNaN(hum)) {
                                int istHour = ZonedDateTime.now(ZoneId.of("Asia/Kolkata")).getHour();
                                double soilMoistRatio = extractHourlyArrayValue(body, "soil_moisture_0_to_1cm", istHour, -1.0);
                                double soilTempC      = extractHourlyArrayValue(body, "soil_temperature_0cm", istHour, Double.NaN);
                                String soilMoistStr   = soilMoistRatio >= 0
                                    ? Math.round(soilMoistRatio * 100.0) + "%"
                                    : "N/A";
                                String soilTempStr    = !Double.isNaN(soilTempC)
                                    ? String.format(Locale.US, "%.1f°C", soilTempC)
                                    : "N/A";

                                String condEn = "Clear", condTa = "தெளிவான வானம்", condHi = "साफ मौसम", icon = "☀️";
                                if (wCode >= 1 && wCode <= 3) {
                                    condEn = "Partly Cloudy"; condTa = "மேகமூட்டம்"; condHi = "आंशिक बादल"; icon = "⛅";
                                } else if (wCode >= 45 && wCode <= 48) {
                                    condEn = "Foggy & Dewy"; condTa = "பனிமூட்டம்"; condHi = "कोहरा"; icon = "🌫️";
                                } else if (wCode >= 51 && wCode <= 67) {
                                    condEn = "Rain Shower"; condTa = "மழைப் பொழிவு"; condHi = "वर्षा"; icon = "🌧️";
                                } else if (wCode >= 80) {
                                    condEn = "Heavy Rain"; condTa = "கனமழை"; condHi = "भारी बारिश"; icon = "⛈️";
                                }

                                String advEn, advTa, advHi;
                                if (rain > 1.5) {
                                    advEn = "Rain detected (" + rain + "mm). Delay spraying & protect harvested produce.";
                                    advTa = "மழை பதிவாகியுள்ளது (" + rain + "mm). பூச்சிக்கொல்லி தெளிப்பதை தள்ளிப்போடவும்.";
                                    advHi = "बारिश दर्ज (" + rain + "mm). कीटनाशक छिड़काव स्थगित करें।";
                                } else if (hum > 85) {
                                    advEn = "High humidity (" + (int)hum + "%). Inspect crops for fungal risk.";
                                    advTa = "அதிக ஈரப்பதம் (" + (int)hum + "%). பூஞ்சான் நோய் தாக்கம் உன்னிப்பாக கண்காணிக்கவும்.";
                                    advHi = "अधिक आर्द्रता (" + (int)hum + "%). फंगल रोग से बचाव हेतु निगरानी रखें।";
                                } else if (temp > 33) {
                                    advEn = "High temperature (" + temp + "°C). Run drip irrigation early morning to protect root zone.";
                                    advTa = "அதிக வெப்பநிலை (" + temp + "°C). வேர் வெப்பத்தை குறைக்க அதிகாலை நீர் பாய்ச்சவும்.";
                                    advHi = "उच्च तापमान (" + temp + "°C). सुबह ड्रिप सिंचाई करें।";
                                } else {
                                    advEn = "Favorable weather (" + temp + "°C, soil moisture " + soilMoistStr + "). Good window for harvest and mandi transport.";
                                    advTa = "சாதகமான வானிலை (" + temp + "°C, மண் ஈரப்பதம் " + soilMoistStr + "). அறுவடை செய்து மண்டிக்கு அனுப்ப உகந்த நேரம்.";
                                    advHi = "अनुकूल मौसम (" + temp + "°C). फसल कटाई और मंडी परिवहन के लिए सही समय।";
                                }

                                String outData = "{"
                                    + "\"available\":true"
                                    + ",\"is_live\":true"
                                    + ",\"temperature\":"      + temp
                                    + ",\"humidity\":"         + hum
                                    + ",\"wind_speed\":"       + wind
                                    + ",\"precipitation\":"    + rain
                                    + ",\"weather_code\":"     + wCode
                                    + ",\"soil_moisture\":"    + ApiResponse.str(soilMoistStr)
                                    + ",\"soil_temperature\":" + ApiResponse.str(soilTempStr)
                                    + ",\"condition\":"        + ApiResponse.str(condEn)
                                    + ",\"condition_ta\":"     + ApiResponse.str(condTa)
                                    + ",\"condition_hi\":"     + ApiResponse.str(condHi)
                                    + ",\"icon\":"             + ApiResponse.str(icon)
                                    + ",\"district\":"         + ApiResponse.str(district)
                                    + ",\"advisory\":"         + ApiResponse.str(advEn)
                                    + ",\"advisory_ta\":"      + ApiResponse.str(advTa)
                                    + ",\"advisory_hi\":"      + ApiResponse.str(advHi)
                                    + ",\"source\":"           + ApiResponse.str("Open-Meteo Real-Time Weather")
                                    + ",\"timestamp\":"        + ApiResponse.str(now())
                                    + "}";

                                WEATHER_CACHE_JSON.put(cacheKey, outData);
                                WEATHER_CACHE_TIME.put(cacheKey, System.currentTimeMillis());

                                sendJSON(ex, 200, ApiResponse.ok(outData, "Real-time weather loaded"));
                                Logger.logRequest("GET", "/api/weather", 200, t0);
                                return;
                            }
                        }
                    }
                }
            } catch (Exception e) {
                Logger.warn("WEATHER", "Open-Meteo fetch failed: " + e.getMessage());
            }

            // Honest unavailable response — no fake weather readings
            String outUnavailable = "{"
                + "\"available\":false"
                + ",\"is_live\":false"
                + ",\"district\":" + ApiResponse.str(district)
                + ",\"advisory\":\"Live weather feed temporarily unavailable. Please retry shortly.\""
                + ",\"advisory_ta\":\"நேரலை வானிலை சேவை தற்காலிகமாக கிடைக்கவில்லை. சற்று நேரத்தில் மீண்டும் முயற்சிக்கவும்.\""
                + ",\"advisory_hi\":\"लाइव मौसम डेटा अभी उपलब्ध नहीं है। कृपया थोड़ी देर बाद पुनः प्रयास करें।\""
                + ",\"source\":\"Open-Meteo Unavailable\""
                + ",\"timestamp\":" + ApiResponse.str(now())
                + "}";
            sendJSON(ex, 503, "{\"success\":false,\"data\":" + outUnavailable + ",\"message\":\"Real-time weather service unavailable\",\"code\":\"WEATHER_UNAVAILABLE\"}");
            Logger.logRequest("GET", "/api/weather", 503, t0);
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // GET  /api/orders — List orders (paginated, filterable) [AUTH optional]
    // POST /api/orders — Create a new trade listing          [AUTH]
    // DELETE /api/orders — Cancel/delete an order           [AUTH]
    // ───────────────────────────────────────────────────────────────────────
    static class OrdersHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            long t0 = System.currentTimeMillis();
            CsvStore orders = new CsvStore(DATA_DIR + "/orders.csv");

            // ── GET — List orders ─────────────────────────────────────────
            if (isMethod(ex, "GET")) {
                Map<String, String> q      = Validator.parseQuery(ex.getRequestURI().getQuery());
                int[]  pg          = Validator.parsePagination(q.get("page"), q.get("limit"));
                String filterFarmer = q.getOrDefault("farmer_id", "");
                String filterBuyer  = q.getOrDefault("buyer_id",  "");
                String filterStatus = q.getOrDefault("status",    "");
                String filterCrop   = q.getOrDefault("crop",      "");

                List<Map<String, String>> all = orders.readAll();
                // Apply filters
                List<Map<String, String>> filtered = new ArrayList<>();
                for (Map<String, String> row : all) {
                    if (!filterFarmer.isEmpty() && !filterFarmer.equals(row.get("farmer_id"))) continue;
                    if (!filterBuyer.isEmpty()  && !filterBuyer.equals(row.get("buyer_id")))   continue;
                    if (!filterStatus.isEmpty() && !filterStatus.equalsIgnoreCase(row.get("status"))) continue;
                    if (!filterCrop.isEmpty()   && !filterCrop.equalsIgnoreCase(row.get("crop")))     continue;
                    filtered.add(row);
                }
                int total = filtered.size();
                int from  = (pg[0] - 1) * pg[1];
                int to    = Math.min(from + pg[1], total);
                List<Map<String, String>> page = from < total ? filtered.subList(from, to) : new ArrayList<>();

                sendJSON(ex, 200, ApiResponse.okPaged(CsvStore.listToJSON(page), total, pg[0], pg[1]));
                Logger.logRequest("GET", "/api/orders", 200, t0);

            // ── POST — Create order ───────────────────────────────────────
            } else if (isMethod(ex, "POST")) {
                Map<String, String> session = Auth.requireAuth(ex);
                if (session == null) { sendJSON(ex, 401, ApiResponse.unauthorized("Login required to post listings")); return; }

                Map<String, String> p = readBody(ex);
                String farmerId   = session.get("user_id");
                String crop       = Validator.sanitize(p.getOrDefault("crop",       "")).trim();
                String variety    = Validator.sanitize(p.getOrDefault("variety",    "")).trim();
                String qtyStr     = p.getOrDefault("quantity_kg",  "").trim();
                String priceStr   = p.getOrDefault("price_per_kg", "").trim();
                String mandi      = Validator.sanitize(p.getOrDefault("mandi",      "")).trim();
                String grade      = Validator.sanitize(p.getOrDefault("grade",      "Grade A"));
                String payment    = Validator.sanitize(p.getOrDefault("payment",    "Cash"));
                String transport  = Validator.sanitize(p.getOrDefault("transport",  "Farmer delivers"));

                String err;
                if ((err = Validator.validateQuantity(qtyStr)) != null) { sendJSON(ex, 400, ApiResponse.validationError(err)); return; }
                if ((err = Validator.validatePrice(priceStr))  != null) { sendJSON(ex, 400, ApiResponse.validationError(err)); return; }
                if (crop.isEmpty()) { sendJSON(ex, 400, ApiResponse.validationError("Crop is required")); return; }
                if (mandi.isEmpty()) { sendJSON(ex, 400, ApiResponse.validationError("Mandi is required")); return; }

                double qty   = parseDouble(qtyStr,   0);
                double price = parseDouble(priceStr, 0);
                double total = qty * price;

                String orderId = "ORD" + (100000 + new Random().nextInt(900000));
                Map<String, String> row = new LinkedHashMap<>();
                row.put("order_id",    orderId);
                row.put("farmer_id",   farmerId);
                row.put("crop",        crop);
                row.put("variety",     variety);
                row.put("quantity_kg", qtyStr);
                row.put("price_per_kg",priceStr);
                row.put("total",       String.format("%.2f", total));
                row.put("mandi",       mandi);
                row.put("status",      "listed");
                row.put("date",        today());
                row.put("grade",       grade);
                row.put("payment",     payment);
                row.put("transport",   transport);
                row.put("buyer_id",    "");
                orders.append(row);

                String data = "{\"order_id\":" + ApiResponse.str(orderId)
                            + ",\"total\":"    + String.format("%.2f", total) + "}";
                sendJSON(ex, 201, ApiResponse.ok(data, "Order created successfully"));
                Logger.logRequest("POST", "/api/orders", 201, t0);

            // ── DELETE — Cancel an order ──────────────────────────────────
            } else if (isMethod(ex, "DELETE")) {
                Map<String, String> session = Auth.requireAuth(ex);
                if (session == null) { sendJSON(ex, 401, ApiResponse.unauthorized("Login required")); return; }

                Map<String, String> q = Validator.parseQuery(ex.getRequestURI().getQuery());
                String orderId  = q.getOrDefault("order_id", "").trim();
                if (orderId.isEmpty()) { sendJSON(ex, 400, ApiResponse.validationError("order_id is required")); return; }

                Map<String, String> order = orders.findOne("order_id", orderId);
                if (order == null) { sendJSON(ex, 404, ApiResponse.notFound("Order " + orderId)); return; }

                // Farmers may only cancel their own orders
                String userId = session.get("user_id");
                if (!userId.equals(order.get("farmer_id")) && !userId.equals(order.get("buyer_id"))) {
                    sendJSON(ex, 403, ApiResponse.forbidden("You can only cancel your own orders")); return;
                }
                orders.updateWhere("order_id", orderId, Map.of("status", "cancelled"));
                sendJSON(ex, 200, ApiResponse.okNull("Order cancelled"));
                Logger.logRequest("DELETE", "/api/orders?order_id=" + orderId, 200, t0);
            } else {
                sendJSON(ex, 405, ApiResponse.methodNotAllowed());
            }
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // POST /api/orders/update — Update order status + buyer assignment [AUTH]
    // ───────────────────────────────────────────────────────────────────────
    static class UpdateOrderHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            if (!isMethod(ex, "POST")) { sendJSON(ex, 405, ApiResponse.methodNotAllowed()); return; }

            long t0 = System.currentTimeMillis();
            Map<String, String> session = Auth.requireAuth(ex);
            if (session == null) { sendJSON(ex, 401, ApiResponse.unauthorized("Login required")); return; }

            Map<String, String> p     = readBody(ex);
            String orderId  = Validator.sanitize(p.getOrDefault("order_id", "")).trim();
            String status   = Validator.sanitize(p.getOrDefault("status",   "")).trim();
            String buyerId  = Validator.sanitize(p.getOrDefault("buyer_id", "")).trim();

            if (orderId.isEmpty() || status.isEmpty()) {
                sendJSON(ex, 400, ApiResponse.validationError("order_id and status are required")); return;
            }
            String err = Validator.validateStatus(status);
            if (err != null) { sendJSON(ex, 400, ApiResponse.validationError(err)); return; }

            CsvStore orders = new CsvStore(DATA_DIR + "/orders.csv");
            Map<String, String> order = orders.findOne("order_id", orderId);
            if (order == null) { sendJSON(ex, 404, ApiResponse.notFound("Order " + orderId)); return; }

            Map<String, String> updates = new LinkedHashMap<>();
            updates.put("status", status);
            if (!buyerId.isEmpty()) updates.put("buyer_id", buyerId);
            orders.updateWhere("order_id", orderId, updates);

            sendJSON(ex, 200, ApiResponse.okNull("Order updated to " + status));
            Logger.logRequest("POST", "/api/orders/update", 200, t0);
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // POST /api/buyers/register — Register a buyer account
    // ───────────────────────────────────────────────────────────────────────
    static class RegisterBuyerHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            if (!isMethod(ex, "POST")) { sendJSON(ex, 405, ApiResponse.methodNotAllowed()); return; }

            long t0 = System.currentTimeMillis();
            Map<String, String> p = readBody(ex);

            String name         = Validator.sanitizeName(p.getOrDefault("name",         ""));
            String phone        = p.getOrDefault("phone",        "").trim();
            String location     = Validator.sanitize(p.getOrDefault("location",     ""));
            String businessType = Validator.sanitize(p.getOrDefault("businessType", "")).toLowerCase().trim();
            String address      = Validator.sanitize(p.getOrDefault("address",      ""));
            String language     = p.getOrDefault("language", "english").toLowerCase().trim();

            String err;
            if ((err = Validator.validateName(name))     != null) { sendJSON(ex, 400, ApiResponse.validationError(err)); return; }
            if ((err = Validator.validatePhone(phone))   != null) { sendJSON(ex, 400, ApiResponse.validationError(err)); return; }
            if ((err = Validator.validateLocation(location)) != null) { sendJSON(ex, 400, ApiResponse.validationError(err)); return; }
            if (address.isEmpty()) { sendJSON(ex, 400, ApiResponse.validationError("Business address is required")); return; }
            if (businessType.isEmpty()) { sendJSON(ex, 400, ApiResponse.validationError("Business type is required")); return; }

            CsvStore buyers = new CsvStore(DATA_DIR + "/buyers.csv");
            Map<String, String> existing = buyers.findOne("phone", phone);

            String id, pin, hashedPin, token;
            boolean isNew;

            if (existing != null) {
                id        = existing.get("id");
                hashedPin = existing.get("pin");
                isNew     = false;
                buyers.updateWhere("phone", phone,
                    Map.of("name", name, "location", location, "businessType", businessType, "address", address));
                pin = null;
            } else {
                pin = String.format("%04d", new Random().nextInt(10000));
                hashedPin = Auth.hashPin(phone, pin);
                id = "B" + System.currentTimeMillis();
                isNew = true;

                Map<String, String> row = new LinkedHashMap<>();
                row.put("id",           id);
                row.put("name",         name);
                row.put("phone",        phone);
                row.put("location",     location);
                row.put("businessType", businessType);
                row.put("pin",          hashedPin);
                row.put("registeredAt", now());
                row.put("language",     language);
                row.put("trustScore",   "80");
                row.put("address",      address);
                buyers.append(row);
            }

            token = Auth.createSession(id, "buyer");
            Logger.info("BUYER_REGISTER", "id=" + id + " phone=" + phone + " new=" + isNew);

            String data = "{\"id\":"           + ApiResponse.str(id)
                        + ",\"name\":"         + ApiResponse.str(name)
                        + ",\"phone\":"        + ApiResponse.str(phone)
                        + ",\"businessType\":" + ApiResponse.str(businessType)
                        + ",\"token\":"        + ApiResponse.str(token)
                        + ",\"isNew\":"        + isNew
                        + (isNew && pin != null ? ",\"pin\":" + ApiResponse.str(pin) : "")
                        + "}";
            sendJSON(ex, isNew ? 201 : 200,
                ApiResponse.ok(data, isNew ? "Buyer registered" : "Profile updated"));
            Logger.logRequest("POST", "/api/buyers/register", isNew ? 201 : 200, t0);
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // GET /api/buyers/me — Get current buyer's profile [AUTH]
    // ───────────────────────────────────────────────────────────────────────
    static class BuyerMeHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            if (!isMethod(ex, "GET")) { sendJSON(ex, 405, ApiResponse.methodNotAllowed()); return; }
            Map<String, String> session = Auth.requireAuth(ex);
            if (session == null) { sendJSON(ex, 401, ApiResponse.unauthorized("Login required")); return; }
            Map<String, String> buyer = new CsvStore(DATA_DIR + "/buyers.csv").findOne("id", session.get("user_id"));
            if (buyer == null) { sendJSON(ex, 404, ApiResponse.notFound("Buyer")); return; }
            buyer.remove("pin");
            sendJSON(ex, 200, ApiResponse.ok(CsvStore.mapToJSON(buyer), "Buyer profile loaded"));
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // GET /api/buyers — List all registered buyers (for trade page browse)
    // ───────────────────────────────────────────────────────────────────────
    static class BuyersListHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            if (!isMethod(ex, "GET")) { sendJSON(ex, 405, ApiResponse.methodNotAllowed()); return; }

            Map<String, String> q = Validator.parseQuery(ex.getRequestURI().getQuery());
            int[] pg = Validator.parsePagination(q.get("page"), q.get("limit"));

            List<Map<String, String>> buyers = new CsvStore(DATA_DIR + "/buyers.csv").readAll();
            // Strip sensitive PIN field from all records
            buyers.forEach(b -> b.remove("pin"));

            int total = buyers.size();
            int from  = (pg[0]-1)*pg[1], to = Math.min(from+pg[1], total);
            List<Map<String, String>> page = from < total ? buyers.subList(from, to) : new ArrayList<>();
            sendJSON(ex, 200, ApiResponse.okPaged(CsvStore.listToJSON(page), total, pg[0], pg[1]));
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // GET /api/trust/score — Get farmer's trust score [AUTH]
    // ───────────────────────────────────────────────────────────────────────
    static class TrustScoreHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            if (!isMethod(ex, "GET")) { sendJSON(ex, 405, ApiResponse.methodNotAllowed()); return; }

            Map<String, String> session = Auth.requireAuth(ex);
            // Allow unauthenticated with explicit farmer_id param
            Map<String, String> q = Validator.parseQuery(ex.getRequestURI().getQuery());
            String userId = q.getOrDefault("farmer_id", session != null ? session.get("user_id") : "");
            if (userId.isEmpty()) { sendJSON(ex, 401, ApiResponse.unauthorized("Login or farmer_id required")); return; }

            CsvStore farmers = new CsvStore(DATA_DIR + "/farmers.csv");
            Map<String, String> farmer = farmers.findOne("id", userId);

            if (farmer == null) {
                // Try buyers
                farmer = new CsvStore(DATA_DIR + "/buyers.csv").findOne("id", userId);
            }
            if (farmer == null) { sendJSON(ex, 404, ApiResponse.notFound("User")); return; }

            // Count completed orders for this farmer
            int completed  = new CsvStore(DATA_DIR + "/orders.csv").findAll("farmer_id", userId)
                .stream().filter(o -> "completed".equals(o.get("status"))).mapToInt(o -> 1).sum();
            int pending    = new CsvStore(DATA_DIR + "/orders.csv").countWhere("farmer_id", userId);
            double score   = parseDouble(farmer.getOrDefault("trustScore", "0"), 0);

            String data = "{"
                + "\"user_id\":"      + ApiResponse.str(userId)
                + ",\"name\":"        + ApiResponse.str(farmer.getOrDefault("name",""))
                + ",\"score\":"       + score
                + ",\"completed\":"   + completed
                + ",\"total_orders\":" + pending
                + ",\"level\":"       + ApiResponse.str(score>=90?"Gold":score>=70?"Silver":"Bronze")
                + "}";
            sendJSON(ex, 200, ApiResponse.ok(data, "Trust score loaded"));
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // POST /api/trust/rate — Submit a rating for a farmer [AUTH]
    // ───────────────────────────────────────────────────────────────────────
    static class TrustRateHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            if (!isMethod(ex, "POST")) { sendJSON(ex, 405, ApiResponse.methodNotAllowed()); return; }

            Map<String, String> session = Auth.requireAuth(ex);
            if (session == null) { sendJSON(ex, 401, ApiResponse.unauthorized("Login required")); return; }

            Map<String, String> p = readBody(ex);
            String farmerId = Validator.sanitize(p.getOrDefault("farmer_id", "")).trim();
            String ratingStr= p.getOrDefault("rating", "").trim();
            String comment  = Validator.sanitize(p.getOrDefault("comment",  ""));

            if (farmerId.isEmpty()) { sendJSON(ex, 400, ApiResponse.validationError("farmer_id is required")); return; }
            int rating;
            try {
                rating = Integer.parseInt(ratingStr);
                if (rating < 1 || rating > 5) throw new NumberFormatException();
            } catch (NumberFormatException e) {
                sendJSON(ex, 400, ApiResponse.validationError("Rating must be 1-5")); return;
            }

            // Update farmer's trustScore (simple weighted average: new = 0.8*old + 0.2*new*20)
            CsvStore farmers = new CsvStore(DATA_DIR + "/farmers.csv");
            Map<String, String> farmer = farmers.findOne("id", farmerId);
            if (farmer == null) { sendJSON(ex, 404, ApiResponse.notFound("Farmer")); return; }

            double oldScore = parseDouble(farmer.getOrDefault("trustScore", "50"), 50);
            double newScore = (oldScore * 0.8) + (rating * 20 * 0.2);
            newScore = Math.min(100, Math.max(0, newScore));
            farmers.updateWhere("id", farmerId, Map.of("trustScore", String.format("%.0f", newScore)));

            // Log the rating (not to log file — to a ratings CSV)
            CsvStore ratings = new CsvStore(DATA_DIR + "/ratings.csv");
            Map<String, String> rRow = new LinkedHashMap<>();
            rRow.put("farmer_id",  farmerId);
            rRow.put("rater_id",   session.get("user_id"));
            rRow.put("rating",     String.valueOf(rating));
            rRow.put("comment",    comment);
            rRow.put("created_at", now());
            ratings.append(rRow);

            sendJSON(ex, 200, ApiResponse.ok(
                "{\"new_score\":" + String.format("%.0f", newScore) + "}",
                "Rating submitted"));
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // POST /api/trust/otp/generate — Generate delivery OTP for an order [AUTH]
    // ───────────────────────────────────────────────────────────────────────
    static class OtpGenerateHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            if (!isMethod(ex, "POST")) { sendJSON(ex, 405, ApiResponse.methodNotAllowed()); return; }

            Map<String, String> session = Auth.requireAuth(ex);
            if (session == null) { sendJSON(ex, 401, ApiResponse.unauthorized("Login required")); return; }

            Map<String, String> p = readBody(ex);
            String orderId = Validator.sanitize(p.getOrDefault("order_id", "")).trim();
            if (orderId.isEmpty()) { sendJSON(ex, 400, ApiResponse.validationError("order_id is required")); return; }

            // Verify the order belongs to this farmer
            Map<String, String> order = new CsvStore(DATA_DIR + "/orders.csv").findOne("order_id", orderId);
            if (order == null) { sendJSON(ex, 404, ApiResponse.notFound("Order")); return; }
            if (!session.get("user_id").equals(order.get("farmer_id"))) {
                sendJSON(ex, 403, ApiResponse.forbidden("Only the farmer can generate an OTP")); return;
            }

            // Generate and store a 4-digit OTP
            String otp = String.format("%04d", new SecureRandom().nextInt(10000));
            OTP_VALUES.put(orderId, otp);
            OTP_EXPIRY.put(orderId, System.currentTimeMillis() + OTP_TTL_MS);

            sendJSON(ex, 200, ApiResponse.ok(
                "{\"order_id\":" + ApiResponse.str(orderId) + ",\"otp\":" + ApiResponse.str(otp) + "}",
                "OTP generated (valid for 5 minutes)"));
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // POST /api/trust/otp/confirm — Buyer confirms delivery with OTP
    // ───────────────────────────────────────────────────────────────────────
    static class OtpConfirmHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            if (!isMethod(ex, "POST")) { sendJSON(ex, 405, ApiResponse.methodNotAllowed()); return; }

            Map<String, String> p = readBody(ex);
            String orderId = Validator.sanitize(p.getOrDefault("order_id", "")).trim();
            String otp     = Validator.sanitize(p.getOrDefault("otp",      "")).trim();

            if (orderId.isEmpty() || otp.isEmpty()) {
                sendJSON(ex, 400, ApiResponse.validationError("order_id and otp are required")); return;
            }

            // Check OTP expiry
            Long expiry = OTP_EXPIRY.get(orderId);
            if (expiry == null || System.currentTimeMillis() > expiry) {
                OTP_VALUES.remove(orderId);
                OTP_EXPIRY.remove(orderId);
                sendJSON(ex, 400, ApiResponse.error("OTP has expired. Generate a new one.", "OTP_EXPIRED")); return;
            }

            String expected = OTP_VALUES.get(orderId);
            if (!otp.equals(expected)) {
                sendJSON(ex, 400, ApiResponse.error("Incorrect OTP", "OTP_INVALID")); return;
            }

            // Mark order as completed
            new CsvStore(DATA_DIR + "/orders.csv")
                .updateWhere("order_id", orderId, Map.of("status", "completed"));
            OTP_VALUES.remove(orderId);
            OTP_EXPIRY.remove(orderId);

            sendJSON(ex, 200, ApiResponse.okNull("Delivery confirmed. Order marked as completed."));
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // GET /api/reports/transactions — Transaction history [AUTH]
    // ───────────────────────────────────────────────────────────────────────
    static class ReportsTransactionsHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            if (!isMethod(ex, "GET")) { sendJSON(ex, 405, ApiResponse.methodNotAllowed()); return; }

            Map<String, String> session = Auth.requireAuth(ex);
            if (session == null) { sendJSON(ex, 401, ApiResponse.unauthorized("Login required")); return; }

            Map<String, String> q  = Validator.parseQuery(ex.getRequestURI().getQuery());
            int[] pg = Validator.parsePagination(q.get("page"), q.get("limit"));

            String userId = session.get("user_id");
            String role   = session.get("role");
            String filterKey = "buyer".equals(role) ? "buyer_id" : "farmer_id";

            List<Map<String, String>> txns = new CsvStore(DATA_DIR + "/orders.csv").findAll(filterKey, userId);
            // Sort by date descending (most recent first)
            txns.sort((a, b) -> b.getOrDefault("date","").compareTo(a.getOrDefault("date","")));

            // Calculate summary stats
            double totalEarned  = 0;
            int    completedCnt = 0;
            for (Map<String, String> t : txns) {
                if ("completed".equals(t.get("status"))) {
                    totalEarned += parseDouble(t.getOrDefault("total", "0"), 0);
                    completedCnt++;
                }
            }

            int total = txns.size();
            int from  = (pg[0]-1)*pg[1], to = Math.min(from+pg[1], total);
            List<Map<String, String>> page = from < total ? txns.subList(from, to) : new ArrayList<>();

            String summary = "{\"total_orders\":" + total
                           + ",\"completed\":"    + completedCnt
                           + ",\"total_earned\":"  + String.format("%.2f", totalEarned) + "}";

            String body = "{\"transactions\":" + CsvStore.listToJSON(page)
                        + ",\"summary\":"      + summary
                        + ",\"pagination\":{\"total\":" + total + ",\"page\":" + pg[0] + ",\"limit\":" + pg[1] + "}"
                        + "}";
            sendJSON(ex, 200, ApiResponse.ok(body, "Transactions loaded"));
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // GET /api/reports/savings — Savings vs middleman calculation [AUTH]
    // ───────────────────────────────────────────────────────────────────────
    static class ReportsSavingsHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            if (!isMethod(ex, "GET")) { sendJSON(ex, 405, ApiResponse.methodNotAllowed()); return; }

            Map<String, String> session = Auth.requireAuth(ex);
            if (session == null) { sendJSON(ex, 401, ApiResponse.unauthorized("Login required")); return; }

            String userId = session.get("user_id");
            List<Map<String, String>> txns = new CsvStore(DATA_DIR + "/orders.csv")
                .findAll("farmer_id", userId);

            // Savings = what farmer earned vs what they'd have earned through a middleman (30% lower)
            double directEarned     = 0;
            double middlemanWouldGive = 0;
            for (Map<String, String> t : txns) {
                if ("completed".equals(t.get("status"))) {
                    double total = parseDouble(t.getOrDefault("total", "0"), 0);
                    directEarned     += total;
                    middlemanWouldGive += total * 0.70; // middlemen typically pay 30% less
                }
            }
            double saved = directEarned - middlemanWouldGive;

            String data = "{"
                + "\"direct_earned\":"        + String.format("%.2f", directEarned)
                + ",\"middleman_equivalent\":" + String.format("%.2f", middlemanWouldGive)
                + ",\"total_saved\":"          + String.format("%.2f", saved)
                + ",\"savings_percent\":"      + (directEarned > 0 ? String.format("%.1f", (saved/directEarned)*100) : "0")
                + "}";
            sendJSON(ex, 200, ApiResponse.ok(data, "Savings report generated"));
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // GET /api/advisory/top-crops — Top performing crops linked with APMC + history
    // ───────────────────────────────────────────────────────────────────────
    static class AdvisoryTopCropsHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            if (!isMethod(ex, "GET")) { sendJSON(ex, 405, ApiResponse.methodNotAllowed()); return; }

            long t0 = System.currentTimeMillis();
            List<Map<String, String>> cache = getOrRefreshPriceCache();
            List<Map<String, String>> allHistory = new CsvStore(DATA_DIR + "/price_history.csv").readAll();

            // Aggregate per crop: average modal price + top mandi
            Map<String, List<Double>> cropPrices = new LinkedHashMap<>();
            Map<String, String> bestMandi = new LinkedHashMap<>();
            Map<String, Double> bestMandiPrice = new LinkedHashMap<>();
            for (Map<String, String> row : cache) {
                String c = row.getOrDefault("crop", "");
                if (c.isEmpty()) continue;
                double m = parseDouble(row.getOrDefault("modal_price", "0"), 0);
                if (m <= 0) continue;
                cropPrices.computeIfAbsent(c, k -> new ArrayList<>()).add(m);
                if (m > bestMandiPrice.getOrDefault(c, -1.0)) {
                    bestMandiPrice.put(c, m);
                    bestMandi.put(c, row.getOrDefault("mandi", "Tamil Nadu"));
                }
            }

            List<Map.Entry<String, List<Double>>> sorted = new ArrayList<>(cropPrices.entrySet());
            sorted.sort((a, b) -> {
                double avgA = a.getValue().stream().mapToDouble(v -> v).average().orElse(0);
                double avgB = b.getValue().stream().mapToDouble(v -> v).average().orElse(0);
                return Double.compare(avgB, avgA);
            });

            boolean isLive = (LAST_GOV_STATUS == 200) && (System.currentTimeMillis() - LAST_GOV_FETCH_TIME < 24L * 3600 * 1000);
            StringBuilder arr = new StringBuilder("[");
            int rank = 1;
            for (Map.Entry<String, List<Double>> e : sorted.subList(0, Math.min(5, sorted.size()))) {
                String cropName = e.getKey();
                double avg = e.getValue().stream().mapToDouble(v -> v).average().orElse(0);
                List<Double> series = extractSeries(allHistory, cropName, "");
                String trend = "stable";
                double trendPerc = 0.0;
                if (series.size() >= 2) {
                    double prev = series.get(series.size() - 2);
                    double curr = series.get(series.size() - 1);
                    if (prev > 0) {
                        trendPerc = Math.round(((curr - prev) / prev) * 1000.0) / 10.0;
                        if (trendPerc > 0.5) trend = "up";
                        else if (trendPerc < -0.5) trend = "down";
                    }
                }
                if (rank > 1) arr.append(",");
                arr.append("{\"rank\":"       + rank
                         + ",\"crop\":"        + ApiResponse.str(cropName)
                         + ",\"mandi\":"       + ApiResponse.str(bestMandi.getOrDefault(cropName, "Tamil Nadu"))
                         + ",\"price\":"       + String.format(Locale.US, "%.2f", avg)
                         + ",\"trend\":"       + ApiResponse.str(trend)
                         + ",\"trend_percent\":" + String.format(Locale.US, "%.1f", trendPerc)
                         + ",\"is_live\":"     + isLive
                         + "}");
                rank++;
            }
            arr.append("]");
            sendJSON(ex, 200, ApiResponse.ok(arr.toString(), "Top crops loaded"));
            Logger.logRequest("GET", "/api/advisory/top-crops", 200, t0);
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // GET /api/advisory/festivals — Upcoming festival price alerts (real dates)
    // ───────────────────────────────────────────────────────────────────────
    static class AdvisoryFestivalsHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }
            if (!isMethod(ex, "GET")) { sendJSON(ex, 405, ApiResponse.methodNotAllowed()); return; }

            List<Map<String, String>> festivals = loadComputedFestivals();
            sendJSON(ex, 200, ApiResponse.ok(CsvStore.listToJSON(festivals), "Festival alerts loaded"));
        }
    }

    // ───────────────────────────────────────────────────────────────────────
    // GET & POST /api/advisory/crowd-report — Community & CSC mandi reports
    // ───────────────────────────────────────────────────────────────────────
    static class AdvisoryCrowdReportHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange ex) throws IOException {
            applyCORS(ex);
            if (isOptions(ex)) { ex.sendResponseHeaders(204, -1); return; }

            CsvStore reports = new CsvStore(DATA_DIR + "/crowd_reports.csv");
            if (isMethod(ex, "GET")) {
                List<Map<String, String>> all = reports.readAll();
                Collections.reverse(all);
                if (all.size() > 15) all = all.subList(0, 15);
                sendJSON(ex, 200, ApiResponse.ok(CsvStore.listToJSON(all), "Crowd reports loaded"));
                return;
            }
            if (!isMethod(ex, "POST")) { sendJSON(ex, 405, ApiResponse.methodNotAllowed()); return; }

            Map<String, String> session = Auth.requireAuth(ex);
            if (session == null) { sendJSON(ex, 401, ApiResponse.unauthorized("Login required")); return; }

            Map<String, String> p = readBody(ex);
            String crop     = Validator.sanitize(p.getOrDefault("crop",     "")).trim();
            String priceStr = p.getOrDefault("price",    "").trim();
            String location = Validator.sanitize(p.getOrDefault("location", "")).trim();

            if (crop.isEmpty())     { sendJSON(ex, 400, ApiResponse.validationError("Crop is required")); return; }
            if (location.isEmpty()) { sendJSON(ex, 400, ApiResponse.validationError("Location is required")); return; }
            String err = Validator.validatePrice(priceStr);
            if (err != null) { sendJSON(ex, 400, ApiResponse.validationError(err)); return; }

            Map<String, String> row = new LinkedHashMap<>();
            row.put("farmer_id",  session.get("user_id"));
            row.put("crop",       crop);
            row.put("price",      priceStr);
            row.put("location",   location);
            row.put("created_at", now());
            reports.append(row);

            sendJSON(ex, 201, ApiResponse.ok(CsvStore.mapToJSON(row), "Price report submitted. Thank you!"));
        }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // UTILITY METHODS
    // ═══════════════════════════════════════════════════════════════════════

    /** Send a JSON response with the given HTTP status code. */
    static void sendJSON(HttpExchange ex, int code, String json) throws IOException {
        byte[] bytes = json.getBytes("UTF-8");
        Headers h = ex.getResponseHeaders();
        h.set("Content-Type",               "application/json; charset=UTF-8");
        h.set("Access-Control-Allow-Origin", "*");
        h.set("X-Content-Type-Options",     "nosniff");
        h.set("X-Frame-Options",            "DENY");
        h.set("Cache-Control",              "no-store");
        ex.sendResponseHeaders(code, bytes.length);
        try (OutputStream out = ex.getResponseBody()) { out.write(bytes); }
    }

    /** Send a 404 plain-text response. */
    static void send404(HttpExchange ex) throws IOException {
        String msg = "404 Not Found";
        ex.sendResponseHeaders(404, msg.length());
        ex.getResponseBody().write(msg.getBytes());
        ex.getResponseBody().close();
    }

    /** Set CORS headers for preflight and regular requests. */
    static void applyCORS(HttpExchange ex) {
        Headers h = ex.getResponseHeaders();
        h.set("Access-Control-Allow-Origin",  "*");
        h.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        h.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
        h.set("Access-Control-Max-Age",       "86400");
    }

    /** True if this is an OPTIONS preflight request. */
    static boolean isOptions(HttpExchange ex) {
        return "OPTIONS".equalsIgnoreCase(ex.getRequestMethod());
    }

    /** True if the request method matches (case-insensitive). */
    static boolean isMethod(HttpExchange ex, String method) {
        return method.equalsIgnoreCase(ex.getRequestMethod());
    }

    /** Read and JSON-parse the request body into a String→String map. */
    static Map<String, String> readBody(HttpExchange ex) throws IOException {
        byte[] raw = ex.getRequestBody().readAllBytes();
        String body = new String(raw, "UTF-8").trim();
        return parseJSON(body);
    }

    /**
     * Simple JSON parser for flat {"key":"value",...} objects.
     * Also handles boolean/number values by converting to strings.
     * Arrays are returned as comma-joined strings (for crops field).
     */
    static Map<String, String> parseJSON(String json) {
        Map<String, String> map = new LinkedHashMap<>();
        if (json == null || json.isEmpty()) return map;
        json = json.trim();
        if (json.startsWith("{")) json = json.substring(1);
        if (json.endsWith("}"))   json = json.substring(0, json.length()-1);

        int i = 0;
        while (i < json.length()) {
            // Skip whitespace and commas
            while (i < json.length() && (json.charAt(i) == ',' || Character.isWhitespace(json.charAt(i)))) i++;
            if (i >= json.length()) break;

            // Parse key
            if (json.charAt(i) != '"') { i++; continue; }
            i++; // skip opening quote
            StringBuilder key = new StringBuilder();
            while (i < json.length() && json.charAt(i) != '"') key.append(json.charAt(i++));
            i++; // skip closing quote

            // Skip colon
            while (i < json.length() && json.charAt(i) != ':') i++;
            i++; // skip colon
            while (i < json.length() && Character.isWhitespace(json.charAt(i))) i++;

            // Parse value
            if (i >= json.length()) break;
            char start = json.charAt(i);
            String value;
            if (start == '"') {
                // String value
                i++; // skip opening quote
                StringBuilder sb = new StringBuilder();
                while (i < json.length()) {
                    char c = json.charAt(i++);
                    if (c == '\\' && i < json.length()) {
                        char esc = json.charAt(i++);
                        if (esc == '"') sb.append('"');
                        else if (esc == 'n') sb.append('\n');
                        else if (esc == 't') sb.append('\t');
                        else if (esc == '\\') sb.append('\\');
                        else sb.append(esc);
                    } else if (c == '"') {
                        break; // end of string
                    } else {
                        sb.append(c);
                    }
                }
                value = sb.toString();
            } else if (start == '[') {
                // Array value — collect items as comma-separated string
                int depth = 1; i++;
                StringBuilder sb = new StringBuilder();
                while (i < json.length() && depth > 0) {
                    char c = json.charAt(i++);
                    if (c == '[') depth++;
                    else if (c == ']') { depth--; if (depth == 0) break; }
                    else sb.append(c);
                }
                // Clean up: remove quotes from array items
                value = sb.toString().replaceAll("\"", "").trim();
            } else {
                // Boolean / number
                StringBuilder sb = new StringBuilder();
                while (i < json.length() && json.charAt(i) != ',' && json.charAt(i) != '}') sb.append(json.charAt(i++));
                value = sb.toString().trim();
            }
            if (key.length() > 0) map.put(key.toString(), value);
        }
        return map;
    }

    /** Get or refresh the in-memory price cache from prices_cache.csv / live gov feed. */
    static List<Map<String, String>> getOrRefreshPriceCache() {
        if (System.currentTimeMillis() - PRICE_CACHE_TIME > PRICE_CACHE_TTL || PRICE_CACHE.isEmpty()) {
            try { refreshPriceCache(); } catch (Exception e) { Logger.error("PRICE_CACHE", e.getMessage()); }
        }
        return PRICE_CACHE;
    }

    static void refreshPriceCache() throws IOException {
        syncGovMandiPrices();
    }

    /**
     * Synchronize live Tamil Nadu APMC Mandi prices from official data.gov.in Agmarknet API.
     * Uses composite (crop + mandi) upsert so district rows are NEVER overwritten across mandis.
     * Applies 15-min backoff on HTTP 429/errors and 6-hour TTL on successful sync.
     */
    static synchronized void syncGovMandiPrices() {
        long nowMs = System.currentTimeMillis();
        if (nowMs - LAST_GOV_FETCH_TIME < GOV_FETCH_CACHE_TTL && !PRICE_CACHE.isEmpty()) {
            return; // Live cache still fresh
        }
        if (LAST_GOV_ATTEMPT_TIME > 0 && (nowMs - LAST_GOV_ATTEMPT_TIME < GOV_RETRY_COOLDOWN_MS) && !PRICE_CACHE.isEmpty()) {
            return; // Backoff active after 429 / network failure
        }
        LAST_GOV_ATTEMPT_TIME = nowMs;

        boolean govSynced = false;
        try {
            HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
            String url = "https://api.data.gov.in/resource/" + DATA_GOV_RESOURCE_ID
                + "?api-key=" + DATA_GOV_API_KEY
                + "&format=json&limit=1000&filters%5Bstate%5D=Tamil%20Nadu";
            HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .header("Accept", "application/json")
                .header("User-Agent", "AgriConnect-FarmPriceSystem/2.1")
                .timeout(Duration.ofSeconds(30))
                .GET()
                .build();
            HttpResponse<String> resp = client.send(request, HttpResponse.BodyHandlers.ofString());
            LAST_GOV_STATUS = resp.statusCode();
            if (resp.statusCode() == 200) {
                List<Map<String, String>> records = parseGovJsonRecords(resp.body());
                if (!records.isEmpty()) {
                    CsvStore cacheStore = new CsvStore(DATA_DIR + "/prices_cache.csv");
                    CsvStore historyStore = new CsvStore(DATA_DIR + "/price_history.csv");

                    List<Map<String, String>> cacheRows = cacheStore.readAll();
                    Map<String, Map<String, String>> cacheByKey = new LinkedHashMap<>();
                    for (Map<String, String> existing : cacheRows) {
                        String exVar = existing.getOrDefault("variety", "").trim();
                        String key = (existing.getOrDefault("crop", "") + "|" + exVar + "|" + existing.getOrDefault("mandi", "")).toLowerCase();
                        Map<String, String> norm = new LinkedHashMap<>();
                        norm.put("crop",        existing.getOrDefault("crop", ""));
                        norm.put("mandi",       existing.getOrDefault("mandi", ""));
                        norm.put("min_price",   existing.getOrDefault("min_price", "0"));
                        norm.put("max_price",   existing.getOrDefault("max_price", "0"));
                        norm.put("modal_price", existing.getOrDefault("modal_price", "0"));
                        norm.put("date",        existing.getOrDefault("date", today()));
                        norm.put("district",    existing.getOrDefault("district", existing.getOrDefault("mandi", "")));
                        norm.put("market",      existing.getOrDefault("market", existing.getOrDefault("mandi", "") + " APMC"));
                        norm.put("variety",     exVar);
                        cacheByKey.put(key, norm);
                    }

                    List<Map<String, String>> histRows = historyStore.readAll();
                    Map<String, Map<String, String>> histByKey = new LinkedHashMap<>();
                    for (Map<String, String> h : histRows) {
                        String hVar = h.getOrDefault("variety", "").trim();
                        String hKey = (h.getOrDefault("crop", "") + "|" + hVar + "|" + h.getOrDefault("mandi", "") + "|" + h.getOrDefault("date", "")).toLowerCase();
                        Map<String, String> hNorm = new LinkedHashMap<>();
                        hNorm.put("crop",        h.getOrDefault("crop", ""));
                        hNorm.put("mandi",       h.getOrDefault("mandi", ""));
                        hNorm.put("min_price",   h.getOrDefault("min_price", "0"));
                        hNorm.put("max_price",   h.getOrDefault("max_price", "0"));
                        hNorm.put("modal_price", h.getOrDefault("modal_price", "0"));
                        hNorm.put("date",        h.getOrDefault("date", today()));
                        hNorm.put("district",    h.getOrDefault("district", h.getOrDefault("mandi", "")));
                        hNorm.put("market",      h.getOrDefault("market", h.getOrDefault("mandi", "") + " APMC"));
                        hNorm.put("variety",     hVar);
                        histByKey.put(hKey, hNorm);
                    }

                    for (Map<String, String> r : records) {
                        String crop = r.get("crop");
                        String mandi = r.get("mandi");
                        String var = r.getOrDefault("variety", "").trim();
                        Map<String, String> row = new LinkedHashMap<>();
                        row.put("crop", crop);
                        row.put("mandi", mandi);
                        row.put("min_price", r.get("min_price"));
                        row.put("max_price", r.get("max_price"));
                        row.put("modal_price", r.get("modal_price"));
                        row.put("date", r.get("date"));
                        row.put("district", r.getOrDefault("district", mandi));
                        row.put("market", r.getOrDefault("market", mandi + " APMC"));
                        row.put("variety", var);

                        if (!var.isEmpty()) {
                            cacheByKey.remove((crop + "||" + mandi).toLowerCase());
                            histByKey.remove((crop + "||" + mandi + "|" + row.get("date")).toLowerCase());
                        }
                        String key = (crop + "|" + var + "|" + mandi).toLowerCase();
                        cacheByKey.put(key, row);

                        String hKey = (crop + "|" + var + "|" + mandi + "|" + row.get("date")).toLowerCase();
                        histByKey.put(hKey, row);
                    }

                    List<Map<String, String>> updatedCache = new ArrayList<>(cacheByKey.values());
                    cacheStore.writeAll("crop,mandi,min_price,max_price,modal_price,date,district,market,variety", updatedCache);
                    historyStore.writeAll("crop,mandi,min_price,max_price,modal_price,date,district,market,variety", new ArrayList<>(histByKey.values()));

                    PRICE_CACHE = updatedCache;
                    PRICE_CACHE_TIME = nowMs;
                    LAST_GOV_FETCH_TIME = nowMs;
                    LAST_GOV_SYNC_AT = now();
                    LAST_GOV_RECORD_COUNT = records.size();
                    govSynced = true;
                    Logger.info("GOV_API", "Live APMC sync successful: " + records.size() + " commodity records updated.");
                }
            } else if (resp.statusCode() == 429) {
                Logger.warn("GOV_API", "Government API rate limit active (429). Backing off 15 min & using local cached APMC data.");
            } else {
                Logger.warn("GOV_API", "Government API returned HTTP status " + resp.statusCode());
            }
        } catch (Exception e) {
            LAST_GOV_STATUS = -1;
            Logger.warn("GOV_API", "Government API fetch skipped: " + e.getMessage() + ". Using local cached APMC data.");
        }

        if (!govSynced) {
            try {
                PRICE_CACHE = new CsvStore(DATA_DIR + "/prices_cache.csv").readAll();
                PRICE_CACHE_TIME = nowMs;
            } catch (Exception ignored) {}
        }
    }

    /** Extract deduplicated numeric modal_price time-series for a crop (and optional mandi). */
    static List<Double> extractSeries(List<Map<String, String>> history, String crop, String mandi) {
        List<Double> out = new ArrayList<>();
        String lastKey = "";
        for (Map<String, String> row : history) {
            if (!crop.equalsIgnoreCase(row.getOrDefault("crop", ""))) continue;
            if (mandi != null && !mandi.isEmpty()) {
                String rm = row.getOrDefault("mandi", "");
                String rd = row.getOrDefault("district", "");
                if (!mandi.equalsIgnoreCase(rm) && !mandi.equalsIgnoreCase(rd)) continue;
            }
            double val = parseDouble(row.getOrDefault("modal_price", "0"), 0);
            if (val <= 0) continue;
            String d = row.getOrDefault("date", "") + "|" + val;
            if (!d.equals(lastKey)) {
                out.add(val);
                lastKey = d;
            }
        }
        return out;
    }

    /** Extract a numeric value at index from an Open-Meteo hourly JSON array. */
    static double extractHourlyArrayValue(String body, String fieldName, int idx, double def) {
        try {
            int hourlyIdx = body.indexOf("\"hourly\":");
            int searchFrom = hourlyIdx != -1 ? hourlyIdx : 0;
            int keyIdx = body.indexOf("\"" + fieldName + "\":", searchFrom);
            if (keyIdx == -1) return def;
            int arrStart = body.indexOf('[', keyIdx);
            int arrEnd = body.indexOf(']', arrStart);
            if (arrStart == -1 || arrEnd == -1) return def;
            String[] parts = body.substring(arrStart + 1, arrEnd).split(",");
            if (parts.length == 0) return def;
            int safeIdx = Math.max(0, Math.min(idx, parts.length - 1));
            return parseDouble(parts[safeIdx], def);
        } catch (Exception e) {
            return def;
        }
    }

    /** Load festivals from festivals.csv and compute real days_away relative to today (rolling next occurrence if past). */
    static List<Map<String, String>> loadComputedFestivals() throws IOException {
        List<Map<String, String>> raw = new CsvStore(DATA_DIR + "/festivals.csv").readAll();
        LocalDate todayDate = LocalDate.now(ZoneId.of("Asia/Kolkata"));
        List<Map<String, String>> computed = new ArrayList<>();
        for (Map<String, String> r : raw) {
            String festName = r.getOrDefault("festival", r.getOrDefault("name", "Festival"));
            String dateStr  = r.getOrDefault("date", todayDate.toString());
            long daysAway   = 30;
            try {
                LocalDate fDate = LocalDate.parse(dateStr.trim());
                while (ChronoUnit.DAYS.between(todayDate, fDate) < -7) {
                    fDate = fDate.plusYears(1);
                }
                dateStr  = fDate.toString();
                daysAway = ChronoUnit.DAYS.between(todayDate, fDate);
            } catch (Exception ignored) {}

            Map<String, String> m = new LinkedHashMap<>();
            m.put("festival",       festName);
            m.put("name",           festName);
            m.put("date",           dateStr);
            m.put("region",         r.getOrDefault("region", "Tamil Nadu"));
            m.put("impact_crop",    r.getOrDefault("impact_crop", r.getOrDefault("crops", "")));
            m.put("crops",          r.getOrDefault("impact_crop", r.getOrDefault("crops", "")));
            m.put("impact_percent", r.getOrDefault("impact_percent", r.getOrDefault("price_rise", "+20")));
            m.put("price_rise",     r.getOrDefault("impact_percent", r.getOrDefault("price_rise", "+20")));
            m.put("type",           r.getOrDefault("type", "price_rise"));
            m.put("days_away",      String.valueOf(daysAway));
            m.put("advice",         daysAway >= 0 && daysAway <= 21
                ? festName + " is in " + daysAway + " days — demand surge expected for " + m.get("impact_crop") + "."
                : "Upcoming seasonal demand window for " + m.get("impact_crop") + ".");
            computed.add(m);
        }
        computed.sort(Comparator.comparingLong(a -> (long) parseDouble(a.get("days_away"), 999)));
        return computed;
    }

    static List<Map<String, String>> parseGovJsonRecords(String json) {
        List<Map<String, String>> result = new ArrayList<>();
        if (json == null || json.isEmpty()) return result;
        int recIdx = json.indexOf("\"records\"");
        if (recIdx == -1) return result;
        int startBracket = json.indexOf('[', recIdx);
        if (startBracket == -1) return result;

        int endBracket = -1;
        int depth = 0;
        for (int i = startBracket; i < json.length(); i++) {
            if (json.charAt(i) == '[') depth++;
            else if (json.charAt(i) == ']') {
                depth--;
                if (depth == 0) { endBracket = i; break; }
            }
        }
        if (endBracket == -1) return result;

        String arrayContent = json.substring(startBracket + 1, endBracket);
        int i = 0;
        while (i < arrayContent.length()) {
            int objStart = arrayContent.indexOf('{', i);
            if (objStart == -1) break;
            int objEnd = -1;
            int objDepth = 0;
            for (int j = objStart; j < arrayContent.length(); j++) {
                if (arrayContent.charAt(j) == '{') objDepth++;
                else if (arrayContent.charAt(j) == '}') {
                    objDepth--;
                    if (objDepth == 0) { objEnd = j; break; }
                }
            }
            if (objEnd == -1) break;
            String objStr = arrayContent.substring(objStart, objEnd + 1);
            Map<String, String> parsed = parseJSON(objStr);
            if (parsed.containsKey("commodity")) {
                String comm = parsed.get("commodity");
                String dist = parsed.getOrDefault("district", "");
                String mkt  = parsed.getOrDefault("market", "");
                String var  = parsed.getOrDefault("variety", "").trim();
                if (var.isEmpty()) var = comm;
                String normCrop = normalizeCropName(comm);
                String normMandi = normalizeMandiName(mkt, dist);

                double minQ = parseDouble(parsed.get("min_price"), 0);
                double maxQ = parseDouble(parsed.get("max_price"), 0);
                double modQ = parseDouble(parsed.get("modal_price"), 0);

                // Convert from ₹/Quintal to ₹/kg
                double minKg = Math.round(minQ / 100.0);
                double maxKg = Math.round(maxQ / 100.0);
                double modKg = Math.round(modQ / 100.0);

                String arrDate = parsed.getOrDefault("arrival_date", today()).replace("\\/", "/");

                Map<String, String> row = new LinkedHashMap<>();
                row.put("crop", normCrop);
                row.put("mandi", normMandi);
                row.put("min_price", String.format(Locale.US, "%.0f", Math.max(1, minKg)));
                row.put("max_price", String.format(Locale.US, "%.0f", Math.max(1, maxKg)));
                row.put("modal_price", String.format(Locale.US, "%.0f", Math.max(1, modKg)));
                row.put("date", arrDate);
                row.put("district", dist);
                row.put("market", mkt);
                row.put("variety", var);
                result.add(row);
            }
            i = objEnd + 1;
        }
        return result;
    }

    static String normalizeCropName(String raw) {
        if (raw == null) return "Unknown";
        String lower = raw.toLowerCase();
        if (lower.contains("tomato")) return "Tomato";
        if (lower.contains("onion")) return "Onion";
        if (lower.contains("banana")) return "Banana";
        if (lower.contains("rice") || lower.contains("paddy")) return "Rice";
        if (lower.contains("wheat")) return "Wheat";
        if (lower.contains("sugarcane")) return "Sugarcane";
        if (lower.contains("cotton")) return "Cotton";
        if (lower.contains("mango")) return "Mango";
        if (lower.contains("potato")) return "Potato";
        if (lower.contains("chilli") || lower.contains("chili")) return "Chilli";
        if (lower.contains("groundnut")) return "Groundnut";
        if (lower.contains("coconut")) return "Coconut";
        if (lower.contains("turmeric")) return "Turmeric";
        if (lower.contains("maize") || lower.contains("corn")) return "Maize";
        if (lower.contains("carrot")) return "Carrot";
        if (lower.contains("beetroot")) return "Beetroot";
        if (lower.contains("radish") || lower.contains("raddish")) return "Radish";
        if (lower.contains("cabbage")) return "Cabbage";
        return raw;
    }

    static String normalizeMandiName(String mkt, String dist) {
        String combined = (mkt + " " + dist).toLowerCase();
        if (combined.contains("coimbatore")) return "Coimbatore";
        if (combined.contains("tiruppur") || combined.contains("thirupur") || combined.contains("thiruppur")) return "Tiruppur";
        if (combined.contains("erode")) return "Erode";
        if (combined.contains("salem")) return "Salem";
        if (combined.contains("chennai") || combined.contains("koyambedu")) return "Chennai";
        if (combined.contains("trichy") || combined.contains("tiruchirappalli") || combined.contains("thiruchirappalli")) return "Trichy";
        if (combined.contains("madurai")) return "Madurai";
        if (combined.contains("dindigul")) return "Dindigul";
        if (combined.contains("tirunelveli")) return "Tirunelveli";
        return dist != null && !dist.isEmpty() ? dist : "Coimbatore";
    }

    /** Adjacent Tamil Nadu district belts for accurate regional fallback when a city lacks direct arrivals. */
    static List<String> getNearbyDistricts(String mandiOrDistrict) {
        String key = mandiOrDistrict == null ? "" : mandiOrDistrict.trim().toLowerCase();
        if (key.contains("coimbatore")) return Arrays.asList("tiruppur", "thirupur", "erode", "pollachi", "nilgiris");
        if (key.contains("chennai"))    return Arrays.asList("chengalpet", "kancheepuram", "thiruvallur", "ranipet");
        if (key.contains("trichy") || key.contains("tiruchirappalli")) return Arrays.asList("thanjavur", "karur", "ariyalur", "pudukkottai");
        if (key.contains("madurai"))    return Arrays.asList("dindigul", "theni", "sivagangai", "virudhunagar");
        if (key.contains("dindigul"))   return Arrays.asList("madurai", "theni", "karur");
        if (key.contains("salem"))      return Arrays.asList("namakkal", "dharmapuri", "kallakurichi", "erode");
        if (key.contains("erode"))      return Arrays.asList("tiruppur", "coimbatore", "namakkal", "salem");
        if (key.contains("tirunelveli"))return Arrays.asList("thoothukudi", "kanyakumari", "virudhunagar", "sivagangai");
        return Collections.emptyList();
    }

    /** Match UI variety IDs or Agmarknet variety labels cleanly without fake fallbacks. */
    static boolean varietyMatches(String rowVar, String requestedVar) {
        if (requestedVar == null || requestedVar.trim().isEmpty()) return false;
        if (rowVar == null || rowVar.trim().isEmpty()) return false;
        String rv = rowVar.trim().toLowerCase();
        String req = requestedVar.trim().toLowerCase().replace('_', ' ').replace('-', ' ');
        if (rv.equals(req) || rv.contains(req) || req.contains(rv)) return true;

        // Synonyms between UI sub-varieties and official Agmarknet Tamil Nadu variety names
        if ((req.contains("cherry") || req.contains("deshi") || req.contains("nattu")) && (rv.contains("deshi") || rv.contains("local"))) return true;
        if (req.contains("roma") && rv.contains("local")) return true;
        if ((req.contains("red onion") || req.contains("bellary")) && rv.contains("bellary")) return true;
        if ((req.contains("spring onion") || req.contains("onion green")) && rv.contains("onion green")) return true;
        if ((req.contains("shallot") || req.contains("small")) && (rv.contains("small") || rv.contains("sambar") || rv.contains("shallot"))) return true;
        if ((req.contains("red banana")) && rv.contains("red banana")) return true;
        if (req.contains("poovan") && rv.contains("poovan")) return true;
        if (req.contains("karpura") && rv.contains("karpura")) return true;
        if ((req.contains("besrai") || req.contains("robusta") || req.contains("cavendish")) && rv.contains("besrai")) return true;
        if ((req.contains("nendran") || req.contains("banana green")) && (rv.contains("banana - green") || rv.contains("nendran"))) return true;
        if ((req.contains("red potato") || req.contains("red nanital")) && rv.contains("red nanital")) return true;
        if ((req.contains("sweet potato") || req.contains("hosur")) && (rv.contains("hosur red") || rv.contains("sweet potato"))) return true;
        if (req.contains("baby corn") && rv.contains("baby corn")) return true;
        if (req.contains("sweet corn") && rv.contains("sweet corn")) return true;
        if (req.contains("green chilli") && (rv.contains("green chilly") || rv.contains("green chilli"))) return true;
        if (req.contains("tender coconut") && rv.contains("tender coconut")) return true;
        return false;
    }

    /** Compare arrival date strings (dd/MM/yyyy or yyyy-MM-dd) to prefer newer records. */
    static boolean isMoreRecentDate(String candidate, String existing) {
        LocalDate d1 = parseFlexibleDate(candidate);
        LocalDate d2 = parseFlexibleDate(existing);
        if (d1 == null) return false;
        if (d2 == null) return true;
        return d1.isAfter(d2);
    }

    static LocalDate parseFlexibleDate(String s) {
        if (s == null || s.trim().isEmpty()) return null;
        String t = s.trim();
        try {
            if (t.contains("/")) return LocalDate.parse(t, DateTimeFormatter.ofPattern("d/M/yyyy"));
            if (t.contains("-")) return LocalDate.parse(t, DateTimeFormatter.ofPattern("yyyy-MM-dd"));
        } catch (Exception ignored) {}
        return null;
    }

    static double parseDouble(String s, double def) {
        try { return Double.parseDouble(s == null ? "" : s.trim()); } catch (Exception e) { return def; }
    }

    static String now() {
        return new SimpleDateFormat("yyyy-MM-dd HH:mm:ss").format(new Date());
    }

    static String today() {
        return new SimpleDateFormat("yyyy-MM-dd").format(new Date());
    }

    static String getContentType(String name) {
        if (name.endsWith(".html"))  return "text/html; charset=UTF-8";
        if (name.endsWith(".css"))   return "text/css; charset=UTF-8";
        if (name.endsWith(".js"))    return "application/javascript; charset=UTF-8";
        if (name.endsWith(".json"))  return "application/json; charset=UTF-8";
        if (name.endsWith(".png"))   return "image/png";
        if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
        if (name.endsWith(".webp"))  return "image/webp";
        if (name.endsWith(".svg"))   return "image/svg+xml";
        if (name.endsWith(".ico"))   return "image/x-icon";
        if (name.endsWith(".properties")) return "text/plain; charset=UTF-8";
        return "application/octet-stream";
    }

    // ═══════════════════════════════════════════════════════════════════════
    // LOGGER — Request logging + error logging to log files
    // ═══════════════════════════════════════════════════════════════════════
    static class Logger {
        static final String LOG_FILE   = LOGS_DIR + "/server.log";
        static final String ERROR_FILE = LOGS_DIR + "/error.log";
        static final Object LOG_LOCK   = new Object();

        static void logRequest(String method, String path, int status, long startMs) {
            long ms = System.currentTimeMillis() - startMs;
            log(LOG_FILE, String.format("[REQUEST] %s %s → %d (%dms)", method, path, status, ms));
        }

        static void info(String tag, String msg) {
            log(LOG_FILE, String.format("[INFO]  [%s] %s", tag, msg));
        }

        static void warn(String tag, String msg) {
            log(LOG_FILE, String.format("[WARN]  [%s] %s", tag, msg));
        }

        static void error(String tag, String msg) {
            log(ERROR_FILE, String.format("[ERROR] [%s] %s", tag, msg));
        }

        private static void log(String file, String message) {
            String line = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss").format(new Date()) + " " + message;
            System.out.println(line); // Also print to console
            synchronized (LOG_LOCK) {
                try (PrintWriter pw = new PrintWriter(new FileWriter(file, true))) {
                    pw.println(line);
                } catch (IOException ignored) {}
            }
        }
    }
}
