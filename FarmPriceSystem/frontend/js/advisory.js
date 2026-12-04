/**
 * advisory.js - Crop Advisory & Market Intelligence Module
 * Linked directly with:
 *  - Real-Time Open-Meteo Weather & Soil Moisture (/api/weather)
 *  - Live / Cached APMC Mandi Intelligence (/api/advisory/top-crops)
 *  - District-Level Price Predictor (/api/prices/predict)
 *  - Festival Demand Calendar (/api/advisory/festivals)
 *  - Farmer Crowdsource Price Reports (/api/advisory/crowd-report)
 */

const Advisory = (() => {
  const CROP_EMOJIS = {
    turmeric: '🟠', mango: '🥭', chilli: '🌶️', tomato: '🍅', coconut: '🥥',
    onion: '🧅', rice: '🌾', wheat: '🌿', sugarcane: '🎋', cotton: '☁️',
    banana: '🍌', potato: '🥔', groundnut: '🥜', maize: '🌽', carrot: '🥕',
    beetroot: '🫐', radish: '🥢', cabbage: '🥬'
  };

  function getEmoji(cropName) {
    return CROP_EMOJIS[String(cropName || '').toLowerCase()] || '🌱';
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ============================
  // FETCH & RENDER REAL-TIME WEATHER (Open-Meteo via /api/weather)
  // ============================
  async function fetchAndRenderWeather() {
    const elDistrict = document.getElementById('advWeatherDistrict');
    const elTemp = document.getElementById('advWeatherTemp');
    const elCond = document.getElementById('advWeatherCondition');
    const elIcon = document.getElementById('advWeatherIcon');
    const elHum = document.getElementById('advWeatherHumidity');
    const elWind = document.getElementById('advWeatherWind');
    const elSoil = document.getElementById('advWeatherSoil');
    const elAdv = document.getElementById('advWeatherAdvisory');

    try {
      let district = 'Coimbatore';
      let lat = 11.0168, lon = 76.9558;

      try {
        const session = JSON.parse(localStorage.getItem('fps_session') || '{}');
        if (session && session.location) {
          const parts = session.location.split(',').map(s => s.trim());
          if (parts.length > 1) district = parts[parts.length - 1];
          else if (parts.length === 1 && parts[0]) district = parts[0];
        }
        const storedGps = JSON.parse(localStorage.getItem('fps_farmer_gps') || sessionStorage.getItem('fps_farmer_gps') || 'null');
        if (storedGps && storedGps.lat && storedGps.lon) {
          lat = Number(storedGps.lat);
          lon = Number(storedGps.lon);
        }
      } catch (e) {}

      const res = await fetch(`/api/weather?district=${encodeURIComponent(district)}&lat=${lat}&lng=${lon}`, {
        signal: AbortSignal.timeout(7000)
      });
      const json = await res.json();
      const w = (json && json.data) ? json.data : json;

      if (!res.ok || !w || w.available === false) {
        if (elDistrict) elDistrict.textContent = `${district}, Tamil Nadu`;
        if (elTemp) elTemp.textContent = '--°C';
        if (elCond) elCond.textContent = 'Live weather feed temporarily unavailable';
        if (elHum) elHum.textContent = '--%';
        if (elWind) elWind.textContent = '-- km/h';
        if (elSoil) elSoil.textContent = '--%';
        if (elAdv) elAdv.textContent = (w && w.advisory) || 'Unable to reach Open-Meteo weather service. Please retry.';
        return;
      }

      const lang = (window.Lang && Lang.getCurrent) ? Lang.getCurrent() : 'tamil';
      const condText = lang === 'tamil' ? (w.condition_ta || w.condition)
                     : lang === 'hindi' ? (w.condition_hi || w.condition)
                     : w.condition;
      const advText  = lang === 'tamil' ? (w.advisory_ta || w.advisory)
                     : lang === 'hindi' ? (w.advisory_hi || w.advisory)
                     : w.advisory;

      if (elDistrict) elDistrict.textContent = `${w.district || district}, Tamil Nadu`;
      if (elTemp) elTemp.textContent = `${Math.round(Number(w.temperature))}°C`;
      if (elCond) elCond.textContent = `${condText} • ${w.source || 'Open-Meteo Live'}`;
      if (elIcon) elIcon.textContent = w.icon || '⛅';
      if (elHum) elHum.textContent = `${Math.round(Number(w.humidity))}%`;
      if (elWind) elWind.textContent = `${Number(w.wind_speed ?? 0).toFixed(1)} km/h`;
      if (elSoil) elSoil.textContent = w.soil_moisture || 'N/A';
      if (elAdv) elAdv.textContent = advText || '';
    } catch (err) {
      console.warn('Weather API error:', err);
      if (elCond) elCond.textContent = 'Weather service unavailable';
      if (elAdv) elAdv.textContent = 'Could not fetch live weather telemetry. Check internet connection.';
    }
  }

  // ============================
  // RENDER TOP CROPS (Linked to APMC Price & Prediction API)
  // ============================
  async function renderTopCrops() {
    const listMain = document.getElementById('top-crops-list');
    let crops = [];

    try {
      const res = await fetch('/api/advisory/top-crops', { signal: AbortSignal.timeout(6000) });
      if (res.ok) {
        const json = await res.json();
        const liveList = (json && Array.isArray(json.data)) ? json.data : (Array.isArray(json) ? json : []);
        crops = liveList.map((item, idx) => ({
          rank: item.rank || (idx + 1),
          id: String(item.crop || item.name || 'crop').toLowerCase(),
          emoji: getEmoji(item.crop || item.name),
          name: item.crop || item.name || 'Crop',
          nameKey: `crop.${String(item.crop || item.id || '').toLowerCase()}`,
          location: item.mandi || item.location || 'Tamil Nadu',
          price: Number(item.price || item.avgPrice || 0),
          trendPerc: Number(item.trend_percent ?? item.trendPerc ?? 0),
          trend: item.trend || 'stable',
          isLive: Boolean(item.is_live)
        }));
      }
    } catch (e) {
      console.warn('Top crops API error:', e);
    }

    if (listMain) {
      listMain.innerHTML = '';
      if (!crops.length) {
        listMain.innerHTML = `<div class="py-6 text-center text-xs font-semibold text-slate-500">No APMC top-crop data returned by API right now.</div>`;
        return;
      }

      crops.forEach(c => {
        const div = document.createElement('div');
        div.className = 'py-3 px-1 flex items-center justify-between hover:bg-slate-50/80 rounded-xl transition-colors';

        let trendClass = 'text-slate-500';
        let trendText = '→ Stable';
        if (c.trend === 'up') {
          trendClass = 'text-emerald-600';
          trendText = `↑ +${Math.abs(c.trendPerc).toFixed(1)}%`;
        } else if (c.trend === 'down') {
          trendClass = 'text-rose-600';
          trendText = `↓ -${Math.abs(c.trendPerc).toFixed(1)}%`;
        }

        const cropName = (window.Lang && Lang.get(c.nameKey)) || c.name;

        div.innerHTML = `
          <div class="flex items-center gap-3">
            <span class="crop-rank-pill text-xs font-extrabold w-7 h-7 rounded-xl flex items-center justify-center shrink-0">#${c.rank}</span>
            <span class="text-2xl">${c.emoji}</span>
            <div>
              <p class="text-sm font-bold text-slate-900 leading-tight">${escapeHtml(cropName)} <span class="font-normal text-xs text-slate-500">(${escapeHtml(c.name)})</span></p>
              <span class="text-[11px] text-emerald-800 font-semibold bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">${escapeHtml(c.location)} Mandi</span>
            </div>
          </div>
          <div class="text-right flex items-center gap-3">
            <div>
              <p class="text-base font-extrabold text-slate-900 leading-tight">₹${Number(c.price).toFixed(1)}<span class="text-xs font-medium text-slate-500">/kg</span></p>
              <p class="text-[11px] font-bold ${trendClass}">${trendText}</p>
            </div>
            <button type="button" onclick="inspectCrop('${escapeHtml(c.name)}', ${Number(c.price)}, '${escapeHtml(c.location)}')" class="hidden sm:inline-flex text-xs font-bold text-emerald-700 hover:text-white hover:bg-emerald-600 border border-emerald-600/30 px-3 py-1.5 rounded-lg transition active:scale-95">
              Predict &amp; Check →
            </button>
          </div>
        `;
        listMain.appendChild(div);
      });
    }
  }

  // ============================
  // SYNC FESTIVAL DEMAND BANNER FROM /api/advisory/festivals
  // ============================
  async function loadFestivalBanner() {
    try {
      const res = await fetch('/api/advisory/festivals', { signal: AbortSignal.timeout(5000) });
      if (!res.ok) return;
      const json = await res.json();
      const list = (json && Array.isArray(json.data)) ? json.data : [];
      if (!list.length) return;

      const upcoming = list.find(f => Number(f.days_away) >= 0) || list[0];
      const titleEl = document.getElementById('festAlertTitle');
      if (titleEl && upcoming) {
        const days = Number(upcoming.days_away);
        titleEl.textContent = `${upcoming.festival || upcoming.name} (${upcoming.date}) — ${days >= 0 ? days + ' days away' : 'Seasonal Window'} | ${upcoming.impact_crop || upcoming.crops}`;
      }
    } catch (e) {
      console.warn('Festival API notice:', e);
    }
  }

  // ============================
  // LOAD REAL CROWD REPORTS (/api/advisory/crowd-report)
  // ============================
  async function loadCrowdReports() {
    const list = document.getElementById('recentReportsList');
    if (!list) return;
    try {
      const res = await fetch('/api/advisory/crowd-report', { signal: AbortSignal.timeout(5000) });
      if (!res.ok) return;
      const json = await res.json();
      const rows = (json && Array.isArray(json.data)) ? json.data : [];
      if (rows.length > 0) {
        list.innerHTML = rows.slice(0, 6).map(r => `
          <li class="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-100">
            <span class="font-semibold text-slate-800">• "${escapeHtml(r.crop)} ₹${escapeHtml(r.price)}/kg at ${escapeHtml(r.location)}"</span>
            <span class="text-[10px] text-slate-400 font-medium">${escapeHtml(r.created_at || '')}</span>
          </li>
        `).join('');
      }
    } catch (e) {}
  }

  // ============================
  // INIT
  // ============================
  async function init() {
    if (window.Lang && typeof Lang.load === 'function') {
      const savedLang = Lang.getSaved ? Lang.getSaved() : 'tamil';
      await Lang.load(savedLang);
    }

    await Promise.all([
      fetchAndRenderWeather(),
      renderTopCrops(),
      loadFestivalBanner(),
      loadCrowdReports()
    ]);

    if (window.Lang && typeof Lang.applyTranslations === 'function') {
      Lang.applyTranslations();
    }
  }

  return { init, fetchAndRenderWeather, renderTopCrops, loadCrowdReports };
})();

document.addEventListener('DOMContentLoaded', Advisory.init);
