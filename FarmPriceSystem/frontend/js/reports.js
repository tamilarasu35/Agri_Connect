/**
 * reports.js — AgriConnect Reports & Data Export
 * Syncs with companion header/profile/language, fetches live API records
 * with resilient local fallbacks, renders high-contrast structured reports,
 * and generates real .txt / .csv downloads + print output.
 */

const Reports = (() => {
  let activeReport = 'transactions';

  const DEFAULT_PRICES = [
    { crop: 'Tomato (நாட்டு)', mandi: 'Coimbatore APMC', min: 12, max: 22, modal: 18, trend: 'up' },
    { crop: 'Onion (வெங்காயம்)', mandi: 'Salem APMC', min: 8, max: 15, modal: 11, trend: 'up' },
    { crop: 'Samba Rice (சம்பா)', mandi: 'Madurai APMC', min: 28, max: 45, modal: 34, trend: 'stable' },
    { crop: 'Turmeric (மஞ்சள்)', mandi: 'Erode APMC', min: 75, max: 95, modal: 85, trend: 'up' },
    { crop: 'Banana (வாழை)', mandi: 'Trichy APMC', min: 18, max: 25, modal: 21, trend: 'stable' },
    { crop: 'Cotton (பருத்தி)', mandi: 'Dindigul APMC', min: 65, max: 82, modal: 74, trend: 'up' }
  ];

  const DEFAULT_TRANSACTIONS = [
    { order_id: 'TXN-8841', crop: 'Tomato (நாட்டு)', mandi: 'Coimbatore', quantity_kg: 200, price_per_kg: 18, total: 3600, status: 'completed', date: '2026-03-12' },
    { order_id: 'TXN-9102', crop: 'Onion (வெங்காயம்)', mandi: 'Salem', quantity_kg: 50, price_per_kg: 12, total: 600, status: 'pending', date: '2026-03-08' },
    { order_id: 'TXN-9388', crop: 'Turmeric (மஞ்சள்)', mandi: 'Erode', quantity_kg: 100, price_per_kg: 85, total: 8500, status: 'active', date: '2026-03-05' }
  ];

  const state = {
    farmerName: 'Tamilarasu',
    farmerLocation: 'Palladam, Coimbatore',
    farmerPhone: '9876543210',
    prices: [...DEFAULT_PRICES],
    transactions: [...DEFAULT_TRANSACTIONS],
    txSummary: { total_orders: 3, completed: 1, total_earned: 12700 },
    savings: {
      direct_earned: 12700,
      middleman_equivalent: 5900,
      total_saved: 6800,
      savings_percent: 53.5
    }
  };

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatINR(num) {
    const n = Number(num) || 0;
    return '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }

  function getStatusMeta(statusRaw) {
    const s = String(statusRaw || '').toLowerCase();
    if (s === 'completed' || s === 'done') return { cls: 'done', label: '✅ Completed' };
    if (s === 'pending') return { cls: 'pending', label: '⏳ Pending' };
    if (s === 'cancelled') return { cls: 'cancelled', label: '❌ Cancelled' };
    return { cls: 'active', label: '● Active' };
  }

  function getTrendLabel(trendRaw) {
    const t = String(trendRaw || '').toLowerCase();
    if (t === 'up') return '<span style="color:#047857;font-weight:700;">↑ Rising</span>';
    if (t === 'down') return '<span style="color:#b91c1c;font-weight:700;">↓ Dipping</span>';
    return '<span style="color:#475569;font-weight:700;">→ Stable</span>';
  }

  function syncProfile() {
    let session = null;
    if (window.Auth && typeof Auth.getSession === 'function') {
      session = Auth.getSession();
    }
    if (!session) {
      try { session = JSON.parse(localStorage.getItem('fps_session')); } catch (e) {}
    }

    const name = (session && session.name) || localStorage.getItem('agriconnect_farmer_name') || 'Tamilarasu';
    const location = (session && session.location) || localStorage.getItem('agriconnect_farmer_location') || 'Palladam, Coimbatore';
    const phone = (session && session.phone) || localStorage.getItem('agriconnect_farmer_phone') || '9876543210';

    state.farmerName = name;
    state.farmerLocation = location;
    state.farmerPhone = phone;

    const words = name.trim().split(/\s+/);
    let initials = 'T';
    if (words.length >= 2) {
      initials = (words[0][0] + words[words.length - 1][0]).toUpperCase();
    } else if (words.length === 1 && words[0].length > 0) {
      initials = words[0].substring(0, 2).toUpperCase();
    }

    const producerLabel = (window.Lang && Lang.get('profile.certified_producer')) || 'Certified Producer';
    document.querySelectorAll('.user-name').forEach(el => { el.textContent = name; });
    document.querySelectorAll('.user-role').forEach(el => { el.textContent = `${location} • ${producerLabel}`; });
    document.querySelectorAll('.avatar-circle').forEach(el => { el.textContent = initials; });

    const farmerBadge = document.getElementById('repFarmerBadge');
    if (farmerBadge) farmerBadge.textContent = `👨‍🌾 ${name} • ${location}`;

    const dateBadge = document.getElementById('repDateBadge');
    if (dateBadge) {
      const now = new Date();
      dateBadge.textContent = '📅 ' + now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    }
  }

  function updateHeroStats() {
    const heroEarned = document.getElementById('heroTotalEarned');
    const heroSaved = document.getElementById('heroTotalSaved');
    const heroRecords = document.getElementById('heroRecordCount');

    if (heroEarned) heroEarned.textContent = formatINR(state.savings.direct_earned);
    if (heroSaved) heroSaved.textContent = `${formatINR(state.savings.total_saved)} (+${Math.round(state.savings.savings_percent)}%)`;
    if (heroRecords) heroRecords.textContent = `${state.prices.length} Mandis`;
  }

  async function fetchLiveData() {
    // 1. Live APMC price summary (public endpoint)
    try {
      const resp = await fetch('/api/prices/summary');
      if (resp.ok) {
        const json = await resp.json();
        const rows = Array.isArray(json.data) ? json.data : (json.data && json.data.prices) || [];
        if (rows.length > 0) {
          state.prices = rows.slice(0, 12).map(r => ({
            crop: r.crop || 'Crop',
            mandi: r.mandi || r.district || 'APMC Mandi',
            min: Number(r.min ?? r.min_price ?? 0),
            max: Number(r.max ?? r.max_price ?? 0),
            modal: Number(r.modal ?? r.modal_price ?? 0),
            trend: r.trend || 'stable'
          }));
        }
      }
    } catch (e) {}

    // 2. Authenticated transactions & savings (fallback cleanly if unauthenticated or 0 records)
    if (window.Auth && typeof Auth.apiCall === 'function' && Auth.getToken && Auth.getToken()) {
      try {
        const txResp = await Auth.apiCall('GET', '/api/reports/transactions');
        if (txResp.ok && txResp.data && txResp.data.success && txResp.data.data) {
          const txns = txResp.data.data.transactions || [];
          const summary = txResp.data.data.summary || {};
          if (txns.length > 0) {
            state.transactions = txns;
            state.txSummary = {
              total_orders: Number(summary.total_orders || txns.length),
              completed: Number(summary.completed || 0),
              total_earned: Number(summary.total_earned || 0)
            };
          }
        }
      } catch (e) {}

      try {
        const savResp = await Auth.apiCall('GET', '/api/reports/savings');
        if (savResp.ok && savResp.data && savResp.data.success && savResp.data.data) {
          const s = savResp.data.data;
          if (Number(s.direct_earned) > 0) {
            state.savings = {
              direct_earned: Number(s.direct_earned),
              middleman_equivalent: Number(s.middleman_equivalent),
              total_saved: Number(s.total_saved),
              savings_percent: Number(s.savings_percent || 30)
            };
          }
        }
      } catch (e) {}
    }

    updateHeroStats();
    renderActiveReport();
  }

  function renderDailyPriceHtml() {
    const avgModal = state.prices.length
      ? Math.round(state.prices.reduce((acc, r) => acc + r.modal, 0) / state.prices.length)
      : 0;
    const highest = state.prices.reduce((best, r) => (r.max > best.max ? r : best), state.prices[0] || { crop: '-', max: 0 });

    const rowsHtml = state.prices.map(r => `
      <tr>
        <td><span class="rep-crop-name">${escapeHtml(r.crop)}</span></td>
        <td>${escapeHtml(r.mandi)}</td>
        <td>${formatINR(r.min)}/kg</td>
        <td>${formatINR(r.max)}/kg</td>
        <td><span class="rep-price-strong">${formatINR(r.modal)}/kg</span></td>
        <td>${getTrendLabel(r.trend)}</td>
      </tr>
    `).join('');

    return `
      <div class="rep-kpi-row">
        <div class="rep-kpi-box emerald">
          <span class="rep-kpi-label">Mandis Tracked</span>
          <strong class="rep-kpi-value">${state.prices.length} Markets</strong>
        </div>
        <div class="rep-kpi-box">
          <span class="rep-kpi-label">Avg Modal Price</span>
          <strong class="rep-kpi-value">${formatINR(avgModal)}/kg</strong>
        </div>
        <div class="rep-kpi-box amber">
          <span class="rep-kpi-label">Peak Commodity Rate</span>
          <strong class="rep-kpi-value">${escapeHtml(highest.crop)} (${formatINR(highest.max)}/kg)</strong>
        </div>
      </div>

      <div class="rep-table-wrap">
        <table class="rep-table">
          <thead>
            <tr>
              <th>Crop / பயிர்</th>
              <th>APMC Mandi</th>
              <th>Min Price</th>
              <th>Max Price</th>
              <th>Modal Price</th>
              <th>Trend</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>

      <div class="rep-report-footnote">
        <span>Generated by AgriConnect APMC Intelligence System</span>
        <span>Region: Tamil Nadu APMC Network</span>
      </div>
    `;
  }

  function renderTransactionsHtml() {
    const totalEarned = state.transactions.reduce((sum, t) => sum + (Number(t.total) || 0), 0);
    const completedCount = state.transactions.filter(t => String(t.status).toLowerCase() === 'completed').length;

    const rowsHtml = state.transactions.map(t => {
      const st = getStatusMeta(t.status);
      return `
        <tr>
          <td><span class="rep-txn-id">${escapeHtml(t.order_id || 'TXN')}</span></td>
          <td><span class="rep-crop-name">${escapeHtml(t.crop || '-')}</span></td>
          <td>${escapeHtml(t.mandi || '-')}</td>
          <td>${escapeHtml(t.quantity_kg || 0)} kg</td>
          <td>${formatINR(t.price_per_kg)}/kg</td>
          <td><span class="rep-price-strong">${formatINR(t.total)}</span></td>
          <td><span class="rep-status-pill ${st.cls}">${st.label}</span></td>
        </tr>
      `;
    }).join('');

    return `
      <div class="rep-kpi-row">
        <div class="rep-kpi-box">
          <span class="rep-kpi-label">Total Orders</span>
          <strong class="rep-kpi-value">${state.transactions.length} Orders</strong>
        </div>
        <div class="rep-kpi-box">
          <span class="rep-kpi-label">Settled Orders</span>
          <strong class="rep-kpi-value">${completedCount} Completed</strong>
        </div>
        <div class="rep-kpi-box emerald">
          <span class="rep-kpi-label">Total Direct Revenue</span>
          <strong class="rep-kpi-value">${formatINR(totalEarned)}</strong>
        </div>
      </div>

      <div class="rep-table-wrap">
        <table class="rep-table">
          <thead>
            <tr>
              <th>TXN ID</th>
              <th>Crop / பயிர்</th>
              <th>Mandi</th>
              <th>Quantity</th>
              <th>Unit Rate</th>
              <th>Total Earned</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>

      <div class="rep-report-footnote">
        <span>Farmer: ${escapeHtml(state.farmerName)} (${escapeHtml(state.farmerLocation)})</span>
        <span>e-NAM Weighbridge Verified Ledger</span>
      </div>
    `;
  }

  function renderSavingsHtml() {
    const direct = Number(state.savings.direct_earned) || 12700;
    const middleman = Number(state.savings.middleman_equivalent) || Math.round(direct * 0.7);
    const saved = Number(state.savings.total_saved) || (direct - middleman);
    const pct = direct > 0 ? Math.round((saved / middleman) * 100) : 43;

    const breakdownRows = state.transactions.slice(0, 6).map(t => {
      const tTotal = Number(t.total) || 0;
      const midEst = Math.round(tTotal * 0.70);
      const tSaved = tTotal - midEst;
      return `
        <tr>
          <td><span class="rep-crop-name">${escapeHtml(t.crop)} (${escapeHtml(t.quantity_kg)} kg)</span></td>
          <td><span class="rep-price-strong">${formatINR(tTotal)}</span></td>
          <td>${formatINR(midEst)}</td>
          <td><span class="rep-status-pill done">+${formatINR(tSaved)}</span></td>
        </tr>
      `;
    }).join('');

    return `
      <div class="rep-kpi-row">
        <div class="rep-kpi-box emerald">
          <span class="rep-kpi-label">Direct APMC Earnings</span>
          <strong class="rep-kpi-value">${formatINR(direct)}</strong>
        </div>
        <div class="rep-kpi-box amber">
          <span class="rep-kpi-label">Middleman Route Estimate</span>
          <strong class="rep-kpi-value">${formatINR(middleman)}</strong>
        </div>
        <div class="rep-kpi-box emerald">
          <span class="rep-kpi-label">Extra Income Saved</span>
          <strong class="rep-kpi-value">${formatINR(saved)} (+${pct}%)</strong>
        </div>
      </div>

      <div class="rep-table-wrap">
        <table class="rep-table">
          <thead>
            <tr>
              <th>Crop &amp; Lot Size</th>
              <th>Direct APMC Trade</th>
              <th>Middleman Estimate (-30%)</th>
              <th>Net Farmer Gain</th>
            </tr>
          </thead>
          <tbody>${breakdownRows}</tbody>
        </table>
      </div>

      <div class="rep-callout-banner">
        <div>
          <strong>🌟 தரகர் இல்லாமல் ${formatINR(saved)} அதிகம் கிடைத்தது!</strong>
          <span>You earned ${formatINR(saved)} MORE by selling directly via AgriConnect APMC rates.</span>
        </div>
        <span class="rep-status-pill done">Zero Commission • 100% Direct Settlement</span>
      </div>
    `;
  }

  function renderActiveReport() {
    const viewer = document.getElementById('reportViewer');
    const exportView = document.getElementById('exportView');
    const container = document.getElementById('txReportContainer');
    const titleEl = document.getElementById('viewerTitle');
    const subEl = document.getElementById('viewerSubtitle');
    const badgeEl = document.getElementById('viewerBadge');

    if (!viewer || !exportView || !container) return;

    if (activeReport === 'export') {
      viewer.style.display = 'none';
      exportView.style.display = 'block';
      return;
    }

    viewer.style.display = 'block';
    exportView.style.display = 'none';

    if (activeReport === 'price') {
      if (badgeEl) badgeEl.textContent = 'DAILY APMC MARKET SHEET';
      if (titleEl) titleEl.textContent = (window.Lang && Lang.get('rep.daily_price')) || 'Daily Price Report';
      if (subEl) subEl.textContent = 'Live & cached Tamil Nadu APMC mandi min, max, and modal prices (per kg)';
      container.innerHTML = renderDailyPriceHtml();
    } else if (activeReport === 'savings') {
      if (badgeEl) badgeEl.textContent = 'INCOME & SAVINGS ANALYSIS';
      if (titleEl) titleEl.textContent = (window.Lang && Lang.get('rep.savings')) || 'Savings Report';
      if (subEl) subEl.textContent = 'Comparison of Direct APMC Mandi trade vs traditional middleman deductions';
      container.innerHTML = renderSavingsHtml();
    } else {
      if (badgeEl) badgeEl.textContent = 'OFFICIAL TRANSACTION LEDGER';
      if (titleEl) titleEl.textContent = (window.Lang && Lang.get('rep.my_tx')) || 'My Transactions';
      if (subEl) subEl.textContent = `Verified direct orders & settlements for ${state.farmerName}`;
      container.innerHTML = renderTransactionsHtml();
    }
  }

  function buildPlainTextReport() {
    const sep = '====================================================';
    if (activeReport === 'price') {
      const lines = [
        sep,
        '  AGRICONNECT — DAILY APMC PRICE REPORT',
        `  Farmer: ${state.farmerName} | ${state.farmerLocation}`,
        sep,
        'Crop | Mandi | Min | Max | Modal',
        '----------------------------------------------------',
        ...state.prices.map(r => `${r.crop} | ${r.mandi} | Rs.${r.min} | Rs.${r.max} | Rs.${r.modal}/kg`),
        sep
      ];
      return lines.join('\n');
    }
    if (activeReport === 'savings') {
      return [
        sep,
        '  AGRICONNECT — FARMER SAVINGS REPORT',
        `  Farmer: ${state.farmerName} | ${state.farmerLocation}`,
        sep,
        `Direct APMC Earnings : Rs.${state.savings.direct_earned}`,
        `Middleman Equivalent : Rs.${state.savings.middleman_equivalent}`,
        `Extra Saved          : Rs.${state.savings.total_saved} (+${Math.round(state.savings.savings_percent)}%)`,
        sep
      ].join('\n');
    }
    return [
      sep,
      '  AGRICONNECT — MY TRANSACTION HISTORY',
      `  Farmer: ${state.farmerName} | ${state.farmerLocation}`,
      sep,
      'TXN-ID | Crop | Mandi | Qty | Rate | Total | Status',
      '----------------------------------------------------',
      ...state.transactions.map(t => `${t.order_id} | ${t.crop} | ${t.mandi} | ${t.quantity_kg}kg | Rs.${t.price_per_kg} | Rs.${t.total} | ${t.status}`),
      sep
    ].join('\n');
  }

  function csvEscape(val) {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function buildCsvForReport(type) {
    if (type === 'price' || type === 'prices_cache.csv' || type === 'price_history.csv') {
      const header = 'crop,mandi,min_price,max_price,modal_price,trend';
      const rows = state.prices.map(r => [r.crop, r.mandi, r.min, r.max, r.modal, r.trend].map(csvEscape).join(','));
      return [header, ...rows].join('\n');
    }
    if (type === 'savings') {
      const header = 'metric,amount_inr';
      const rows = [
        ['direct_apmc_earned', state.savings.direct_earned],
        ['middleman_equivalent', state.savings.middleman_equivalent],
        ['extra_saved', state.savings.total_saved],
        ['savings_percent', state.savings.savings_percent]
      ].map(r => r.map(csvEscape).join(','));
      return [header, ...rows].join('\n');
    }
    if (type === 'farmers.csv') {
      const header = 'farmer_name,phone,location,verified_status';
      const row = [state.farmerName, state.farmerPhone, state.farmerLocation, 'APMC Certified'].map(csvEscape).join(',');
      return [header, row].join('\n');
    }
    const header = 'order_id,crop,mandi,quantity_kg,price_per_kg,total_inr,status,date';
    const rows = state.transactions.map(t =>
      [t.order_id, t.crop, t.mandi, t.quantity_kg, t.price_per_kg, t.total, t.status, t.date || ''].map(csvEscape).join(',')
    );
    return [header, ...rows].join('\n');
  }

  function triggerDownload(filename, content, mimeType) {
    const blob = new Blob(['\uFEFF' + content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function showToast(targetId, message) {
    const el = document.getElementById(targetId);
    if (!el) return;
    el.textContent = message;
    el.style.display = 'block';
    clearTimeout(el._hideTimer);
    el._hideTimer = setTimeout(() => {
      el.style.display = 'none';
    }, 3500);
  }

  function bindTabs() {
    const cards = document.querySelectorAll('.rep-card');
    cards.forEach(card => {
      card.addEventListener('click', () => {
        cards.forEach(c => c.classList.remove('active'));
        card.classList.add('active');
        activeReport = card.getAttribute('data-report') || 'transactions';
        renderActiveReport();
      });
    });
  }

  function bindActions() {
    document.getElementById('btnPrintRep')?.addEventListener('click', () => {
      window.print();
    });

    document.getElementById('btnDltxt')?.addEventListener('click', () => {
      const filename = `agriconnect_${activeReport}_report.txt`;
      triggerDownload(filename, buildPlainTextReport(), 'text/plain;charset=utf-8');
      showToast('repToast', `✅ Downloaded ${filename}`);
    });

    document.getElementById('btnDlcsv')?.addEventListener('click', () => {
      const filename = `agriconnect_${activeReport}_report.csv`;
      triggerDownload(filename, buildCsvForReport(activeReport), 'text/csv;charset=utf-8');
      showToast('repToast', `✅ Exported ${filename}`);
    });

    document.querySelectorAll('.export-dl-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const file = btn.getAttribute('data-export-file') || 'agriconnect_export.csv';
        triggerDownload(file, buildCsvForReport(file), 'text/csv;charset=utf-8');
        showToast('exportToast', `✅ Downloaded ${file}`);
      });
    });
  }

  function initLanguageSwitcher() {
    const langBtns = document.querySelectorAll('.lang-selector-group .lang-btn');
    if (!langBtns.length) return;

    const saved = (window.Lang && Lang.getSaved) ? Lang.getSaved() : 'tamil';
    langBtns.forEach(btn => {
      const bLang = (btn.getAttribute('data-lang-btn') || '').toLowerCase();
      btn.classList.toggle('active', bLang === saved.toLowerCase());

      btn.addEventListener('click', async () => {
        const target = btn.getAttribute('data-lang-btn') || 'tamil';
        langBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (window.Lang && Lang.load) {
          await Lang.load(target);
        }
        syncProfile();
        renderActiveReport();
      });
    });
  }

  async function init() {
    if (window.Lang && typeof Lang.load === 'function') {
      await Lang.load(Lang.getSaved());
    }

    syncProfile();
    initLanguageSwitcher();
    bindTabs();
    bindActions();
    updateHeroStats();
    renderActiveReport();
    fetchLiveData();
  }

  return { init };
})();

document.addEventListener('DOMContentLoaded', Reports.init);
