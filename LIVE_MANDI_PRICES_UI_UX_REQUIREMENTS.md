# 🌾 AgriConnect (FarmPriceSystem) — Live Mandi Prices & Exploitation Detector
## Official UI/UX Requirements & System Architecture Specification Document

---

**Document Version**: 2.4.0  
**Target Module**: Live Mandi Prices & Middleman Exploitation Detection (`prices.html`, `js/prices.js`, `css/prices.css`)  
**Target Audience**: Product Managers, UI/UX Designers, Frontend Developers, QA Engineers, Agritech Specialists  
**Last Updated**: September 2026  

---

## 📋 Table of Contents
1. [Executive Summary & Product Mission](#1-executive-summary--product-mission)
2. [Target Persona & Environmental Context](#2-target-persona--environmental-context)
3. [Design System, Color Tokens & Typography](#3-design-system-color-tokens--typography)
4. [Master Icon, Glyph & Emoji Catalog](#4-master-icon-glyph--emoji-catalog)
5. [End-to-End User Flow & Architectural Steps](#5-end-to-end-user-flow--architectural-steps)
   - [Step 0: Morning Alert & Access Gates](#step-0-morning-alert--access-gates)
   - [Step 1: 3-Column Interactive Filter Matrix](#step-1-3-column-interactive-filter-matrix)
   - [Step 2: Dynamic Floating Action Trigger](#step-2-dynamic-floating-action-trigger)
   - [Step 3: Real-Time Benchmark Price Results](#step-3-real-time-benchmark-price-results)
   - [Step 4: Machine Learning Forecast & Festival Spike Alert](#step-4-machine-learning-forecast--festival-spike-alert)
   - [Step 5: Middleman Exploitation Detector Calculator](#step-5-middleman-exploitation-detector-calculator)
   - [Step 6: All-Crops Daily Summary Table](#step-6-all-crops-daily-summary-table)
6. [Component-Level Technical & UX Specifications](#6-component-level-technical--ux-specifications)
7. [State Machine & Error / Offline Fallback Handling](#7-state-machine--error--offline-fallback-handling)
8. [Accessibility, Responsiveness & Mobile Ergonomics](#8-accessibility-responsiveness--mobile-ergonomics)
9. [QA Validation & Verification Matrix](#9-qa-validation--verification-matrix)

---

## 1. Executive Summary & Product Mission

In agricultural trade across India—and specifically in Tamil Nadu—smallholder and marginal farmers lose an estimated **15% to 35% of their net produce value** to unmonitored intermediary deductions, arbitrary weighbridge adjustments, and asymmetric market price awareness.

The **Live Mandi Prices & Exploitation Detector** (`prices.html`) serves as AgriConnect’s real-time price transparency and financial defense shield. It empowers farmers with:
1. **Official APMC Spot Price Discovery**: Live commodity rates (Min, Modal/Average, Max) verified against central Agmarknet / e-NAM feeds.
2. **Predictive 24-Hour AI Forecasting**: Linear regression modeling augmented by seasonal and regional festival demand surge detection.
3. **Interactive Exploitation Calculator**: Immediate, uncompromising mathematical auditing of any price offer made by a private vendor or middleman, explicitly highlighting money lost per kilogram, per harvest lot, per month, and annually.

---

## 2. Target Persona & Environmental Context

### Primary Persona: *Thiru. Ramasamy*
- **Demographics**: 48-year-old farmer, cultivating 3.5 acres in Pollachi / Tiruppur district.
- **Language Proficiency**: Fluent in spoken and written Tamil (தமிழ்); rudimentary English.
- **Device Profile**: 4G-enabled budget Android smartphone (1080p, 6.2-inch display), frequent screen glare from outdoor sunlight.
- **Cognitive Load & Behavioral Context**:
  - Checks market rates between **6:00 AM and 8:30 AM** before field harvesting and vendor negotiations.
  - Wants zero technical jargon: numbers must be huge, unambiguous, and color-coded.
  - Mistrusts hidden costs: appreciates explicit formulas and transparent data sourcing.

---

## 3. Design System, Color Tokens & Typography

The visual identity embodies an **earthy modern glassmorphic aesthetic**, blending high-tech predictive data with organic agricultural cues.

### 3.1 CSS Design Tokens
```css
:root {
  /* Core Palettes */
  --bg-dark: #0F172A;              /* Deep slate midnight */
  --glass-bg: rgba(255, 255, 255, 0.08);
  --glass-border: rgba(255, 255, 255, 0.15);
  --border-color: rgba(255, 255, 255, 0.12);

  /* Agricultural Brand Accents */
  --earth-brown: #3E2723;
  --soil-brown: #5D4037;
  --saffron: #FF6F00;              /* Primary Action / Alert */
  --leaf-green: #2E7D32;           /* Organic green */
  --cream: #FFF8E1;

  /* Semantic State Colors */
  --color-good: #10B981;           /* Emerald Green: Fair price, rising trend, safe deal */
  --color-avg: #F59E0B;            /* Amber Gold: Moderate price, range-bound */
  --color-low: #EF4444;            /* Crimson Red: Exploitation alert, falling trend, warning */

  /* Typography */
  --font-display: 'Yatra One', 'Noto Sans Tamil', cursive;
  --font-body: 'DM Sans', 'Noto Sans Tamil', -apple-system, sans-serif;
}
```

### 3.2 Sunlight Contrast Standards
- Text must satisfy a minimum **WCAG AAA contrast ratio (7:1)** against the dark slate backdrop.
- Vital monetary figures utilize `font-weight: 700` with high-luminance colors (Emerald `#10B981`, White `#FFFFFF`, Saffron `#FF6F00`).

---

## 4. Master Icon, Glyph & Emoji Catalog

Every icon across `prices.html` serves a distinct informational or behavioral purpose:

### 4.1 System & UI Action Icons

| Icon / Glyph | UI Location | Purpose & Action | Color / Style |
| :---: | :--- | :--- | :--- |
| **`←`** | Top Header (`#btnBack`) | Navigates back to Farmer Dashboard (`dashboard.html`) | Light Slate with circular hover halo |
| **`🌅`** | Morning Alert Banner | Signals early morning publish (6 AM – 8 AM) | Saffron Sunburst |
| **`🌱`** | Filter Column 1 Header | Identifies Step 1: Crop Selection | Emerald Leaf |
| **`⚖️`** | Filter Column 2 Header | Identifies Step 2: Weight & Quantity Selection | Warm Amber |
| **`📍`** | Filter Column 3 & Mandi Cards | Denotes Mandi geographic locations & user GPS location | Crimson Red / Saffron |
| **`🎯`** | Mandi Auto-Detect Button | Triggers browser HTML5 Geolocation API | Emerald Coral Accent |
| **`🔍`** | Mandi Search & Fetch CTA | Search Tamil Nadu Mandis / Fetch live prices | Pure White on Saffron |
| **`▼`** | Crop Parent Row | Indicates expandable sub-variety accordion (rotates 180°) | Neutral Gray $\rightarrow$ Emerald |
| **`🏪`** | Search Autocomplete Dropdown | Distinguishes regulated APMC Mandis from regular towns | Slate Blue Badge |
| **`📈`** | ML Strip Header | Introduces Machine Learning predictive forecasting | Emerald Accent |
| **`↑`** | Trend Indicator (`#mlTrend`) | Signals price is expected to rise tomorrow | Emerald Green (`#10B981`) |
| **`↓`** | Trend Indicator (`#mlTrend`) | Signals price is expected to drop tomorrow | Crimson Red (`#EF4444`) |
| **`→`** | Trend Indicator (`#mlTrend`) | Signals price is expected to remain range-bound | Amber Gold (`#F59E0B`) |
| **`⚠️`** | Festival Price Spike Alert | Warns farmer not to sell before festival surge | Warning Amber |
| **`🔴`** | Cheating Alert & Unread Nav Dot | High-urgency alert indicating middleman exploitation | Pure Red (`#EF4444`) |
| **`🟢`** | Fair Price Confirmation Badge | Confirms vendor offer meets or exceeds safe floor price | Pure Green (`#10B981`) |
| **`₹`** | Currency Input & Metric Badges | Indian Rupee financial indicator | Saffron / Crisp White |
| **`✅`** | Status Confirmations | Confirms GPS lock, valid price, or completed deal | Forest Green |
| **`❌`** | Geolocation Error / Warning | Location permission denied or missing input | Crimson Red |
| **`📊`** | Summary Table Header | Marks the 18-crop daily price overview table | Aqua Cyan |
| **`💡`** | Selling Strategy Advice | Highlights strategic selling / holding advice | Goldenrod |

### 4.2 Commodity Crop Emojis (All 18 Supported Crops)

| Emoji | Crop Identifier | English Name | Tamil Name (தமிழ்) | Hindi Name (हिंदी) | Verified Sub-Varieties |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 🍅 | `tomato` | Tomato | தக்காளி | टमाटर | Cherry, Roma, Beefsteak, Heirloom, Grape |
| 🧅 | `onion` | Onion / Shallots | வெங்காயம் | प्याज | Red Onion, White, Yellow, Spring, Shallot |
| 🌾 | `rice` | Rice / Paddy | நெல் / அரிசி | चावल | Basmati, Jasmine, Sona Masuri, Samba, Sticky |
| 🌿 | `wheat` | Wheat | கோதுமை | गेहूँ | Durum, Hard Red, Soft Wheat, Emmer, Einkorn |
| 🎋 | `sugarcane` | Sugarcane | கரும்பு | गन्ना | CO 86032, CO 0238, COJ 64, CO 05011 |
| ☁️ | `cotton` | Cotton | பருத்தி | कपास | Bt Cotton, Egyptian, Pima, Upland, Organic |
| 🍌 | `banana` | Banana | வாழை | केला | Cavendish, Robusta, Nendran, Red Banana, Poovan |
| 🥭 | `mango` | Mango | மாம்பழம் | आम | Alphonso, Banganapalli, Dasheri, Kesar, Totapuri |
| 🥔 | `potato` | Potato | உருளைக்கிழங்கு | आलू | Russet, Red Potato, Yukon Gold, Fingerling |
| 🌶️ | `chilli` | Chilli | மிளகாய் | मिर्च | Green Chilli, Red, Kashmiri, Byadgi, Bird's Eye |
| 🥜 | `groundnut` | Groundnut | வேர்க்கடலை | मूंगफली | Spanish, Virginia, Runner, Valencia |
| 🥥 | `coconut` | Coconut | தேங்காய் | नारियल | Tall Variety, Dwarf Variety, Hybrid Coconut |
| 🟡 | `turmeric` | Turmeric | மஞ்சள் | हल्दी | Salem Turmeric, Erode, Alleppey, Lakadong |
| 🌽 | `maize` | Maize / Corn | மக்காச்சோளம் | मक्का | Sweet Corn, Dent, Flint, Popcorn, Baby Corn |
| 🥕 | `carrot` | Carrot | கேரட் | गाजर | Orange Carrot, Red Carrot |
| 🟪 | `beetroot` | Beetroot | பீட்ரூட் | चुकंदर | Red Beet, Golden Beet |
| 🤍 | `radish` | Radish | முள்ளங்கி | मूली | White Radish, Red Radish |
| 🥬 | `cabbage` | Cabbage | முட்டைக்கோஸ் | पत्ता गोभी | Green Cabbage, Red Cabbage |

---

## 5. End-to-End User Flow & Architectural Steps

```
[ Step 0: Morning Alert / Entry from Dashboard ]
                      │
                      ▼
[ Step 1: 3-Column Interactive Filter Matrix ]
  ├─ 1A: Select Crop (Accordion with 18 Commodities & Sub-varieties)
  ├─ 1B: Select Quantity (Presets: 1, 5, 10, 50, 100, 500kg or Custom)
  └─ 1C: Select Mandi (GPS Auto-Detection or TN Search 33+ Towns)
                      │
                      ▼
[ Step 2: Dynamic Floating Action Trigger "Fetch Live Price" ]
                      │
                      ▼
[ Step 3: Real-Time Benchmark Price Results Card (Min / Modal / Max) ]
                      │
         ┌────────────┴────────────┐
         ▼                         ▼
[ Step 4: ML Prediction &      [ Step 5: Middleman Exploitation
  Festival Surge Alert ]         Detector Calculator ]
                                   ├─ Offered < 75% Modal: 🔴 Cheating Warning
                                   └─ Offered >= 75% Modal: 🟢 Fair Price
                      │
                      ▼
[ Step 6: All-Crops Daily Summary Benchmark Table ]
```

---

### Step 0: Morning Alert & Access Gates
1. **Unread Badge (`#navRedDot`)**: If time $\ge \text{09:00 AM}$ and the farmer has not checked rates today, a red notification dot appears beside the navigation icon.
2. **Morning Banner (`#morningBanner`)**: Between **6:00 AM and 8:00 AM**, a banner displays at the top:
   - Icon: `🌅`
   - Tamil: `காலை விலை புதுப்பிக்கப்பட்டது!`
   - English: `Today's mandi prices are now live — check before your vendor arrives.`
   - **Auto-Demonstration Flow**: Automatically pre-selects Banana 🍌 (50kg @ Coimbatore) to render live values immediately.

---

### Step 1: 3-Column Interactive Filter Matrix

#### Step 1A: Crop Selection (`#cropList`)
- Displays all 18 commodities inside a scrollable vertical list.
- Clicking a crop parent triggers `crop-parent.expanded` and opens sub-varieties with a smooth slide-down animation (`slideDown 0.3s ease-out`).
- Selecting a sub-variety applies the `.selected` state with an emerald dot (`.crop-sub-dot`) and sets `selectedCrop` & `selectedSub`.

#### Step 1B: Quantity Selection (`#qtyGrid` & `#qtyCustom`)
- 6 quick-select chips: `1 kg`, `5 kg`, `10 kg`, `50 kg`, `100 kg`, `500 kg`.
- Custom numeric input (`#qtyCustom`) with floating unit indicator `kg`.
- Entering a custom quantity automatically deselects preset chips and sets `selectedQty`.

#### Step 1C: Mandi Selection (`#mandiGrid`)
- **GPS Auto-Detect (`#btnDetectMandi`)**:
  - Invokes `navigator.geolocation.getCurrentPosition()`.
  - Runs the Haversine distance formula:
    $$d = 2R \arcsin\left(\sqrt{\sin^2\left(\frac{\Delta \phi}{2}\right) + \cos(\phi_1)\cos(\phi_2)\sin^2\left(\frac{\Delta \lambda}{2}\right)}\right)$$
  - Finds the closest of the 8 primary APMC mandis (*Coimbatore, Salem, Madurai, Chennai, Trichy, Dindigul, Erode, Tirunelveli*).
  - Selects the card and adds the badge: `📍 Auto-detected (current)`.
- **Tamil Nadu 33+ Locations Search (`#mandiSearchInput`)**:
  - Live filter covering 33+ districts and production belts.
  - If a non-mandi location is clicked (e.g., *Pollachi*), the UI displays the top 3 nearest official mandis with exact kilometer distances.

---

### Step 2: Dynamic Floating Action Trigger (`#checkPriceSection`)
- Stays hidden until `selectedCrop && selectedQty && selectedMandi` evaluate to true.
- Slides up with a prominent bouncy entrance.
- **Button Behavior**:
  - Text: `🔍 Fetch Live Price`
  - On click: Becomes disabled, spinner activates, triggers `fetchLivePrice()`, and scrolls smoothly to the results area.

---

### Step 3: Real-Time Benchmark Price Results (`#priceResultCard`)
- Displays selected crop emoji, localized variety name, quantity badge, and target mandi badge.
- **3 Price Metric Cards**:
  1. **Min Price**: Lowest registered auction lot today ($₹/\text{kg}$).
  2. **Modal Price**: The official benchmark fair price ($₹/\text{kg}$). Highlighted in an emerald/amber/red box based on ratio to max price.
  3. **Max Price**: Highest premium auction lot today ($₹/\text{kg}$).
- **Total Lot Valuation**:
  $$\text{Total Lot Value} = \text{Modal Price} \times \text{Selected Quantity}$$
  Rendered in bold $1.5\text{rem}$ text (e.g., `₹9,000`).
- **Data Source Label**: Confirms provenance (`Agmarknet API` or `Local Market Intelligence Engine`) with the current date.
- **Advisory Pathway**: Direct CTA button `View Crop Advisory →` redirecting to `advisory.html`.

---

### Step 4: Machine Learning Forecast & Festival Spike Alert (`#mlPredictionStrip`)
- **Tomorrow's Forecast Price (`#mlPredictedPrice`)**: Combines 7-day weighted historical moving averages with spot modal prices.
- **Market Trend Indicator (`#mlTrend`)**:
  - `↑` Rising (Emerald green)
  - `↓` Falling (Crimson red)
  - `→` Stable (Amber gold)
- **$R^2$ Confidence Ring SVG (`#mlConfidenceRing`)**:
  - Visual circular SVG conic-gradient representing statistical confidence ($0 - 100\%$).
- **Smart Selling Advice Box (`#mlAdviceBox`)**:
  - Rising: *"நாளை விற்கலாம் — விலை உயரும் (Sell tomorrow — price will rise)"*
  - Falling: *"இன்றே விற்கவும் — விலை குறையலாம் (Sell today — price may fall)"*
  - Low confidence ($< 60\%$): *"தரவு போதுமானதில்லை — கணிப்பு நம்பகமற்றது (Insufficient data — prediction unreliable)"*
- **Festival Price Surge Alert (`#mlFestivalAlert`)**:
  - Cross-references `festivals.csv` against current month and crop impact.
  - Example: `⚠️ பொங்கல் பண்டிகை நெருங்குகிறது — விலை 35% உயரும். காத்திருங்கள்! (Pongal approaching — price will rise 35%. Wait!)`.

---

### Step 5: Middleman Exploitation Detector Calculator (`#detectorCard`)
An interactive audit tool answering the central farmer dilemma: *"Are you being cheated by the middleman?"*

#### Input Field
- Label: *"தரகர் கொடுத்த விலை என்ன? (What price did the middleman offer you?)"*
- Input: Numeric value in $₹/\text{kg}$ with instant validation.
- CTA: `Calculate →` (`#btnCalculateLoss`).

#### Mathematical Rules
$$\text{Safe Floor Price} = 75\% \text{ of Live Mandi Modal Price}$$
$$\text{Loss per kg} = \text{Modal Price} - \text{Offered Price}$$
$$\text{Total Lot Loss} = \text{Loss per kg} \times \text{Selected Quantity}$$
$$\text{Monthly Projected Loss} = \text{Total Lot Loss} \times 26 \text{ harvest days}$$
$$\text{Yearly Projected Loss} = \text{Monthly Loss} \times 12$$

#### Output State A: Exploitation Detected (`Offered Price < Safe Floor Price`)
- Container triggers a screen shake animation (`.shake-alert`, $600\text{ms}$).
- Displays a prominent red card with an ASCII breakdown:

```text
🔴 எச்சரிக்கை! நீங்கள் ஏமாற்றப்படுகிறீர்கள்!
   WARNING! You are being cheated!

   ┌──────────────────────────────────────────────┐
   │ மண்டி விலை (Mandi Price):    ₹18  /kg        │
   │ தரகர் விலை (Offered Price):  ₹12  /kg        │
   │ கிலோவுக்கு நஷ்டம் (Loss/kg): ₹6              │
   ├──────────────────────────────────────────────┤
   │ 500kg மொத்த நஷ்டம்:          ₹3,000          │
   │ மாத நஷ்டம் (Monthly):       ₹78,000         │
   │ ஆண்டு நஷ்டம் (Yearly):       ₹9,36,000       │
   ├──────────────────────────────────────────────┤
   │ ₹14/kg-க்கு கீழே விற்காதீர்கள்!             │
   │ Do not sell below ₹14/kg!                   │
   └──────────────────────────────────────────────┘
```

#### Output State B: Fair Deal (`Offered Price >= Safe Floor Price`)
- Displays an emerald green card:
  - `🟢 விலை நியாயமாக உள்ளது. விற்கலாம். (Price is fair. You can proceed to sell.)`
  - Compares expected mandi return with vendor offer, confirming safe margin.

---

### Step 6: All-Crops Daily Summary Table (`.summary-table-section`)
- Tabular overview of all 18 commodities updated daily for baseline market benchmarking.
- **Columns**: `Crop (Emoji + Localized Name)`, `Min ₹/kg`, `Max ₹/kg`, `Modal ₹/kg`, `Trend`.
- Provides an immediate snapshot of high-demand vs. depressed produce across Tamil Nadu.

---

## 6. Component-Level Technical & UX Specifications

| Component | DOM Identifier | CSS Class | Key Event Listeners | Fail-Safe Behavior |
| :--- | :--- | :--- | :--- | :--- |
| **Back Navigation** | `#btnBack` | `.btn-back` | `click -> location.href='dashboard.html'` | Navigates back immediately |
| **Morning Alert** | `#morningBanner` | `.morning-banner` | Auto-timed via `checkMorningBanner()` | Hidden outside 6–8 AM window |
| **Crop Parent** | Dynamically created | `.crop-parent` | `click -> toggleAccordion()` | Collapses other open items |
| **Crop Sub-item** | Dynamically created | `.crop-sub-item` | `click -> selectSubCrop()` | Falls back to parent commodity |
| **Quantity Button** | Dynamically created | `.qty-btn` | `click -> setQuantity()` | Clears custom input |
| **Custom Quantity**| `#qtyCustom` | `.qty-custom-input` | `input -> setCustomQty()` | Clears preset chip active states |
| **GPS Auto-Detect** | `#btnDetectMandi` | `.btn-detect-mandi` | `click -> detectNearestMandi()` | Falls back to Coimbatore default |
| **Mandi Search** | `#mandiSearchInput` | `.form-input` | `input -> filterTowns()` | Hides on blur / outside click |
| **Fetch Rate CTA** | `#btnCheckPrice` | `.btn-check-price` | `click -> fetchLivePrice()` | Disabled during active fetch |
| **Price Card** | `#priceResultCard` | `.glass-card` | Rendered on fetch success | Displays cached / model values |
| **Loss Calculator**| `#btnCalculateLoss`| `.detector-btn-large` | `click -> calculateExploitation()` | Validates positive integers |

---

## 7. State Machine & Error / Offline Fallback Handling

```
[ User Action: Fetch Live Price ]
               │
               ▼
[ Attempt Official Agmarknet API (Timeout: 6000ms) ]
        │                             │
    [Success]                      [Fail / Timeout]
        │                             │
        ▼                             ▼
[ Render Live Mandi Records ]   [ Fallback Tier 1: Local CSV Cache (prices_cache.csv) ]
                                      │
                              [Match Found?]
                               ├─ Yes ──> Apply daily variance & render
                               └─ No  ──> [ Fallback Tier 2: Algorithmic Pricing Engine ]
                                               │
                                               ▼
                                          [ Seeded Deterministic Realistic Price ]
                                          [ Source: AgriConnect Market Engine ]
```

- **Resilience Standard**: Under zero connectivity (Airplane mode / local network dropout), the interface continues to operate using local storage, cached properties, and built-in procedural market models. **No HTTP 500 or broken UI states are ever exposed to the user.**

---

## 8. Accessibility, Responsiveness & Mobile Ergonomics

1. **Touch Targets**: All clickable chips, accordion headers, buttons, and inputs have a minimum tap dimension of **$48\text{px} \times 48\text{px}$** with an $8\text{px}$ touch buffer.
2. **Numeric Ergonomics**: Custom inputs employ `type="number"` and `inputmode="numeric"` to trigger native enlarged numpads on iOS and Android.
3. **Viewport Adaptations**:
   - **Desktop ($\ge 1024\text{px}$)**: 3-column filter grid ($1\text{fr}\ 1\text{fr}\ 1\text{fr}$) with dual-column results view.
   - **Tablet ($768\text{px} - 1023\text{px}$)**: 2-column filter matrix; Mandi selector spans full width.
   - **Mobile ($\le 767\text{px}$)**: Single-column linear vertical stack. Results card and Exploitation Calculator stack seamlessly with full-width action triggers.

---

## 9. QA Validation & Verification Matrix

| Test ID | Test Scenario | Expected Outcome | Verification Status |
| :---: | :--- | :--- | :---: |
| **TC-PR-01** | Trilingual text toggle (Ta / En / Hi) | All 18 crops, table headers, and advice change text without reload | PASS |
| **TC-PR-02** | Geolocation permission granted | Auto-selects closest APMC mandi & adds `📍 Auto-detected` badge | PASS |
| **TC-PR-03** | Geolocation permission denied | Button shows `❌ Location Denied` and gracefully reverts to manual selection | PASS |
| **TC-PR-04** | Sub-variety selection | Selection displays sub-crop name & dot without deselecting parent | PASS |
| **TC-PR-05** | API Timeout / Network Offline | Falls back smoothly to CSV cache & realistic price intelligence | PASS |
| **TC-PR-06** | Middleman price $< 75\%$ modal | Screen shake animation triggers; red ASCII table displays exact financial loss | PASS |
| **TC-PR-07** | Middleman price $\ge 75\%$ modal | Green fair deal banner displays with profit confirmation | PASS |
| **TC-PR-08** | Festival within 30 days | Dynamic alert banner displays festival name & predicted % surge | PASS |

---

*AgriConnect — Empowering Indian Farmers with Transparent, Exploitation-Free Digital Market Intelligence.*
