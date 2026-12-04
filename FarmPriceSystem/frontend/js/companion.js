/**
 * AgriConnect Companion — Interactive Script Module
 * Controls live interactive features, OTP simulation, category filters,
 * APMC rate updates, carousel navigation, and language sync.
 */

document.addEventListener('DOMContentLoaded', () => {
  syncGlobalUserProfile();
  initLanguageSwitcher();
  initOtpSimulation();
  initCategoryFilters();
  initAPMCTableSort();
  initCommunityPriceSubmit();
  initCropCarouselScroll();
  initLiveTickerUpdate();
});

function syncGlobalUserProfile() {
  try {
    let session = null;
    if (window.Auth && typeof window.Auth.getSession === 'function') {
      session = window.Auth.getSession();
    }
    if (!session) {
      try { session = JSON.parse(localStorage.getItem('fps_session')); } catch(e){}
    }
    const name = (session && session.name) || localStorage.getItem('agriconnect_farmer_name') || 'Tamilarasu';
    const location = (session && session.location) || localStorage.getItem('agriconnect_farmer_location') || 'மதுரை, வாடிப்பட்டி';
    const phone = (session && session.phone) || localStorage.getItem('agriconnect_farmer_phone') || '9876543210';

    const words = name.trim().split(/\s+/);
    let initials = 'SS';
    if (words.length >= 2) {
      initials = (words[0][0] + words[words.length - 1][0]).toUpperCase();
    } else if (words.length === 1 && words[0].length > 0) {
      initials = words[0].substring(0, 2).toUpperCase();
    }

    const producerLabel = (window.Lang && window.Lang.get('profile.certified_producer')) || 'Certified Producer';
    const goodMorningLabel = (window.Lang && window.Lang.get('companion.good_morning')) || 'Good Morning';
    const commandCenterLabel = (window.Lang && window.Lang.get('companion.greeting_sub')) || 'Farmer Command Center';
    const farmLocLabel = (window.Lang && window.Lang.get('dossier.farm_location')) || 'Farm Location:';

    // 1. Header widget
    document.querySelectorAll('.user-name').forEach(el => el.textContent = name);
    document.querySelectorAll('.user-role').forEach(el => el.textContent = `${location} • ${producerLabel}`);
    document.querySelectorAll('.avatar-circle').forEach(el => el.textContent = initials);

    // 2. Greeting headings
    const mainHeading = document.querySelector('.greeting-main-heading');
    if (mainHeading) mainHeading.innerHTML = `${goodMorningLabel}, ${name} 👨‍🌾`;
    const subHeading = document.getElementById('mainGreetingSubheading') || document.querySelector('.greeting-tamil-subheading');
    if (subHeading) subHeading.textContent = `${goodMorningLabel} • ${location} ${commandCenterLabel}`;

    const subLoc = document.querySelector('.greeting-meta-strip span:first-child');
    if (subLoc) subLoc.textContent = `📍 ${location}`;

    // 3. Certified Producer Dossier
    const dossierAvatar = document.getElementById('dossierAvatar') || document.querySelector('.dossier-farmer-row .avatar-circle');
    const dossierName = document.getElementById('dossierName') || document.querySelector('.dossier-farmer-row strong');
    const dossierLic = document.getElementById('dossierLic') || document.querySelector('.dossier-farmer-row div div');
    const dossierReg = document.getElementById('dossierReg');
    
    if (dossierAvatar) dossierAvatar.textContent = initials;
    if (dossierName) dossierName.textContent = name;
    if (dossierLic) dossierLic.textContent = `APMC Lic #TN-FARM-${phone.slice(-4)}`;
    if (dossierReg) dossierReg.textContent = `${farmLocLabel} ${location}`;

    // 4. Certified Producer Seller rows
    document.querySelectorAll('.seller-profile-row').forEach((row) => {
      const avatar = row.querySelector('.avatar-circle');
      const text = row.querySelector('span');
      if (avatar) avatar.textContent = initials;
      if (text) text.textContent = `${name} • ${location} (${producerLabel})`;
    });
  } catch(e){}
}

/* -------------------------------------------------------------------------- */
/* 1. Language Switcher Integration                                           */
/* -------------------------------------------------------------------------- */
function initLanguageSwitcher() {
  const langBtns = document.querySelectorAll('.lang-selector-group .lang-btn');
  if (!langBtns.length) return;

  // Sync active pill state on load
  const saved = (window.Lang && typeof window.Lang.getSaved === 'function') ? window.Lang.getSaved() : 'tamil';
  langBtns.forEach(b => {
    const bLang = b.getAttribute('data-lang-btn') || '';
    if (bLang.toLowerCase() === saved.toLowerCase()) {
      b.classList.add('active');
    } else {
      b.classList.remove('active');
    }
  });

  langBtns.forEach(btn => {
    btn.addEventListener('click', async () => {
      const targetLang = btn.getAttribute('data-lang-btn') || 'tamil';
      
      // Update UI active state across all buttons
      langBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      // Call global Lang handler
      if (window.Lang && typeof window.Lang.load === 'function') {
        await window.Lang.load(targetLang);
      }
      syncGlobalUserProfile();
    });
  });

  // Listen for language changes from anywhere
  window.addEventListener('fps_language_changed', () => {
    syncGlobalUserProfile();
  });
}

/* -------------------------------------------------------------------------- */
/* 2. Interactive OTP Escrow Simulation Demo                                  */
/* -------------------------------------------------------------------------- */
function initOtpSimulation() {
  const otpInputs = document.querySelectorAll('.otp-single-input');
  const verifyBtn = document.getElementById('verifyOtpBtn');
  const successAlert = document.getElementById('otpSuccessAlert');

  if (!otpInputs.length) return;

  // Auto focus next input
  otpInputs.forEach((input, index) => {
    input.addEventListener('input', (e) => {
      if (e.target.value.length === 1 && index < otpInputs.length - 1) {
        otpInputs[index + 1].focus();
      }
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !e.target.value && index > 0) {
        otpInputs[index - 1].focus();
      }
    });
  });

  if (verifyBtn) {
    verifyBtn.addEventListener('click', () => {
      let code = '';
      otpInputs.forEach(i => code += i.value);

      if (code.length < 4) {
        alert('Please enter complete 4-digit weighbridge OTP code.');
        return;
      }

      verifyBtn.textContent = 'Verifying Escrow Lock...';
      verifyBtn.disabled = true;

      setTimeout(() => {
        verifyBtn.textContent = '✓ Verified & Released';
        verifyBtn.style.background = '#22c55e';
        
        if (successAlert) {
          successAlert.classList.add('show');
          successAlert.innerHTML = `
            <strong>✓ Instant Payout Executed!</strong><br>
            ₹18,960 successfully credited to State Bank A/C ending in 4521.<br>
            <small style="opacity: 0.8;">Transaction Ref: eKISAN-TXN#2024-884920 • Weighbridge Slip verified</small>
          `;
        }
      }, 1000);
    });
  }
}

/* -------------------------------------------------------------------------- */
/* 3. Category & Quality Grade Filter Pills                                   */
/* -------------------------------------------------------------------------- */
function initCategoryFilters() {
  const catPills = document.querySelectorAll('.cat-pill');
  const gradeBtns = document.querySelectorAll('.grade-pill-btn');
  const listingCards = document.querySelectorAll('.market-listing-card');

  catPills.forEach(pill => {
    pill.addEventListener('click', () => {
      catPills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');

      const selectedCategory = pill.getAttribute('data-category');
      filterListings(selectedCategory, getCurrentActiveGrade());
    });
  });

  gradeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      gradeBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const selectedGrade = btn.getAttribute('data-grade');
      filterListings(getCurrentActiveCategory(), selectedGrade);
    });
  });

  function getCurrentActiveCategory() {
    const activePill = document.querySelector('.cat-pill.active');
    return activePill ? activePill.getAttribute('data-category') : 'all';
  }

  function getCurrentActiveGrade() {
    const activeGrade = document.querySelector('.grade-pill-btn.active');
    return activeGrade ? activeGrade.getAttribute('data-grade') : 'all';
  }

  function filterListings(category, grade) {
    listingCards.forEach(card => {
      const cardCat = card.getAttribute('data-crop-category') || 'vegetables';
      const cardGrade = card.getAttribute('data-crop-grade') || 'A';

      const matchesCat = (category === 'all' || category === cardCat);
      const matchesGrade = (grade === 'all' || grade === cardGrade);

      if (matchesCat && matchesGrade) {
        card.style.display = 'flex';
      } else {
        card.style.display = 'none';
      }
    });
  }
}

/* -------------------------------------------------------------------------- */
/* 4. APMC Table Sorting                                                     */
/* -------------------------------------------------------------------------- */
function initAPMCTableSort() {
  const tableHeaders = document.querySelectorAll('.apmc-spot-table th[data-sort]');
  const tableBody = document.querySelector('.apmc-spot-table tbody');

  if (!tableHeaders.length || !tableBody) return;

  tableHeaders.forEach(th => {
    th.addEventListener('click', () => {
      const key = th.getAttribute('data-sort');
      const currentOrder = th.getAttribute('data-order') === 'asc' ? 'desc' : 'asc';
      th.setAttribute('data-order', currentOrder);

      const rows = Array.from(tableBody.querySelectorAll('tr'));
      rows.sort((a, b) => {
        const cellA = a.querySelector(`[data-col="${key}"]`)?.textContent.trim() || '';
        const cellB = b.querySelector(`[data-col="${key}"]`)?.textContent.trim() || '';

        const numA = parseFloat(cellA.replace(/[^0-9.-]+/g, '')) || cellA;
        const numB = parseFloat(cellB.replace(/[^0-9.-]+/g, '')) || cellB;

        if (numA < numB) return currentOrder === 'asc' ? -1 : 1;
        if (numA > numB) return currentOrder === 'asc' ? 1 : -1;
        return 0;
      });

      rows.forEach(r => tableBody.appendChild(r));
    });
  });
}

/* -------------------------------------------------------------------------- */
/* 5. Community Price Submission Modal / Feature                               */
/* -------------------------------------------------------------------------- */
function initCommunityPriceSubmit() {
  const submitBtn = document.getElementById('btnSubmitPriceReport');
  if (!submitBtn) return;

  submitBtn.addEventListener('click', () => {
    const crop = prompt('Enter Crop Name (e.g. Tomato / Shallots):', 'Tomato');
    if (!crop) return;
    const price = prompt(`Enter Current Mandi Rate for ${crop} (₹/kg):`, '24');
    if (!price) return;
    const location = prompt('Enter Village / Mandi Location:', 'Palladam');

    const priceList = document.querySelector('.community-price-list');
    if (priceList) {
      const newItem = document.createElement('div');
      newItem.className = 'price-report-item';
      newItem.innerHTML = `
        <div>
          <strong>${crop} (${location})</strong><br>
          <small>Reported by You • Just now</small>
        </div>
        <div style="text-align: right;">
          <strong style="color: #047857; font-size: 16px;">₹${price}/kg</strong>
          <div style="font-size: 11px; color: #16a34a;">Market Signal</div>
        </div>
      `;
      priceList.prepend(newItem);
    }
  });
}

/* -------------------------------------------------------------------------- */
/* 6. Active Crops Carousel Touch / Scroll Helpers                             */
/* -------------------------------------------------------------------------- */
function initCropCarouselScroll() {
  const carousel = document.querySelector('.carousel-scroll-wrapper');
  if (!carousel) return;

  let isDown = false;
  let startX;
  let scrollLeft;

  carousel.addEventListener('mousedown', (e) => {
    isDown = true;
    startX = e.pageX - carousel.offsetLeft;
    scrollLeft = carousel.scrollLeft;
  });
  carousel.addEventListener('mouseleave', () => isDown = false);
  carousel.addEventListener('mouseup', () => isDown = false);
  carousel.addEventListener('mousemove', (e) => {
    if (!isDown) return;
    e.preventDefault();
    const x = e.pageX - carousel.offsetLeft;
    const walk = (x - startX) * 2;
    carousel.scrollLeft = scrollLeft - walk;
  });
}

/* -------------------------------------------------------------------------- */
/* 7. Real APMC Ticker, Spot Table & AI Forecast Sync (Zero Fake Random Data) */
/* -------------------------------------------------------------------------- */
async function initLiveTickerUpdate() {
  async function syncMarketWidgets() {
    try {
      const res = await fetch('/api/prices/summary', { signal: AbortSignal.timeout(6000) });
      if (!res.ok) return;
      const json = await res.json();
      const items = (json && Array.isArray(json.data)) ? json.data : [];
      if (!items.length) return;

      // 1. Update live ticker strip with real APMC per-kg & per-quintal values
      const tickerContainer = document.querySelector('.ticker-scroll-container');
      if (tickerContainer) {
        const top = items.slice(0, 6);
        const buildItem = (r) => {
          const modalKg = Math.round(Number(r.modal || 0));
          const pct = Number(r.trend_percent || 0);
          const cls = r.trend === 'up' ? 'change-up' : r.trend === 'down' ? 'change-down' : 'change-up';
          const arrow = r.trend === 'up' ? '↑' : r.trend === 'down' ? '↓' : '→';
          const pctStr = pct !== 0 ? `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%` : 'Stable';
          return `
            <div class="ticker-item">
              <span class="crop-label">${r.crop} • ${r.mandi} APMC:</span>
              <span class="price-val">₹${modalKg}/kg (₹${(modalKg * 100).toLocaleString('en-IN')}/qtl)</span>
              <span class="${cls}">${arrow} ${pctStr}</span>
            </div>
          `;
        };
        const markup = top.map(buildItem).join('');
        tickerContainer.innerHTML = markup + markup; // duplicate for seamless scroll
      }

      // 2. Update APMC Certified Spot Rates table on dashboard
      const spotBody = document.querySelector('.apmc-spot-table tbody');
      if (spotBody) {
        const rowsHtml = items.slice(0, 6).map(r => {
          const minQ = Math.round(Number(r.min || 0) * 100);
          const maxQ = Math.round(Number(r.max || 0) * 100);
          const avgQ = Math.round(Number(r.modal || 0) * 100);
          const pct = Number(r.trend_percent || 0);
          const isDown = r.trend === 'down';
          const color = isDown ? 'var(--crimson-600)' : 'var(--agri-green-600)';
          const arrow = r.trend === 'up' ? '↑' : isDown ? '↓' : '→';
          const points = isDown ? '0,5 20,8 40,14 60,12 80,20' : '0,20 15,18 30,12 45,15 60,8 80,4';
          const stroke = isDown ? '#ef4444' : '#10b981';
          return `
            <tr>
              <td data-col="commodity"><strong>${r.crop}</strong><br><small>${r.mandi} APMC (${r.date})</small></td>
              <td data-col="high">₹${maxQ.toLocaleString('en-IN')}</td>
              <td data-col="low">₹${minQ.toLocaleString('en-IN')}</td>
              <td data-col="avg"><strong>₹${avgQ.toLocaleString('en-IN')}</strong></td>
              <td data-col="change" style="color:${color}; font-weight:700;">${arrow} ${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%</td>
              <td>
                <svg class="sparkline-svg" viewBox="0 0 80 24">
                  <polyline fill="none" stroke="${stroke}" stroke-width="2" points="${points}" />
                </svg>
              </td>
            </tr>
          `;
        }).join('');
        if (rowsHtml) spotBody.innerHTML = rowsHtml;
      }

      // 3. Update AI Price Forecast Card from /api/prices/predict
      const forecastCard = document.querySelector('.ai-forecast-card');
      if (forecastCard) {
        const primary = items.find(i => i.crop && i.crop.toLowerCase() === 'tomato') || items[0];
        if (primary) {
          const pRes = await fetch(`/api/prices/predict?crop=${encodeURIComponent(primary.crop)}&mandi=${encodeURIComponent(primary.mandi)}`, {
            signal: AbortSignal.timeout(5000)
          });
          if (pRes.ok) {
            const pJson = await pRes.json();
            if (pJson.success && pJson.data) {
              const d = pJson.data;
              const sub = forecastCard.querySelector('.section-header-flex div div');
              if (sub) sub.textContent = `Tomorrow's Prediction: ${d.crop} (${d.mandi})`;
              const confBadge = forecastCard.querySelector('.crop-stage-badge');
              if (confBadge) confBadge.textContent = `Confidence ${d.confidence}% (${d.data_points} pts)`;
              const peakEl = forecastCard.querySelector('.forecast-data-grid div div');
              if (peakEl) peakEl.textContent = `₹${Math.round(Number(d.predicted) * 100).toLocaleString('en-IN')} / qtl (₹${Math.round(d.predicted)}/kg)`;
              const diffEl = forecastCard.querySelector('.forecast-data-grid div span:last-child');
              if (diffEl) diffEl.textContent = `${Number(d.change_percent) >= 0 ? '+' : ''}${d.change_percent}% vs today`;
              const recEl = forecastCard.querySelector('.forecast-recommendation-box p');
              if (recEl && d.advice) recEl.textContent = d.advice;
            }
          }
        }
      }
    } catch (e) {
      console.warn('Market widget sync notice:', e.message);
    }
  }

  await syncMarketWidgets();
  setInterval(syncMarketWidgets, 5 * 60 * 1000); // Re-sync real backend cache every 5 min
}
