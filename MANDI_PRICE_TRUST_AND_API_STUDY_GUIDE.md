# AgriConnect (FarmPriceSystem) — Mandi Price Trust, API Architecture & Study Guide

**Project:** AgriConnect FarmPriceSystem  
**Purpose:** Study & Technical Reference Document — Explaining how Mandi Prices, Live Price Prediction, Weather Integration, and Crop Advisory APIs work, why the prices can be trusted, what safeguards are implemented, and what real-world caveats apply.

---

## 1. Executive Summary: How Can You Trust the Mandi Prices?

A farmer or reviewer should never trust a market price blindly just because an interface displays it. In **AgriConnect**, price trustworthiness is built on four pillars:

1. **Official Government Data Origin:** Upstream mandi rates come from India's Open Government Data Platform (`api.data.gov.in`, AGMARKNET Daily Commodity Prices, Resource ID `9ef84268-d588-465a-a308-a864a43d0070`), which aggregates auction and arrival prices from registered APMCs, Regulated Markets (RM), and Tamil Nadu Uzhavar Sandhais.
2. **Full Provenance & Freshness Transparency:** Every price API response reports whether the rate is currently live (`is_live: true/false`), its arrival `date`, the exact `market` and `district`, and how it was matched (`matched_by`: `exact_mandi`, `district`, or `state_fallback`).
3. **Mathematical & Algorithmic Transparency:** Price predictions are not random numbers—they use Least-Squares Linear Regression over deduplicated historical records in `price_history.csv`, returning the sample size (`data_points`), geographical `scope`, and $R^2$-adjusted `confidence`.
4. **Community Cross-Verification:** Farmers and Common Service Centre (CSC) field operators can submit actual local trade rates via `/api/advisory/crowd-report`, allowing farmers to compare official mandi benchmarks against real local transactions.

---

## 2. Official Data Sources & Architecture

### 2.1 Upstream APIs Used

| Service | Provider | Endpoint / Resource | Purpose | Authentication |
|---|---|---|---|---|
| **APMC Mandi Prices** | Open Government Data Platform India (`data.gov.in` / AGMARKNET) | `https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070` | Daily commodity `min_price`, `max_price`, `modal_price`, `market`, `district`, `arrival_date` | `api-key` required (kept strictly on backend) |
| **Live Weather & Soil** | Open-Meteo Forecast API | `https://api.open-meteo.com/v1/forecast` | Real-time `temperature_2m`, `relative_humidity_2m`, `wind_speed_10m`, `precipitation`, `weather_code`, and hourly `soil_moisture_0_to_1cm`, `soil_temperature_0cm` | Keyless (free non-commercial tier) |

### 2.2 Backend Proxy Pattern (Why the Frontend Never Calls External APIs Directly)

All external API calls are routed through the Java HTTP server (`FarmPriceSystem/backend/Main.java`):

```text
Browser (prices.html / advisory.html / dashboard.html)
   │
   ▼  (Same-origin HTTPS/HTTP + CORS)
Java Backend (Main.java on port 8080)
   ├── /api/prices, /api/prices/summary, /api/prices/predict, /api/prices/status
   │      └── Calls https://api.data.gov.in/... (Backend-only API Key)
   │      └── Persists to data/prices_cache.csv & data/price_history.csv
   ├── /api/weather
   │      └── Calls https://api.open-meteo.com/v1/forecast
   │      └── Caches per rounded coordinate (10 min TTL)
   └── /api/advisory/top-crops, /api/advisory/festivals, /api/advisory/crowd-report
          └── Combines APMC prices, time-series trends, festival dates & farmer reports
```

**Why this matters for security and reliability:**
- **API Key Security:** The `DATA_GOV_API_KEY` is resolved on the backend (`System.getenv("DATA_GOV_API_KEY")` or backend `config.properties`) and is never sent to browser JavaScript or HTML.
- **CORS Safety:** Browser clients call local backend endpoints (`/api/*`), avoiding cross-origin blocks.
- **Resilience & Rate-Limit Protection:** The backend caches successful `data.gov.in` syncs for 6 hours and enforces a 15-minute backoff after HTTP `429` or network errors, preventing burst quota exhaustion.

---

## 3. Built-In Price Integrity Safeguards

### 3.1 Real vs. Cached Data Attribution (`is_live` & `source`)
- **Rule:** Cached fallback data must **never** be labeled as `"Live"`.
- `/api/prices` and `/api/prices/status` explicitly return:
  - `is_live`: `true` only when the backend received HTTP `200` from `data.gov.in` within the last 24 hours; otherwise `false`.
  - `source`: `"Government APMC Agmarknet (data.gov.in Live)"` when live, or `"APMC Cached Dataset (data.gov.in rate-limited/cached)"` when falling back to `prices_cache.csv`.
  - `date` and `last_synced`: Exact arrival date of the commodity record and timestamp of the last successful government sync.

### 3.2 District & Mandi Isolation (`(crop + mandi)` Composite Keying)
- Each market record in `FarmPriceSystem/backend/data/prices_cache.csv` uses an 8-column schema:
  `crop,mandi,min_price,max_price,modal_price,date,district,market`
- During synchronization (`syncGovMandiPrices()`), updates match strictly on the composite key **`crop + mandi`** so updating Ariyalur or Erode never overwrites Coimbatore, Salem, Madurai, Chennai, Trichy, or Dindigul.
- Query resolution in `/api/prices` follows a strict priority order and reports which tier matched (`matched_by`):
  1. `exact_mandi` — matches both `crop` and requested `mandi`
  2. `district` — matches `crop` and `district`
  3. `state_fallback` — nearest available Tamil Nadu mandi for that `crop`
- If a crop does not exist in the dataset, the backend returns HTTP `404` rather than inventing placeholder prices.

### 3.3 How Live Price Prediction Works (`/api/prices/predict`)
Instead of returning static or guessed values, `PricesPredictHandler` performs time-series forecasting:
1. **Current Anchor:** Looks up today's `modal_price` for `(crop, mandi)` (case-insensitive) from the active price cache.
2. **Time-Series Extraction (`extractSeries`):** Reads deduplicated historical `modal_price` entries from `data/price_history.csv`:
   - Uses mandi-specific history when at least 3 data points exist (`scope: "mandi_specific"`).
   - Falls back to Tamil Nadu state-wide history when mandi-specific history is sparse (`scope: "state_aggregate"`).
3. **Least-Squares Linear Regression:** Computes slope $\beta$ and intercept $\alpha$ over the most recent up to 14 points:
   $$\hat{y}_{N+1} = \alpha + \beta (N + 1)$$
   Single-day predictions are bounded within $\pm 15\%$ of the current modal price to prevent unrealistic spikes on short series.
4. **Confidence Score:** Derived from coefficient of determination ($R^2$) scaled by sample count ($\min(1.0, N / 6.0)$), so 1-point series honestly report low confidence (`35%`) while larger consistent series report higher confidence.
5. **Advisory & Festival Linking:** Checks `data/festivals.csv` (`loadComputedFestivals()`) for upcoming regional festivals within 30 days and attaches seasonal demand alerts to the prediction advice.

### 3.4 Elimination of Fake / Random Values
- Removed client-side `Math.random()` price mutations from the dashboard ticker (`companion.js`).
- Removed hardcoded fallback crop price tables and synthetic daily variance generators from `prices.js` and `advisory.js`.
- Removed fake `"27.0°C"` fallback weather readings from `Main.java`; if Open-Meteo cannot be reached, `/api/weather` returns HTTP `503` with `available: false`.

---

## 4. Comprehensive API Constraint Checklist (Study Reference)

| # | Constraint | Implementation & Verification in AgriConnect |
|---|---|---|
| 1 | **API Availability** | Open-Meteo Weather API is live (`200 OK`). `data.gov.in` is reachable over HTTPS; returns `429` with the public sample key and `200 OK` with a registered personal key. |
| 2 | **Authentication** | `data.gov.in` requires an `api-key` parameter. Open-Meteo requires no key. User-protected actions (orders, profile, crowd reports) use `Authorization: Bearer <token>`. |
| 3 | **API Key Security** | `DATA_GOV_API_KEY` is resolved only in backend `Main.java` (env var / `config.properties`) and never exposed in frontend code or API payloads. |
| 4 | **Rate Limit** | Backend caches `data.gov.in` responses for 6 hours (`GOV_FETCH_CACHE_TTL`) with a 15-minute backoff on `429` (`GOV_RETRY_COOLDOWN_MS`). Open-Meteo is cached 10 minutes per coordinate. |
| 5 | **Response Status** | Proper HTTP codes handled: `200 OK`, `201 Created`, `400 Bad Request`, `401 Unauthorized`, `404 Not Found`, `405 Method Not Allowed`, `429 Too Many Requests`, `503 Service Unavailable`. |
| 6 | **Response Format** | Unified JSON `ApiResponse` envelope (`success`, `data`, `message`, `code`). Agmarknet `₹/Quintal` values are converted to `₹/kg` (`/ 100.0`). |
| 7 | **Data Accuracy** | Per-district `(crop + mandi)` isolation, `matched_by` transparency, and regression grounded in deduplicated `price_history.csv`. |
| 8 | **Data Freshness** | Every response includes record `date`, `is_live`, and `last_synced` (or weather `timestamp`). |
| 9 | **Timeout** | Backend `HttpClient` uses `4s–5s` connect timeout and `6s–8s` request timeout. Frontend `fetch()` uses `AbortSignal.timeout(5000–7000)`. |
| 10 | **Error Handling** | Backend catches timeouts/HTTP errors and logs to `logs/server.log` without crashing; frontend displays explicit error/cached states cleanly. |
| 11 | **CORS** | Backend `applyCORS()` sets `Access-Control-Allow-Origin: *`, allowed methods, headers, and handles `OPTIONS` preflight (`204`). |
| 12 | **Fallback** | `prices_cache.csv` provides offline/rate-limit resilience with explicit `"APMC Cached Dataset"` attribution; Weather returns explicit `503` unavailable state instead of fake numbers. |
| 13 | **HTTPS** | Both external integrations (`https://api.data.gov.in/...` and `https://api.open-meteo.com/...`) use encrypted HTTPS. |
| 14 | **Cost / Usage Limit** | Both `data.gov.in` (registered personal key, ~1,000–2,000 req/day) and Open-Meteo (non-commercial tier, 10,000 calls/day) are free. |
| 15 | **API Documentation** | All endpoints, query parameters, and JSON contracts are documented in `Main.java` header comments and handler classes. |

---

## 5. Honest Operational Caveats & Best Practices for Farmers

Even with strong software safeguards, users should keep three real-world factors in mind:

1. **Using a Personal `data.gov.in` API Key:**
   - The shared public demo key (`579b464db...`) is throttled globally with HTTP `429`, which keeps `is_live: false` and serves cached records (`14/09/2026`, `23/09/2026`, `28/11/2026`, and earlier baseline rows) instead of today's auction.
   - To enable daily real-time synchronization (`is_live: true`), register a free key at **https://data.gov.in** and set `DATA_GOV_API_KEY` as an environment variable or inside `FarmPriceSystem/backend/config.properties`.
2. **Quintal-to-Kilogram Unit Assumptions:**
   - `parseGovJsonRecords()` converts Agmarknet values assuming `₹/Quintal` (`100 kg`). If a specific mandi occasionally submits a commodity priced per piece, bunch, or crate (such as Lemon or Coconut), the resulting `₹/kg` value can look unusually high. Always check the `market` name and `min / max / modal` spread.
3. **External Cross-Verification:**
   - Before finalizing a large harvest sale, farmers can cross-check the exact `market`, `crop`, and `date` displayed in AgriConnect directly on:
     - **https://agmarknet.gov.in**
     - **https://enam.gov.in**

---

## 6. Key Project Files Reference

- **Backend Server & API Handlers:** `FarmPriceSystem/backend/Main.java`
- **CSV Persistence Layer:** `FarmPriceSystem/backend/CsvStore.java`
- **Cached Mandi Dataset:** `FarmPriceSystem/backend/data/prices_cache.csv`
- **Historical Time-Series Dataset:** `FarmPriceSystem/backend/data/price_history.csv`
- **Festival Demand Calendar:** `FarmPriceSystem/backend/data/festivals.csv`
- **Live Prices UI Logic:** `FarmPriceSystem/frontend/js/prices.js`
- **Crop Advisory UI Logic:** `FarmPriceSystem/frontend/js/advisory.js`
- **Dashboard & Companion Sync:** `FarmPriceSystem/frontend/js/dashboard.js`, `FarmPriceSystem/frontend/js/companion.js`
