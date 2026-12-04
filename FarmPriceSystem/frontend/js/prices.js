/**
 * FarmPriceSystem — Phase 3: Live Mandi Price & Exploitation Detector
 */

const Prices = (() => {

  // ============================
  // CROP DATA (Updated with subs)
  // ============================
  const CROP_DATA = [
    { id: 'tomato', emoji: '🍅', nameKey: 'crop.tomato', subs: [{ id: 'deshi', nameKey: 'sub.deshi' }, { id: 'local', nameKey: 'sub.local' }, { id: 'cherry_tomato', nameKey: 'sub.cherry_tomato' }, { id: 'roma_tomato', nameKey: 'sub.roma_tomato' }, { id: 'other', nameKey: 'sub.other' }] },
    { id: 'onion', emoji: '🧅', nameKey: 'crop.onion', subs: [{ id: 'bellary', nameKey: 'sub.bellary' }, { id: 'onion_green', nameKey: 'sub.onion_green' }, { id: 'red_onion', nameKey: 'sub.red_onion' }, { id: 'white_onion', nameKey: 'sub.white_onion' }, { id: 'shallots', nameKey: 'sub.shallots' }] },
    { id: 'rice', emoji: '🌾', nameKey: 'crop.rice', subs: [{ id: 'basmati', nameKey: 'sub.basmati' }, { id: 'jasmine', nameKey: 'sub.jasmine' }, { id: 'sona_masuri', nameKey: 'sub.sona_masuri' }, { id: 'brown_rice', nameKey: 'sub.brown_rice' }, { id: 'sticky_rice', nameKey: 'sub.sticky_rice' }] },
    { id: 'wheat', emoji: '🌿', nameKey: 'crop.wheat', subs: [{ id: 'durum_wheat', nameKey: 'sub.durum_wheat' }, { id: 'hard_red_wheat', nameKey: 'sub.hard_red_wheat' }, { id: 'soft_wheat', nameKey: 'sub.soft_wheat' }, { id: 'emmer_wheat', nameKey: 'sub.emmer_wheat' }, { id: 'einkorn', nameKey: 'sub.einkorn' }] },
    { id: 'sugarcane', emoji: '🎋', nameKey: 'crop.sugarcane', subs: [{ id: 'co_86032', nameKey: 'sub.co_86032' }, { id: 'co_0238', nameKey: 'sub.co_0238' }, { id: 'coj_64', nameKey: 'sub.coj_64' }, { id: 'co_05011', nameKey: 'sub.co_05011' }, { id: 'copant_84211', nameKey: 'sub.copant_84211' }] },
    { id: 'cotton', emoji: '☁️', nameKey: 'crop.cotton', subs: [{ id: 'bt_cotton', nameKey: 'sub.bt_cotton' }, { id: 'egyptian_cotton', nameKey: 'sub.egyptian_cotton' }, { id: 'pima_cotton', nameKey: 'sub.pima_cotton' }, { id: 'upland_cotton', nameKey: 'sub.upland_cotton' }, { id: 'organic_cotton', nameKey: 'sub.organic_cotton' }] },
    { id: 'banana', emoji: '🍌', nameKey: 'crop.banana', subs: [{ id: 'poovan', nameKey: 'sub.poovan' }, { id: 'red_banana', nameKey: 'sub.red_banana' }, { id: 'karpura', nameKey: 'sub.karpura' }, { id: 'besrai', nameKey: 'sub.besrai' }, { id: 'banana_green', nameKey: 'sub.banana_green' }, { id: 'nendran', nameKey: 'sub.nendran' }, { id: 'robusta', nameKey: 'sub.robusta' }, { id: 'rasthali', nameKey: 'sub.rasthali' }] },
    { id: 'mango', emoji: '🥭', nameKey: 'crop.mango', subs: [{ id: 'mango_raw_ripe', nameKey: 'sub.mango_raw_ripe' }, { id: 'alphonso', nameKey: 'sub.alphonso' }, { id: 'banganapalli', nameKey: 'sub.banganapalli' }, { id: 'dasheri', nameKey: 'sub.dasheri' }, { id: 'kesar', nameKey: 'sub.kesar' }, { id: 'langra', nameKey: 'sub.langra' }, { id: 'totapuri', nameKey: 'sub.totapuri' }] },
    { id: 'potato', emoji: '🥔', nameKey: 'crop.potato', subs: [{ id: 'red_nanital', nameKey: 'sub.red_nanital' }, { id: 'hosur_red', nameKey: 'sub.hosur_red' }, { id: 'russet', nameKey: 'sub.russet' }, { id: 'red_potato', nameKey: 'sub.red_potato' }, { id: 'sweet_potato', nameKey: 'sub.sweet_potato' }] },
    { id: 'chilli', emoji: '🌶️', nameKey: 'crop.chilli', subs: [{ id: 'green_chilli', nameKey: 'sub.green_chilli' }, { id: 'red_chilli', nameKey: 'sub.red_chilli' }, { id: 'kashmiri', nameKey: 'sub.kashmiri' }, { id: 'byadgi', nameKey: 'sub.byadgi' }, { id: 'birds_eye', nameKey: 'sub.birds_eye' }] },
    { id: 'groundnut', emoji: '🥜', nameKey: 'crop.groundnut', subs: [{ id: 'big_with_shell', nameKey: 'sub.big_with_shell' }, { id: 'spanish_type', nameKey: 'sub.spanish_type' }, { id: 'virginia_type', nameKey: 'sub.virginia_type' }, { id: 'runner_type', nameKey: 'sub.runner_type' }] },
    { id: 'coconut', emoji: '🥥', nameKey: 'crop.coconut', subs: [{ id: 'tender_coconut', nameKey: 'sub.tender_coconut' }, { id: 'tall_variety', nameKey: 'sub.tall_variety' }, { id: 'dwarf_variety', nameKey: 'sub.dwarf_variety' }, { id: 'hybrid_coconut', nameKey: 'sub.hybrid_coconut' }] },
    { id: 'turmeric', emoji: '🟡', nameKey: 'crop.turmeric', subs: [{ id: 'salem_turmeric', nameKey: 'sub.salem_turmeric' }, { id: 'erode_turmeric', nameKey: 'sub.erode_turmeric' }, { id: 'alleppey', nameKey: 'sub.alleppey' }, { id: 'rajapuri', nameKey: 'sub.rajapuri' }, { id: 'lakadong', nameKey: 'sub.lakadong' }] },
    { id: 'maize', emoji: '🌽', nameKey: 'crop.maize', subs: [{ id: 'baby_corn', nameKey: 'sub.baby_corn' }, { id: 'sweet_corn', nameKey: 'sub.sweet_corn' }, { id: 'dent_corn', nameKey: 'sub.dent_corn' }, { id: 'flint_corn', nameKey: 'sub.flint_corn' }, { id: 'popcorn', nameKey: 'sub.popcorn' }] },
    { id: 'carrot', emoji: '🥕', nameKey: 'crop.carrot', subs: [{ id: 'orange_carrot', nameKey: 'sub.orange_carrot' }, { id: 'red_carrot', nameKey: 'sub.red_carrot' }] },
    { id: 'beetroot', emoji: '🟪', nameKey: 'crop.beetroot', subs: [{ id: 'red_beet', nameKey: 'sub.red_beet' }, { id: 'golden_beet', nameKey: 'sub.golden_beet' }] },
    { id: 'radish', emoji: '🤍', nameKey: 'crop.radish', subs: [{ id: 'white_radish', nameKey: 'sub.white_radish' }, { id: 'red_radish', nameKey: 'sub.red_radish' }] },
    { id: 'cabbage', emoji: '🥬', nameKey: 'crop.cabbage', subs: [{ id: 'green_cabbage', nameKey: 'sub.green_cabbage' }, { id: 'red_cabbage', nameKey: 'sub.red_cabbage' }] }
  ];

  function formatSubLabel(sub) {
    if (!sub) return '';
    const translated = Lang.get(sub.nameKey);
    const autoFallback = sub.id.charAt(0).toUpperCase() + sub.id.slice(1).replace(/_/g, ' ');
    if (translated && translated.toLowerCase() !== autoFallback.toLowerCase() && !translated.startsWith('sub.')) {
      return translated;
    }
    return sub.id.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }

  // ============================
  // MANDI DATA
  // ============================
  const MANDIS = [
    { id: 'coimbatore', nameKey: 'mandi.coimbatore', lat: 11.0168, lng: 76.9558 },
    { id: 'salem', nameKey: 'mandi.salem', lat: 11.6643, lng: 78.146 },
    { id: 'madurai', nameKey: 'mandi.madurai', lat: 9.9252, lng: 78.1198 },
    { id: 'chennai', nameKey: 'mandi.chennai', lat: 13.0827, lng: 80.2707 },
    { id: 'trichy', nameKey: 'mandi.trichy', lat: 10.7905, lng: 78.7047 },
    { id: 'dindigul', nameKey: 'mandi.dindigul', lat: 10.3673, lng: 77.9803 },
    { id: 'erode', nameKey: 'mandi.erode', lat: 11.3410, lng: 77.7172 },
    { id: 'tirunelveli', nameKey: 'mandi.tirunelveli', lat: 8.7139, lng: 77.7567 }
  ];

  const TN_MANDI_DATABASE = [
    { id: 'coimbatore', nameEn: 'Coimbatore Mandi', nameTa: 'கோயம்புத்தூர் மண்டி', nameHi: 'कोयम्बटूर मंडी', district: 'Coimbatore', lat: 11.0168, lng: 76.9558, isMandi: true },
    { id: 'salem', nameEn: 'Salem Mandi', nameTa: 'சேலம் மண்டி', nameHi: 'सलेम मंडी', district: 'Salem', lat: 11.6643, lng: 78.1460, isMandi: true },
    { id: 'madurai', nameEn: 'Madurai Mandi', nameTa: 'மதுரை மண்டி', nameHi: 'मदुरै मंडी', district: 'Madurai', lat: 9.9252, lng: 78.1198, isMandi: true },
    { id: 'chennai', nameEn: 'Chennai (Koyambedu) Mandi', nameTa: 'சென்னை (கோயம்பேடு) மண்டி', nameHi: 'चेन्नई मंडी', district: 'Chennai', lat: 13.0827, lng: 80.2707, isMandi: true },
    { id: 'trichy', nameEn: 'Trichy Mandi', nameTa: 'திருச்சி மண்டி', nameHi: 'त्रिची मंडी', district: 'Tiruchirappalli', lat: 10.7905, lng: 78.7047, isMandi: true },
    { id: 'dindigul', nameEn: 'Dindigul Mandi', nameTa: 'திண்டுக்கல் மண்டி', nameHi: 'டிண்டிவணம் மண்டி', district: 'Dindigul', lat: 10.3673, lng: 77.9803, isMandi: true },
    { id: 'erode', nameEn: 'Erode Mandi', nameTa: 'ஈரோடு மண்டி', nameHi: 'इरोड मंडी', district: 'Erode', lat: 11.3410, lng: 77.7172, isMandi: true },
    { id: 'tirunelveli', nameEn: 'Tirunelveli Mandi', nameTa: 'திருநெல்வேலி மண்டி', nameHi: 'तिरुनेलवेली मंडी', district: 'Tirunelveli', lat: 8.7139, lng: 77.7567, isMandi: true },
    { id: 'pollachi', nameEn: 'Pollachi', nameTa: 'பொள்ளாச்சி', nameHi: 'पॉलाची', district: 'Coimbatore', lat: 10.6589, lng: 77.0102 },
    { id: 'tiruppur', nameEn: 'Tiruppur', nameTa: 'திருப்பூர்', nameHi: 'तिरुपुर', district: 'Tiruppur', lat: 11.1085, lng: 77.3411 },
    { id: 'karur', nameEn: 'Karur', nameTa: 'கரூர்', nameHi: 'करूर', district: 'Karur', lat: 10.9601, lng: 78.0766 },
    { id: 'namakkal', nameEn: 'Namakkal', nameTa: 'நாமக்கல்', nameHi: 'नामक्कल', district: 'Namakkal', lat: 11.2189, lng: 78.1672 },
    { id: 'vellore', nameEn: 'Vellore', nameTa: 'வேலூர்', nameHi: 'वेलोर', district: 'Vellore', lat: 12.9165, lng: 79.1325 },
    { id: 'thanjavur', nameEn: 'Thanjavur', nameTa: 'தஞ்சாவூர்', nameHi: 'तंजावुर', district: 'Thanjavur', lat: 10.7870, lng: 79.1378 },
    { id: 'thoothukudi', nameEn: 'Thoothukudi', nameTa: 'தூத்துக்குடி', nameHi: 'थूथुकुडी', district: 'Thoothukudi', lat: 8.7973, lng: 78.1348 },
    { id: 'nagercoil', nameEn: 'Nagercoil', nameTa: 'நாகர்கோவில்', nameHi: 'नागरकोइल', district: 'Kanyakumari', lat: 8.1833, lng: 77.4119 },
    { id: 'kanchipuram', nameEn: 'Kanchipuram', nameTa: 'காஞ்சிபுரம்', nameHi: 'कांचीपुरम', district: 'Kanchipuram', lat: 12.8387, lng: 79.7016 },
    { id: 'villupuram', nameEn: 'Villupuram', nameTa: 'விழுப்புரம்', nameHi: 'विल्लुपुरम', district: 'Villupuram', lat: 11.9401, lng: 79.4861 },
    { id: 'dharmapuri', nameEn: 'Dharmapuri', nameTa: 'தர்மபுரி', nameHi: 'धर्मपुरी', district: 'Dharmapuri', lat: 12.1275, lng: 78.1584 },
    { id: 'krishnagiri', nameEn: 'Krishnagiri', nameTa: 'கிருஷ்ணகிரி', nameHi: 'कृष्णगिरि', district: 'Krishnagiri', lat: 12.5266, lng: 78.2148 },
    { id: 'pudukkottai', nameEn: 'Pudukkottai', nameTa: 'புதுக்கோட்டை', nameHi: 'पुदुक्कोट्टै', district: 'Pudukkottai', lat: 10.3796, lng: 78.8208 },
    { id: 'cuddalore', nameEn: 'Cuddalore', nameTa: 'கடலூர்', nameHi: 'कडलूर', district: 'Cuddalore', lat: 11.7480, lng: 79.7714 },
    { id: 'hosur', nameEn: 'Hosur', nameTa: 'ஓசூர்', nameHi: 'होसुर', district: 'Krishnagiri', lat: 12.7409, lng: 77.8253 },
    { id: 'nagapattinam', nameEn: 'Nagapattinam', nameTa: 'நாகப்பட்டினம்', nameHi: 'नागापट्टिनम', district: 'Nagapattinam', lat: 10.7656, lng: 79.8424 },
    { id: 'sivakasi', nameEn: 'Sivakasi', nameTa: 'சிவகாசி', nameHi: 'शिवकाशी', district: 'Virudhunagar', lat: 9.4533, lng: 77.7946 },
    { id: 'ooty', nameEn: 'Udhagamandalam (Ooty)', nameTa: 'ஊட்டி', nameHi: 'ऊटी', district: 'The Nilgiris', lat: 11.4102, lng: 76.6950 },
    { id: 'theni', nameEn: 'Theni', nameTa: 'தேனி', nameHi: 'थेनी', district: 'Theni', lat: 10.0104, lng: 77.4768 },
    { id: 'virudhunagar', nameEn: 'Virudhunagar', nameTa: 'விருதுநகர்', nameHi: 'विरुद्धनगर', district: 'Virudhunagar', lat: 9.5872, lng: 77.9514 },
    { id: 'ramanathapuram', nameEn: 'Ramanathapuram', nameTa: 'இராமநாதபுரம்', nameHi: 'रामनाथपुरम', district: 'Ramanathapuram', lat: 9.3639, lng: 78.8395 },
    { id: 'sivaganga', nameEn: 'Sivaganga', nameTa: 'சிவகங்கை', nameHi: 'शिवगंगा', district: 'Sivaganga', lat: 9.8433, lng: 78.4809 },
    { id: 'ariyalur', nameEn: 'Ariyalur', nameTa: 'அரியலூர்', nameHi: 'अरियालुर', district: 'Ariyalur', lat: 11.1401, lng: 79.0786 },
    { id: 'perambalur', nameEn: 'Perambalur', nameTa: 'பெரம்பலூர்', nameHi: 'पेराम्बलूर', district: 'Perambalur', lat: 11.2342, lng: 78.8821 },
    { id: 'mayiladuthurai', nameEn: 'Mayiladuthurai', nameTa: 'மயிலாடுதுறை', nameHi: 'मयिलादुथुरै', district: 'Mayiladuthurai', lat: 11.1018, lng: 79.6522 }
  ];

  // ============================
  // STATE & CACHE
  // ============================
  let selectedCrop = null; 
  let selectedSub = null;
  let selectedQty = null;
  let selectedMandi = null;
  let currentModalPrice = 0; 
  let isOfflineMode = false;
  let autoDetectedMandi = null;
  let lastUserCoords = null;
  
  let pricesCache = [];
  let priceHistory = [];
  let festivals = [];

  // ============================
  // LOAD LIVE/CACHED SUMMARY & FESTIVALS FROM BACKEND
  // ============================
  async function loadCSVData() {
    try {
      const [sumRes, festRes] = await Promise.all([
        fetch('/api/prices/summary'),
        fetch('/api/advisory/festivals')
      ]);

      if (sumRes.ok) {
        const sJson = await sumRes.json();
        if (sJson.success && Array.isArray(sJson.data)) pricesCache = sJson.data;
      }
      if (festRes.ok) {
        const fJson = await festRes.json();
        if (fJson.success && Array.isArray(fJson.data)) festivals = fJson.data;
      }
    } catch (e) {
      console.warn('API data preload notice:', e.message);
    }
  }

  function parseCSV(text) {
    const lines = text.trim().split('\n');
    if (lines.length < 2) return [];
    const headers = lines[0].trim().split(',');
    return lines.slice(1).map(line => {
      const values = line.split(',');
      let obj = {};
      headers.forEach((h, i) => obj[h.trim()] = values[i] ? values[i].trim() : '');
      return obj;
    });
  }

  // ============================
  // FILTERS INIT
  // ============================
  function renderFilters() {
    // 1. Crops & Subcategories
    const cropList = document.getElementById('cropList');
    if (cropList) {
      cropList.innerHTML = '';
      CROP_DATA.forEach(crop => {
        const cropContainer = document.createElement('div');
        cropContainer.className = 'crop-category';
        
        const item = document.createElement('div');
        item.className = 'crop-parent';
        item.innerHTML = `
          <div class="crop-parent-left">
            <span class="crop-parent-emoji">${crop.emoji}</span>
            <span class="crop-parent-name" data-lang="${crop.nameKey}">${Lang.get(crop.nameKey) || crop.id}</span>
          </div>
          <span class="crop-expand-arrow">▼</span>
        `;
        
        const subsDiv = document.createElement('div');
        subsDiv.className = 'crop-subs';
        
        crop.subs.forEach(sub => {
          const subItem = document.createElement('div');
          subItem.className = 'crop-sub-item';
          subItem.innerHTML = `<div class="crop-sub-dot"></div> <span data-lang="${sub.nameKey}">${formatSubLabel(sub)}</span>`;
          subItem.addEventListener('click', (e) => {
            e.stopPropagation();
            document.querySelectorAll('.crop-sub-item').forEach(el => el.classList.remove('selected'));
            subItem.classList.add('selected');
            selectedCrop = crop;
            selectedSub = sub;
            checkFiltersComplete();
          });
          subsDiv.appendChild(subItem);
        });

        item.addEventListener('click', () => {
          const isExpanded = item.classList.contains('expanded');
          document.querySelectorAll('.crop-parent').forEach(el => el.classList.remove('expanded'));
          document.querySelectorAll('.crop-subs').forEach(el => el.classList.remove('open'));
          
          if (!isExpanded) {
            item.classList.add('expanded');
            subsDiv.classList.add('open');
            selectedCrop = crop;
            selectedSub = null;
            document.querySelectorAll('.crop-sub-item').forEach(el => el.classList.remove('selected'));
            checkFiltersComplete();
          } else {
            selectedCrop = null;
            selectedSub = null;
            checkFiltersComplete();
          }
        });

        cropContainer.appendChild(item);
        cropContainer.appendChild(subsDiv);
        cropList.appendChild(cropContainer);
      });
    }

    // 2. Quantity
    const qtyBtns = document.querySelectorAll('.qty-btn');
    const customQty = document.getElementById('qtyCustom');
    qtyBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        qtyBtns.forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        if (customQty) customQty.value = '';
        selectedQty = parseInt(btn.dataset.qty);
        checkFiltersComplete();
      });
    });
    if (customQty) {
      customQty.addEventListener('input', () => {
        qtyBtns.forEach(b => b.classList.remove('selected'));
        selectedQty = parseInt(customQty.value) || null;
        checkFiltersComplete();
      });
    }

    // 3. Mandis
    const mandiGrid = document.getElementById('mandiGrid');
    if (mandiGrid) {
      mandiGrid.innerHTML = '';
      MANDIS.forEach(mandi => {
        const card = document.createElement('div');
        card.className = 'mandi-card';
        card.id = `mandi-card-${mandi.id}`;
        card.innerHTML = `
          <span class="mandi-pin">📍</span>
          <div style="text-align: left;">
            <span class="mandi-name" data-lang="${mandi.nameKey}" style="display:block; font-weight:700;">${Lang.get(mandi.nameKey) || mandi.id}</span>
            <span class="auto-detect-label hidden" id="auto-label-${mandi.id}" style="font-size:0.72rem; color:var(--saffron); font-weight:700; display:block; margin-top:2px;">📍 Auto-detected (current)</span>
          </div>
        `;
        card.addEventListener('click', () => {
          document.querySelectorAll('.mandi-card').forEach(el => el.classList.remove('selected'));
          card.classList.add('selected');
          selectedMandi = mandi;
          checkFiltersComplete();
          renderSummary();
        });
        mandiGrid.appendChild(card);
      });
    }

    // Nearest Mandi Button Logic & Strict Toggle
    document.getElementById('btnDetectMandi')?.addEventListener('click', detectNearestMandi);
    document.getElementById('strictDistrictToggle')?.addEventListener('change', () => {
      const resEl = document.getElementById('priceResult');
      if (selectedCrop && selectedQty && selectedMandi && resEl && resEl.style.display !== 'none') {
        fetchLivePrice();
      }
    });
  }

  function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  }

  function detectNearestMandi() {
    const btn = document.getElementById('btnDetectMandi');
    const ogHtml = btn.innerHTML;
    btn.innerHTML = `<span class="loader" style="width:16px;height:16px;"></span> <span data-lang="prices.detecting">${Lang.get('prices.detecting') || 'Detecting...'}</span>`;
    
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((position) => {
        const userLat = position.coords.latitude;
        const userLng = position.coords.longitude;
        lastUserCoords = { lat: userLat, lng: userLng };
        
        let nearest = null;
        let minDist = Infinity;
        
        MANDIS.forEach(mandi => {
          const dist = calculateDistance(mandi.lat, mandi.lng, userLat, userLng);
          if (dist < minDist) { minDist = dist; nearest = mandi; }
        });
        
        if (nearest) {
          selectedMandi = nearest;
          autoDetectedMandi = nearest;
          
          document.querySelectorAll('.mandi-card').forEach(el => el.classList.remove('selected'));
          document.querySelectorAll('.auto-detect-label').forEach(el => el.classList.add('hidden'));
          
          const card = document.getElementById(`mandi-card-${nearest.id}`);
          if (card) {
            card.classList.add('selected');
            const label = document.getElementById(`auto-label-${nearest.id}`);
            if (label) label.classList.remove('hidden');
          }
          
          checkFiltersComplete();
          btn.innerHTML = `<span class="col-icon">✅</span> Found: ${Lang.get(nearest.nameKey)}`;
        }
        setTimeout(() => btn.innerHTML = ogHtml, 3000);
      }, () => {
        btn.innerHTML = `<span class="col-icon">❌</span> Location Denied`;
        setTimeout(() => btn.innerHTML = ogHtml, 3000);
      });
    }
  }

  function showNearestMandisFor(townItem, townName) {
    const searchResults = document.getElementById('mandiSearchResults');
    if (!searchResults) return;

    const sortedMandis = MANDIS.map(mandi => {
      const dist = calculateDistance(townItem.lat, townItem.lng, mandi.lat, mandi.lng);
      return { ...mandi, distance: dist };
    }).sort((a, b) => a.distance - b.distance);

    searchResults.innerHTML = '';
    
    const header = document.createElement('div');
    header.className = 'search-result-header';
    header.style.cssText = 'padding: 8px 12px; background: rgba(0,0,0,0.05); font-size: 0.85rem; font-weight: bold; color: var(--saffron); border-bottom: 1px solid rgba(0,0,0,0.05);';
    header.textContent = Lang.getCurrent() === 'tamil' ? 
      `நெருங்கிய 3 மண்டிகள் (${townName}):` : 
      `Nearest 3 Mandis to ${townName}:`;
    searchResults.appendChild(header);

    sortedMandis.slice(0, 3).forEach(mandi => {
      const div = document.createElement('div');
      div.className = 'search-result-item';
      
      const displayName = Lang.get(mandi.nameKey) || mandi.id;
      div.innerHTML = `🏪 <strong>${displayName}</strong> — <small>${Math.round(mandi.distance)} km away</small>`;
      
      div.addEventListener('click', () => {
        selectedMandi = mandi;
        document.querySelectorAll('.mandi-card').forEach(el => el.classList.remove('selected'));
        const card = document.getElementById(`mandi-card-${mandi.id}`);
        if (card) card.classList.add('selected');
        
        const searchInput = document.getElementById('mandiSearchInput');
        if (searchInput) searchInput.value = `${townName} (${displayName})`;
        searchResults.classList.add('hidden');
        checkFiltersComplete();
      });
      searchResults.appendChild(div);
    });
  }

  function setupMandiSearch() {
    const searchInput = document.getElementById('mandiSearchInput');
    const searchResults = document.getElementById('mandiSearchResults');
    if (!searchInput || !searchResults) return;

    searchInput.addEventListener('input', () => {
      const val = searchInput.value.trim().toLowerCase();
      if (!val) {
        searchResults.classList.add('hidden');
        searchResults.innerHTML = '';
        if (autoDetectedMandi) {
          selectedMandi = autoDetectedMandi;
          document.querySelectorAll('.mandi-card').forEach(el => el.classList.remove('selected'));
          const card = document.getElementById(`mandi-card-${autoDetectedMandi.id}`);
          if (card) card.classList.add('selected');
        }
        checkFiltersComplete();
        return;
      }

      const matches = TN_MANDI_DATABASE.filter(item => {
        return (
          item.nameEn.toLowerCase().includes(val) ||
          item.nameTa.toLowerCase().includes(val) ||
          item.nameHi.toLowerCase().includes(val) ||
          item.district.toLowerCase().includes(val)
        );
      });

      searchResults.innerHTML = '';
      searchResults.classList.remove('hidden');

      if (matches.length > 0) {
        matches.forEach(item => {
          const div = document.createElement('div');
          div.className = 'search-result-item';
          
          const lang = Lang.getCurrent();
          const displayName = lang === 'tamil' ? item.nameTa : lang === 'hindi' ? item.nameHi : item.nameEn;
          const displayDistrict = item.district;

          let distanceStr = '';
          if (lastUserCoords) {
            const dist = calculateDistance(lastUserCoords.lat, lastUserCoords.lng, item.lat, item.lng);
            distanceStr = ` (${Math.round(dist)} km)`;
          }

          if (item.isMandi) {
            div.innerHTML = `🏪 <strong>${displayName}</strong> — <small>${displayDistrict}${distanceStr}</small>`;
            div.addEventListener('click', () => {
              const matchedMandi = MANDIS.find(m => m.id === item.id);
              if (matchedMandi) {
                selectedMandi = matchedMandi;
                document.querySelectorAll('.mandi-card').forEach(el => el.classList.remove('selected'));
                const card = document.getElementById(`mandi-card-${matchedMandi.id}`);
                if (card) card.classList.add('selected');
                searchInput.value = displayName;
                searchResults.classList.add('hidden');
                checkFiltersComplete();
              }
            });
          } else {
            div.innerHTML = `📍 <strong>${displayName}</strong> (${displayDistrict})`;
            div.addEventListener('click', () => {
              searchInput.value = displayName;
              showNearestMandisFor(item, displayName);
            });
          }
          searchResults.appendChild(div);
        });
      } else {
        const div = document.createElement('div');
        div.className = 'search-result-empty';
        div.style.padding = '8px 12px';
        div.style.color = 'var(--text-muted)';
        div.textContent = Lang.getCurrent() === 'tamil' ? 'முடிவுகள் இல்லை' : 'No results found';
        searchResults.appendChild(div);
      }
    });

    document.addEventListener('click', (e) => {
      if (!searchInput.contains(e.target) && !searchResults.contains(e.target)) {
        searchResults.classList.add('hidden');
      }
    });
  }

  function checkFiltersComplete() {
    const section = document.getElementById('checkPriceSection');
    if (selectedCrop && selectedQty && selectedMandi) {
      section.style.display = 'flex';
      document.getElementById('priceResult').style.display = 'none';
      document.getElementById('morningBanner').style.display = 'none';
    } else {
      section.style.display = 'none';
    }
  }

  // ============================
  // FETCH LIVE PRICE (VIA SECURE BACKEND PROXY)
  // ============================
  async function fetchLivePrice() {
    if (!selectedCrop || !selectedQty || !selectedMandi) return;

    localStorage.setItem('prices_checked_date', new Date().toDateString());
    updateRedDotNavigation();

    const btn = document.getElementById('btnCheckPrice');
    const originalText = btn.innerHTML;
    btn.innerHTML = `<span class="loader"></span> ${Lang.get('prices.fetching') || 'Fetching Live Data...'}`;
    btn.disabled = true;

    let priceData = null;
    isOfflineMode = false;

    const strictMode = Boolean(document.getElementById('strictDistrictToggle')?.checked);
    const requestedVariety = selectedSub ? selectedSub.id : '';

    try {
      const cropParam = selectedCrop.id;
      const mandiParam = selectedMandi.id;
      const districtParam = selectedMandi.district || selectedMandi.id;
      const url = `/api/prices?crop=${encodeURIComponent(cropParam)}&variety=${encodeURIComponent(requestedVariety)}&mandi=${encodeURIComponent(mandiParam)}&district=${encodeURIComponent(districtParam)}&strict=${strictMode}&qty=${selectedQty}`;

      const resp = await fetch(url, { signal: AbortSignal.timeout(7000) });
      const json = await resp.json().catch(() => null);
      if (resp.status === 404) {
        priceData = {
          unavailable: true,
          strictBlocked: strictMode,
          error: (json && json.message) || `No APMC arrival reported in ${selectedMandi.id} for ${selectedCrop.id}.`
        };
      } else if (!resp.ok || !json || !json.success || !json.data) {
        throw new Error((json && json.message) || `HTTP ${resp.status}`);
      } else {
        priceData = {
          min: Math.round(parseFloat(json.data.min_price)),
          max: Math.round(parseFloat(json.data.max_price)),
          modal: Math.round(parseFloat(json.data.modal_price)),
          mandi: json.data.mandi || selectedMandi.id,
          market: json.data.market || '',
          variety: json.data.variety || '',
          requestedVariety: json.data.requested_variety || requestedVariety,
          varietyMatched: json.data.variety_matched !== false,
          availableVarieties: json.data.available_varieties || '',
          matchedBy: json.data.matched_by || 'exact_mandi',
          isLive: Boolean(json.data.is_live),
          lastSynced: json.data.last_synced || '',
          source: json.data.source || 'APMC Dataset',
          date: json.data.date || new Date().toLocaleDateString('en-IN')
        };
      }
    } catch (e) {
      if (strictMode) {
        priceData = { unavailable: true, strictBlocked: true, error: e.message || 'No exact district APMC record available.' };
      } else {
        console.warn('Backend proxy fetch notice, checking preloaded summary cache:', e.message);
        isOfflineMode = true;

        const cached = pricesCache.find(r =>
          r.crop && r.mandi &&
          r.crop.toLowerCase() === selectedCrop.id.toLowerCase() &&
          (!requestedVariety || (r.variety && r.variety.toLowerCase().includes(requestedVariety.replace(/_/g, ' ').toLowerCase()))) &&
          r.mandi.toLowerCase() === selectedMandi.id.toLowerCase()
        ) || pricesCache.find(r =>
          r.crop && r.mandi &&
          r.crop.toLowerCase() === selectedCrop.id.toLowerCase() &&
          r.mandi.toLowerCase() === selectedMandi.id.toLowerCase()
        ) || pricesCache.find(r => r.crop && r.crop.toLowerCase() === selectedCrop.id.toLowerCase());

        if (cached && parseFloat(cached.modal_price || cached.modal) > 0) {
          priceData = {
            min:       Math.round(parseFloat(cached.min_price || cached.min)),
            max:       Math.round(parseFloat(cached.max_price || cached.max)),
            modal:     Math.round(parseFloat(cached.modal_price || cached.modal)),
            mandi:     cached.mandi || selectedMandi.id,
            market:    cached.district || '',
            variety:   cached.variety || '',
            requestedVariety,
            varietyMatched: !requestedVariety || Boolean(cached.variety && cached.variety.toLowerCase().includes(requestedVariety.replace(/_/g, ' ').toLowerCase())),
            availableVarieties: '',
            matchedBy: cached.mandi && cached.mandi.toLowerCase() === selectedMandi.id.toLowerCase() ? 'exact_mandi' : 'state_fallback',
            isLive:    false,
            lastSynced: '',
            source:    'APMC Cached Dataset (Offline Fallback)',
            date:      cached.date || 'Cached'
          };
        } else {
          priceData = { unavailable: true, error: e.message || 'No APMC data available for this selection.' };
        }
      }
    }

    if (priceData.unavailable) {
      currentModalPrice = 0;
      const requestedName = Lang.get(selectedMandi.nameKey) || selectedMandi.id;
      const strictTip = priceData.strictBlocked
        ? `<p style="color:#94a3b8; font-size:0.85rem; margin-top:10px;">Uncheck <strong>Strict District Only</strong> to view the nearest reporting APMC mandi.</p>`
        : '';
      document.getElementById('priceResultCard').innerHTML = `
        <div style="padding:24px; text-align:center; color:#f8fafc;">
          <h3 style="margin:0 0 8px;">⚠️ No Direct APMC Arrival in ${requestedName}</h3>
          <p style="color:#cbd5e1; margin:0;">${priceData.error}</p>
          ${strictTip}
        </div>
      `;
      document.getElementById('mlAdviceBox').innerHTML = 'Prediction unavailable because no APMC arrival record matches this strict filter.';
      document.getElementById('priceResult').style.display = 'grid';
      btn.innerHTML = originalText;
      btn.disabled = false;
      return;
    }

    currentModalPrice = priceData.modal;
    renderResultCard(priceData);
    await processMLPrediction(priceData);
    renderSummary();

    document.getElementById('priceResult').style.display = 'grid';
    btn.innerHTML = originalText;
    btn.disabled = false;
  }

  function renderResultCard(data) {
    const resultCard = document.getElementById('priceResultCard');
    const ratio = data.max > 0 ? data.modal / data.max : 0.5;
    let colorHex = ratio >= 0.75 ? 'var(--color-good)' : ratio >= 0.5 ? 'var(--color-avg)' : 'var(--color-low)';

    const cropName = selectedSub ? formatSubLabel(selectedSub) : Lang.get(selectedCrop.nameKey) || selectedCrop.id;
    const requestedName = Lang.get(selectedMandi.nameKey) || selectedMandi.id;
    let mandiBadge = `📍 ${data.market ? `${data.mandi} (${data.market})` : requestedName}`;
    let fallbackNotice = '';
    if ((data.matchedBy === 'nearby_district' || data.matchedBy === 'nearby_district_variety') && data.mandi) {
      mandiBadge = `📍 ${requestedName} → Nearby: ${data.mandi}`;
      fallbackNotice = `<div style="margin-top:8px; padding:8px 12px; border-radius:8px; background:rgba(245,158,11,0.16); border:1px solid rgba(245,158,11,0.4); color:#fde68a; font-size:0.82rem;">ℹ️ No direct arrival reported for ${requestedName}; showing nearby regional APMC: <strong>${data.market || data.mandi}</strong></div>`;
    } else if (data.matchedBy === 'state_fallback' && data.mandi) {
      mandiBadge = `📍 ${requestedName} → TN Fallback: ${data.mandi}`;
      fallbackNotice = `<div style="margin-top:8px; padding:8px 12px; border-radius:8px; background:rgba(245,158,11,0.16); border:1px solid rgba(245,158,11,0.4); color:#fde68a; font-size:0.82rem;">ℹ️ No direct arrival reported for ${requestedName}; showing Tamil Nadu reference APMC: <strong>${data.market || data.mandi}</strong></div>`;
    }
    let varietyNotice = '';
    if (selectedSub && data.varietyMatched === false) {
      const availStr = data.availableVarieties ? ` Reported varieties in dataset: <strong>${data.availableVarieties}</strong>.` : '';
      varietyNotice = `<div style="margin-top:8px; padding:8px 12px; border-radius:8px; background:rgba(59,130,246,0.16); border:1px solid rgba(59,130,246,0.4); color:#bfdbfe; font-size:0.82rem;">ℹ️ Specific variety "<strong>${cropName}</strong>" had no separate arrival at this mandi; showing reported variety "<strong>${data.variety || 'Standard'}</strong>".${availStr}</div>`;
    }
    const varietyBadge = data.variety ? ` • Variety: <strong style="color:#a7f3d0;">${data.variety}</strong>` : '';
    const freshnessTag = data.isLive ? '🟢 LIVE' : '🟡 CACHED';

    resultCard.innerHTML = `
      <div class="result-header">
        <div class="result-crop">
          <div class="result-emoji">${selectedCrop.emoji}</div>
          <div>
            <h3 style="margin:0; font-family: var(--font-display); font-size: 1.8rem; color: #fff;">${cropName}</h3>
            <p style="margin:4px 0 0; color: var(--text-secondary); font-size: 0.9rem;">${selectedQty} kg selected${varietyBadge}</p>
          </div>
        </div>
        <div class="result-mandi">${mandiBadge}</div>
      </div>
      ${fallbackNotice}
      ${varietyNotice}

      <div class="result-prices">
        <div class="price-box">
          <div class="pb-label" data-lang="prices.min_price">${Lang.get('prices.min_price')}</div>
          <div class="pb-val">₹${data.min}</div>
        </div>
        <div class="price-box modal" style="border-color: ${colorHex}">
          <div class="pb-label" data-lang="prices.modal_price">${Lang.get('prices.modal_price')}</div>
          <div class="pb-val" style="color: ${colorHex}">₹${data.modal}</div>
        </div>
        <div class="price-box">
          <div class="pb-label" data-lang="prices.max_price">${Lang.get('prices.max_price')}</div>
          <div class="pb-val">₹${data.max}</div>
        </div>
      </div>
      
      <div style="font-size:1.2rem; text-align:center; color:#fff;">
        ${Lang.get('prices.total_value') || 'Total Value Estimate'}: <b style="color:${colorHex}; font-size:1.5rem;">₹${(data.modal * selectedQty).toLocaleString('en-IN')}</b>
      </div>
      <div class="result-source">${freshnessTag} • ${data.source} • Date: ${data.date}</div>
        <button class="btn-primary-full" style="background:var(--color-primary); color:#fff; border:none; padding:12px 24px; border-radius:8px; font-weight:bold; cursor:pointer;" onclick="window.location.href='advisory.html'">
          <span>View Crop Advisory →</span>
        </button>
    `;

    document.getElementById('middlemanPrice').value = '';
    document.getElementById('detectorResults').style.display = 'none';
  }

  // ============================
  // ML PREDICTION & FESTIVALS
  // ============================
  async function processMLPrediction(currentPriceData) {
    let predictedPrice = currentPriceData.modal;
    let confidence = 0;
    let trend = 'stable';
    let serverAdvice = '';
    let dataPoints = 0;
    let scopeLabel = 'mandi_specific';
    let festivalNote = '';

    try {
      const predResp = await fetch('/api/prices/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          crop: selectedCrop.id,
          variety: selectedSub ? selectedSub.id : '',
          mandi: currentPriceData.mandi || selectedMandi.id
        }),
        signal: AbortSignal.timeout(5000)
      });
      if (predResp.ok) {
        const pJson = await predResp.json();
        if (pJson.success && pJson.data) {
          predictedPrice = Math.round(parseFloat(pJson.data.predicted));
          confidence = parseInt(pJson.data.confidence, 10) || 0;
          trend = pJson.data.trend || 'stable';
          serverAdvice = pJson.data.advice || '';
          dataPoints = parseInt(pJson.data.data_points, 10) || 0;
          scopeLabel = pJson.data.scope || 'mandi_specific';
          festivalNote = pJson.data.festival_note || '';
        }
      }
    } catch (e) {
      console.warn('Prediction API error:', e.message);
    }

    let isRising = trend === 'up' || predictedPrice > currentPriceData.modal;
    let isFalling = trend === 'down' || predictedPrice < currentPriceData.modal;

    document.getElementById('mlPredictedPrice').textContent = `₹${predictedPrice}/kg`;
    const trendEl = document.getElementById('mlTrend');
    trendEl.className = 'trend-indicator ' + (isRising ? 'up' : isFalling ? 'down' : 'stable');
    trendEl.textContent = isRising ? '↑' : isFalling ? '↓' : '→';

    const ring = document.getElementById('mlConfidenceRing');
    document.getElementById('mlConfidenceText').textContent = `${confidence}%`;
    ring.style.background = `conic-gradient(${confidence >= 60 ? 'var(--color-good)' : 'var(--color-low)'} ${confidence}%, rgba(255,255,255,0.1) 0%)`;

    const scopeText = scopeLabel === 'mandi_specific' ? 'district series' : 'Tamil Nadu aggregate';
    let adviceText = serverAdvice
      ? `${serverAdvice}<br><small>Regression model: ${dataPoints} APMC data points (${scopeText})</small>`
      : `Insufficient historical data (${dataPoints} points) for trend projection.`;

    const festAlert = document.getElementById('mlFestivalAlert');
    festAlert.style.display = 'none';

    if (festivalNote) {
      festAlert.style.display = 'block';
      festAlert.innerHTML = `⚠️ ${festivalNote}`;
    } else if (festivals.length > 0) {
      const selectedCropNameEn = selectedCrop.id.toLowerCase();
      const upcomingFest = festivals.find(f => {
        const region = (f.region || '').toLowerCase();
        const crops = (f.impact_crop || f.crops || '').toLowerCase();
        const daysAway = parseInt(f.days_away, 10);
        return (region.includes('tamil') || region.includes('all')) &&
               crops.includes(selectedCropNameEn) &&
               !isNaN(daysAway) && daysAway >= 0 && daysAway <= 30;
      });

      if (upcomingFest) {
        const festTitle = upcomingFest.festival || upcomingFest.name;
        const pct = upcomingFest.impact_percent || upcomingFest.price_rise || '';
        festAlert.style.display = 'block';
        festAlert.innerHTML = `⚠️ ${festTitle} in ${upcomingFest.days_away} days — expected demand impact ${pct}%.`;
      }
    }

    document.getElementById('mlAdviceBox').innerHTML = adviceText;
  }

  // ============================
  // EXPLOITATION MATH & ASCII
  // ============================
  function calculateExploitation() {
    const input = document.getElementById('middlemanPrice');
    const offeredPrice = parseInt(input.value);
    
    if (!offeredPrice || offeredPrice <= 0 || !currentModalPrice) return;

    const resContainer = document.getElementById('detectorResults');
    resContainer.style.display = 'block';

    const lossPerKg = currentModalPrice - offeredPrice;
    const totalLoss = lossPerKg * selectedQty;
    const monthlyLoss = totalLoss * 26; 
    const yearlyLoss = monthlyLoss * 12; 
    const minSafePrice = Math.round(currentModalPrice * 0.75);

    let html = '';

    if (offeredPrice < minSafePrice) {
      // Red Warning Shake
      resContainer.className = 'shake-alert';
      setTimeout(() => resContainer.classList.remove('shake-alert'), 600);
      
      html = `
        <div class="ascii-table-wrap red-box">
🔴 <b>எச்சரிக்கை! நீங்கள் ஏமாற்றப்படுகிறீர்கள்!</b>
   WARNING! You are being cheated!

   ┌──────────────────────────────────────────────┐
   │ மண்டி விலை (Mandi Price):    ₹${currentModalPrice.toString().padEnd(4)}/kg        │
   │ தரகர் விலை (Offered Price):  ₹${offeredPrice.toString().padEnd(4)}/kg        │
   │ கிலோவுக்கு நஷ்டம் (Loss/kg): ₹${lossPerKg.toString().padEnd(4)}           │
   ├──────────────────────────────────────────────┤
   │ ${selectedQty.toString().padEnd(3)}kg மொத்த நஷ்டம்:       ₹${totalLoss.toLocaleString('en-IN').padEnd(8)}        │
   │ மாத நஷ்டம் (Monthly):       ₹${monthlyLoss.toLocaleString('en-IN').padEnd(9)}       │
   │ ஆண்டு நஷ்டம் (Yearly):       ₹${yearlyLoss.toLocaleString('en-IN').padEnd(10)}      │
   ├──────────────────────────────────────────────┤
   │ <b>₹${minSafePrice}/kg-க்கு கீழே விற்காதீர்கள்!</b>            │
   │ <b>Do not sell below ₹${minSafePrice}/kg!</b>                   │
   └──────────────────────────────────────────────┘
        </div>
      `;
    } else {
      // Green Safe
      const diffLabel = lossPerKg > 0 ? "acceptable" : "profit";
      const expectedTotal = currentModalPrice * selectedQty;
      const actualTotal = offeredPrice * selectedQty;
      
      html = `
        <div class="ascii-table-wrap green-box">
🟢 <b>விலை நியாயமாக உள்ளது. விற்கலாம்.</b>
   Price is fair. You can proceed to sell.

   ┌──────────────────────────────────────────────┐
   │ மண்டி விலை (Mandi Price):    ₹${currentModalPrice.toString().padEnd(4)}/kg        │
   │ உங்கள் விலை (Offered Price): ₹${offeredPrice.toString().padEnd(4)}/kg        │
   │ வித்தியாசம் (Difference):   ₹${Math.abs(lossPerKg).toString().padEnd(2)}/kg (${diffLabel})  │
   ├──────────────────────────────────────────────┤
   │ ${selectedQty.toString().padEnd(3)}kg மொத்த வருமானம்:       ₹${actualTotal.toLocaleString('en-IN').padEnd(8)}        │
   │ மண்டி விலையில் கிடைப்பது:    ₹${expectedTotal.toLocaleString('en-IN').padEnd(9)}       │
   └──────────────────────────────────────────────┘
        </div>
      `;
    }

    resContainer.innerHTML = html;
  }

  // ============================
  // SUMMARY TABLE (LIVE DATA FROM BACKEND)
  // ============================
  async function renderSummary() {
    const tbody = document.getElementById('summaryBody');
    if (!tbody) return;
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:16px;"><span class="loader"></span> Loading live APMC rates...</td></tr>';

    let summaryItems = [];
    try {
      const res = await fetch('/api/prices/summary?mandi=' + encodeURIComponent(selectedMandi ? selectedMandi.id : 'Coimbatore'), {
        signal: AbortSignal.timeout(5000)
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          summaryItems = json.data;
        }
      }
    } catch (e) {
      console.warn('Summary API fetch failed, using cached list:', e.message);
    }

    tbody.innerHTML = '';

    CROP_DATA.forEach(crop => {
      const apiItem = summaryItems.find(r => r.crop && r.crop.toLowerCase() === crop.id.toLowerCase());
      const cached = !apiItem ? pricesCache.find(r => r.crop && r.crop.toLowerCase() === crop.id.toLowerCase()) : null;
      const srcItem = apiItem || cached;

      let minCell = '—', maxCell = '—', modCell = '—', trendStr = `<span style="color:var(--text-muted)">No Data</span>`;

      if (srcItem && parseFloat(srcItem.modal || srcItem.modal_price) > 0) {
        const minVal = Math.round(parseFloat(srcItem.min || srcItem.min_price || 0));
        const maxVal = Math.round(parseFloat(srcItem.max || srcItem.max_price || 0));
        const modVal = Math.round(parseFloat(srcItem.modal || srcItem.modal_price || 0));
        minCell = `₹${minVal}`;
        maxCell = `₹${maxVal}`;
        modCell = `₹${modVal}`;
        const trend = srcItem.trend || 'stable';
        trendStr = trend === 'up' ? `<span style="color:var(--color-good)">↑ Rising</span>` :
                   trend === 'down' ? `<span style="color:var(--color-low)">↓ Falling</span>` :
                   `<span style="color:var(--color-avg)">→ Stable</span>`;
      }

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>
          <div class="crop-cell-sm">
            <span>${crop.emoji}</span>
            <span data-lang="${crop.nameKey}">${Lang.get(crop.nameKey) || crop.id}</span>
          </div>
        </td>
        <td>${minCell}</td>
        <td>${maxCell}</td>
        <td class="modal-cell">${modCell}</td>
        <td>${trendStr}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  // ============================
  // BACKGROUND CHECKS
  // ============================
  function checkMorningBanner() {
    const hr = new Date().getHours();
    const isMorning = hr >= 6 && hr <= 8;
    
    if (isMorning) {
      showMorningBanner(false);
      
      // Auto Flow: Select Banana -> 50kg -> Coimbatore to trigger API on load
      selectedCrop = CROP_DATA[4]; // Banana
      selectedQty = 50;
      selectedMandi = MANDIS[0]; // Coimbatore
      // Update UI to reflect auto-selection
      setTimeout(() => {
        document.querySelectorAll('.crop-parent').forEach(el => el.classList.remove('expanded'));
        const bananaEl = document.querySelectorAll('.crop-parent')[4];
        if(bananaEl) bananaEl.classList.add('expanded');
        document.querySelectorAll('.qty-btn').forEach(b => {
          if(b.dataset.qty == "50") b.classList.add('selected');
        });
        const coimbatoreMandi = document.getElementById('mandi-card-coimbatore');
        if(coimbatoreMandi) coimbatoreMandi.classList.add('selected');
        
        checkFiltersComplete();
        fetchLivePrice(); 
      }, 800);
    }
  }

  function showMorningBanner(offline) {
    const banner = document.getElementById('morningBanner');
    if (!banner) return;
    
    // It's manually displayed here if logic asks for it
    banner.style.display = 'flex';
    if (offline) {
      banner.classList.add('offline');
      document.getElementById('bannerTitle').innerHTML = `<span data-lang="prices.csv_fallback">${Lang.get('prices.csv_fallback') || 'Offline Mode'}</span>`;
      document.getElementById('bannerDesc').textContent = 'Showing last saved prices from CSV fallback.';
    } else {
      banner.classList.remove('offline');
      document.getElementById('bannerTitle').innerHTML = `<span data-lang="prices.morning_title">${Lang.get('prices.morning_title') || 'காலை விலை புதுப்பிக்கப்பட்டது!'}</span>`;
      document.getElementById('bannerDesc').innerHTML = `<span data-lang="prices.morning_desc">${Lang.get('prices.morning_desc') || "Today's mandi prices are now live."}</span>`;
    }
  }

  function updateRedDotNavigation() {
    const lastChecked = localStorage.getItem('prices_checked_date');
    const hr = new Date().getHours();
    
    const banner = document.getElementById('morningBanner');
    
    // Check if red dot needed globally
    if (hr >= 9 && lastChecked !== new Date().toDateString()) {
      if (document.querySelector('.header-title-wrap')) {
        // Just add a generic badge to the title area to visualize the 'nav icon dot' requirement
        const titleWrap = document.querySelector('.header-title-wrap');
        const existingBadge = document.getElementById('navRedDot');
        if (!existingBadge) {
          const badge = document.createElement('div');
          badge.id = 'navRedDot';
          badge.style.width = '12px'; badge.style.height = '12px';
          badge.style.borderRadius = '50%'; badge.style.background = 'var(--color-low)';
          titleWrap.appendChild(badge);
        }
      }
    } else {
      const existingBadge = document.getElementById('navRedDot');
      if (existingBadge) existingBadge.remove();
    }
  }

  // ============================
  // INIT
  // ============================
  async function init() {
    const savedLang = Lang.getSaved();
    if(window.Lang && typeof Lang.load === 'function'){
      await Lang.load(savedLang);
    }
    
    await loadCSVData();
    
    renderFilters();
    renderSummary();
    checkMorningBanner();
    updateRedDotNavigation();
    setupMandiSearch();
    
    if(window.Lang && typeof Lang.applyTranslations === 'function'){
      Lang.applyTranslations();
    }

    document.getElementById('btnBack')?.addEventListener('click', () => { window.location.href = 'dashboard.html'; });
    document.getElementById('btnCheckPrice')?.addEventListener('click', fetchLivePrice);
    document.getElementById('btnCalculateLoss')?.addEventListener('click', calculateExploitation);
  }

  return { init };
})();

document.addEventListener('DOMContentLoaded', Prices.init);
