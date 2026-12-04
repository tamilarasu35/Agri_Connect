const Lang = (() => {
  const STORAGE_KEY = 'fps_language';
  const ALT_STORAGE_KEY = 'agriconnect_lang';
  const LANG_PATHS = ['../languages/', 'languages/', './languages/'];
  let currentLang = 'tamil'; // Default to Tamil or saved
  let strings = {};

  // Standardize language code ('ta' -> 'tamil', 'hi' -> 'hindi', 'en' -> 'english')
  function normalizeLang(lang) {
    if (!lang) return 'tamil';
    const l = lang.toLowerCase().trim();
    if (l === 'ta' || l === 'tamil') return 'tamil';
    if (l === 'hi' || l === 'hindi') return 'hindi';
    if (l === 'en' || l === 'english') return 'english';
    return 'tamil';
  }

  // Comprehensive built-in dictionaries ensuring zero-CORS resilience on file:/// and offline
  const EMBEDDED_STRINGS = {
    tamil: {
      'companion.app_title': 'அக்ரிகனெக்ட் காம்பானியன்',
      'companion.sub_title': 'பல்லடம் உழவர் கட்டளை மையம்',
      'nav.dashboard': 'முகப்பு',
      'nav.market_prices': 'சந்தை விலைகள்',
      'nav.my_crops': 'என் பயிர்கள்',
      'nav.advisory': 'ஆலோசனை',
      'nav.reports': 'அறிக்கைகள்',
      'nav.search': 'தேடல் / உலாவு',
      'nav.login': 'உள்நுழை',
      'nav.logout': 'வெளியேறு',
      'profile.certified_producer': 'சான்றளிக்கப்பட்ட உழவர்',
      'ticker.live_updates': 'நேரலை நிலவரம்',
      'companion.good_morning': 'காலை வணக்கம்',
      'companion.good_afternoon': 'மதிய வணக்கம்',
      'companion.good_evening': 'மாலை வணக்கம்',
      'companion.good_night': 'இரவு வணக்கம்',
      'companion.greeting_sub': 'உழவர் கட்டளை மையம்',
      'companion.weather_clear': '⛅ தெளிவான பனிப்பொழிவு',
      'companion.humidity': 'ஈரப்பதம்',
      'companion.wind': 'காற்று',
      'companion.soil': 'மண்',
      'companion.advisory_harvest': '💡 தக்காளி அறுவடை செய்ய உகந்த நேரம்',
      'middleman.badge': '⚠️ இடைத்தரகர் எச்சரிக்கை',
      'companion.middleman_alert_title': 'உங்கள் பயிருக்கு நியாயமான விலை கிடைக்கிறதா?',
      'middleman.desc': 'பாரம்பரிய இடைத்தரகர்கள் 8-12% கமிஷன் மற்றும் எடை கழிவுகளைப் பிடிக்கின்றனர். அதிகாரப்பூர்வ APMC மண்டி விலையோடு ஒப்பிடுங்கள்:',
      'companion.understand_benefits': 'APMC மண்டி நன்மைகளை உணருங்கள்',
      'middleman.route_trad': '❌ இடைத்தரகர் வழி',
      'middleman.route_trad_sub': 'அதிக கமிஷன் கழிவு & 30 நாள் தாமத பணப்பட்டுவாடா',
      'middleman.route_coop': '🤝 கூட்டுறவு வழி',
      'middleman.route_coop_sub': 'மிதமான சேகரிப்பு & 7 நாள் நிதி விடுவிப்பு',
      'middleman.route_apmc': '✅ APMC மண்டி விலைகள்',
      'middleman.route_apmc_sub': 'பூஜ்ஜிய கமிஷன் & நேரடி e-NAM வங்கி வரவு',
      'kpi.soil_health': 'மண் வளம்',
      'kpi.crop_yield': 'பயிர் மகசூல்',
      'kpi.water_efficiency': 'நீர் பயன்பாட்டுத் திறன்',
      'kpi.pest_risk': 'பூச்சித் தாக்குதல் அபாயம்',
      'kpi.low': 'குறைவு',
      'kpi.view_report': 'அறிக்கை பார்க்க →',
      'kpi.yield_forecast': 'மகசூல் முன்னறிவிப்பு →',
      'kpi.drip_timers': 'சொட்டு நீர் அமைப்பு →',
      'kpi.run_ai_scan': 'AI ஸ்கேன் தொடங்கு →',
      'qa.title': 'விரைவு செயல்பாடுகள்',
      'qa.mandi_rates': 'APMC சந்தை விலைகள்',
      'qa.mandi_prices_sub': 'நேரலை மண்டி விலைகள்',
      'qa.crop_adv': 'பயிர் ஆலோசனை',
      'qa.crop_adv_sub': 'ஆரோக்கிய வழிகாட்டி',
      'qa.weather_alert': 'வானிலை எச்சரிக்கை',
      'qa.weather_sub': '7 நாள் முன்னறிவிப்பு',
      'qa.analytics': 'விலை பகுப்பாய்வு',
      'qa.analytics_sub': 'சந்தை போக்குகள்',
      'crops.active_title': '🌱 களத்தில் உள்ள பயிர்கள்',
      'crops.active_sub': 'ஆரோக்கியம், வளர்ச்சி நிலை மற்றும் அறுவடை தயார்நிலையைக் கண்காணிக்கவும்',
      'crops.adv_link': 'பயிர் ஆலோசனை & நோய் வழிகாட்டி →',
      'crops.stock_label': 'கையிருப்பு அளவு:',
      'crops.stock_prefix': 'கையிருப்பு அளவு / Stock:',
      'crops.stage_veg': 'வளர்ச்சி நிலை',
      'crops.stage_flower': 'பூக்கும் நிலை',
      'crops.stage_mat': 'முதிர்வு நிலை',
      'crops.days_left': 'நாட்கள்',
      'map.exact_location': '📍 துல்லியமான விவசாய நில இருப்பிடம்',
      'map.verify_gps': 'GPS சரிபார் 🎯',
      'dossier.title': 'சான்றளிக்கப்பட்ட உழவர் ஆவணம்',
      'dossier.edit_name': '✏️ பெயர் மாற்று',
      'dossier.farm_location': 'பண்ணை இருப்பிடம்:',
      'dossier.organic_cert': 'இயற்கை சான்றிதழ்:',
      'dossier.land_area': 'நிலப்பரப்பு:',
      'dossier.verification': 'சரிபார்ப்பு நிலை:',
      'dossier.verified_producer': 'சரிபார்க்கப்பட்ட உழவர்',
      'dossier.apmc_producer': 'APMC சான்றளிக்கப்பட்ட உற்பத்தியாளர்',
      'dossier.rating_info': '98 வெற்றிகரமான விற்பனைகள் • ₹2.4L பரிவர்த்தனை • 4.9★ மதிப்பீடு',
      'community.title': 'உழவருக்கு உதவும் உழவர்',
      'community.sub': 'உழவர் தகவல் அரங்கம் • நேரலை கள விலை நிலவரம்',
      'community.submit_price': '+ விலை பகிர்',
      'wisdom.badge': 'இன்றைய ஆலோசனை',
      'companion.traditional_wisdom_title': 'மார்கழி பனி விளைச்சலுக்கு நன்று',
      'companion.traditional_wisdom_body': 'மார்கழி மாத காலை பனி தக்காளி மகரந்தச்சேர்க்கை மற்றும் பூக்கள் உதிராமல் இருக்க உதவுகிறது. வேர் வெப்பநிலையை பாதுகாக்க சொட்டு நீர் பாசனத்தை காலை 6:00 முதல் 8:00 மணிக்குள் இயக்கவும்.',
      'wisdom.field_rec_title': 'கள பரிந்துரை:',
      'companion.field_recommendation': 'பிற்பகல் காய்ந்த காற்றில் காம்பு பலப்பட பளாட் ஏ தக்காளியில் காலை 9 மணிக்கு முன் 3% பஞ்சகவ்யா தெளிக்கவும்.',
      'companion.escrow_guarantee_title': 'அரசு APMC தீர்வு மற்றும் e-NAM கட்டண பாதுகாப்பு',
      'escrow.desc': 'அனைத்து பரிவர்த்தனைகளும் e-NAM சரிபார்க்கப்பட்ட விலையுடன் பாதுகாக்கப்படுகின்றன. APMC எடைமேடை சரிபார்ப்புக்குப் பின் உடனடியாக தொகை வழங்கப்படும்.',
      'escrow.verify_bank': 'வங்கி கணக்கை சரிபார்க்கவும்',
      'festival.badge': '🎉 பண்டிகை சிறப்பு தேவை உயர்வு',
      'companion.pongal_heading': '🌾 பொங்கல் சிறப்பு சந்தை | APMC மண்டி தேவை உயர்வு',
      'companion.pongal_sub': 'பண்டிகை பயிர்களுக்கு மண்டி தேவை அதிகரிப்பு: கரும்பு (+40%), மஞ்சள் (+35%), தேங்காய் (+25%). நேரடி மண்டி வழிகாட்டுதல் தயார்.',
      'festival.view_rates': 'மண்டி விலைகளைப் பார்க்க →',
      'rates.spot_title': 'APMC சான்றளிக்கப்பட்ட நேரலை விலைகள்',
      'rates.spot_sub': 'e-NAM தளத்திலிருந்து 15 நிமிடங்களுக்கு முன் புதுப்பிக்கப்பட்டது',
      'rates.refresh': 'புதுப்பி',
      'rates.th_commodity': 'பயிர் / சந்தை',
      'rates.th_high': 'அதிகபட்சம்',
      'rates.th_low': 'குறைந்தபட்சம்',
      'rates.th_avg': 'சராசரி',
      'rates.th_change': 'மாற்றம்',
      'rates.th_trend': 'போக்கு',
      'forecast.title': '🤖 AI விலை முன்னறிவிப்பு & சிக்னல்',
      'forecast.predicted_peak': 'கணிக்கப்பட்ட உச்ச விலை',
      'forecast.smart_rec': '💡 சிறந்த விற்பனை பரிந்துரை:',
      'forecast.smart_rec_text': 'பயிரை 48 மணி நேரம் இருப்பு வைக்கவும். வரத்து 18% குறைந்துள்ளது. வார இறுதி மொத்த கொள்முதல் விலையை ₹33-35/கிலோ வரை உயர்த்தும்.',
      'trad.title': '❌ பாரம்பரிய இடைத்தரகர் வழி',
      'trad.cut': '8% - 12% இடைத்தரகர் கமிஷன்',
      'trad.weigh': 'பழைய எடைமேடைக் குறைவு',
      'trad.delay': '15 முதல் 45 நாள் பணக் காத்திருப்பு',
      'apmc.title': '✅ APMC மண்டி விலைகள்',
      'apmc.pricing': 'வெளிப்படையான APMC விலை',
      'apmc.weight': 'டிஜிட்டல் எடை சரிபார்ப்பு',
      'apmc.settlement': 'நேரடி e-NAM வங்கி வரவு',
      'arrivals.title': 'நேரலை APMC மண்டி பயிர் வரத்துகள்',
      'cat.all': 'அனைத்து பயிர்கள்',
      'cat.vegetables': 'காய்கறிகள்',
      'cat.spices': 'மசாலா & மூலிகைகள்',
      'cat.grains': 'தானியங்கள் & பருப்பு',
      'cat.fruits': 'பழங்கள் & மரப் பயிர்கள்',
      'cat.floriculture': 'மலர்கள்',
      'cat.grade': 'தரம்:',
      'grading.title': 'தரக்கட்டுப்பாடு & சான்றிதழ்',
      'grading.sub': 'விளைபொருட்கள் எவ்வாறு தரம் பிரிக்கப்படுகின்றன',
      'grading.download': 'PDF பதிவிறக்கம் →',
      'companion.otp_title': 'பாதுகாப்பான OTP பரிசோதனை',
      'otp.card_title': 'இ-கிசான் எஸ்க்ரோ டெலிவரி சரிபார்ப்பு',
      'otp.enter_code': '4 இலக்க எடைமேடை OTP-ஐ உள்ளிடவும் (மாதிரி குறியீடு: 8257):',
      'companion.otp_verify_btn': 'OTP சரிபார்த்து வங்கிக்கு பணம் அனுப்பு',
      'footer.rights': '© 2026 அக்ரிகனெக்ட். உழவர் நலன் காக்கும் தளம். அனைத்து உரிமைகளும் பாதுகாக்கப்பட்டவை.',
      'dashboard.top_price_label': 'இன்றைய சிறந்த விலை',
      'dashboard.nearest_mandi_label': 'அருகிலுள்ள மண்டி',
      'dashboard.smart_alert_label': 'விவசாய எச்சரிக்கை',
      'dashboard.away': 'தொலைவில்',
      'dashboard.get_directions': 'வழி பார்க்க',
      'dashboard.field_name': 'பெயர்',
      'dashboard.field_phone': 'தொலைபேசி எண்',
      'dashboard.field_language': 'மொழி',
      'dashboard.field_registered': 'பதிவு செய்த நாள்',
      'dashboard.field_village': 'கிராமம்',
      'dashboard.field_district': 'மாவட்டம்',
      'dashboard.field_state': 'மாநிலம்',
      'dashboard.field_gps': 'GPS அமைவிடம்',
      'dashboard.update_location': 'இருப்பிடம் புதுப்பி',
      'dashboard.detecting': 'கண்டறிகிறது...',
      'dashboard.section_crops': 'என் பயிர்கள்',
      'dashboard.no_crops': 'பயிர்கள் எதுவும் தேர்ந்தெடுக்கப்படவில்லை',
      'dashboard.status_completed': 'நிறைவடைந்தது ✅',
      'dashboard.status_pending': 'நிலுவையில் ⏳',
      'dashboard.status_cancelled': 'ரத்து செய்யப்பட்டது ❌',
      'dashboard.view_details': 'விவரங்கள்',
      'crop.tomato': 'தக்காளி (நாட்டு) 🍅',
      'crop.onion': 'சின்ன வெங்காயம் 🧅',
      'crop.rice': 'சம்பா நெல் 🌾',
      'crop.wheat': 'கோதுமை 🌿',
      'crop.sugarcane': 'கரும்பு 🎋',
      'crop.cotton': 'பருத்தி ☁️',
      'crop.banana': 'வாழைப்பழம் 🍌',
      'crop.mango': 'மாம்பழம் 🥭',
      'crop.potato': 'உருளைக்கிழங்கு 🥔',
      'crop.chilli': 'மிளகாய் 🌶️',
      'crop.groundnut': 'வேர்க்கடலை 🥜',
      'crop.coconut': 'தேங்காய் 🥥',
      'crop.turmeric': 'மஞ்சள் 🟡',
      'crop.maize': 'மக்காச்சோளம் 🌽',
      'crop.carrot': 'கேரட் 🥕',
      'crop.beetroot': 'பீட்ரூட் 🫐',
      'crop.radish': 'முள்ளங்கி 🥢',
      'crop.cabbage': 'முட்டைக்கோஸ் 🥬',
      'rep.page_title': 'அறிக்கைகள் & தரவு ஏற்றுமதி',
      'rep.page_desc': 'சந்தை விலைகள், பரிவர்த்தனை வரலாறு & சேமிப்பு அறிக்கைகளைப் பதிவிறக்கவும்',
      'rep.daily_price': 'தினசரி விலை அறிக்கை',
      'rep.daily_price_sub': 'APMC மண்டி விலை பட்டியல்',
      'rep.my_tx': 'என் பரிவர்த்தனைகள்',
      'rep.my_tx_sub': 'விற்பனை & ஆர்டர் வரலாறு',
      'rep.savings': 'சேமிப்பு அறிக்கை',
      'rep.savings_sub': 'நேரடி விற்பனை vs இடைத்தரகர்',
      'rep.export_all': 'அனைத்து தரவும்',
      'rep.export_all_sub': 'CSV தரவுத்தள ஏற்றுமதி',
      'rep.btn_print': '🖨️ அச்சிடு',
      'rep.btn_dl_txt': '💾 .txt பதிவிறக்கு',
      'rep.btn_dl_csv': '📊 .csv பதிவிறக்கு',
      'rep.export_title': 'தரவுத்தள ஏற்றுமதி (CSV)',
      'rep.export_note': 'இந்த தரவை கிராம பஞ்சாயத்து, FPO அல்லது வங்கி பதிவுகளுக்கு வழங்கலாம்.'
    },
    english: {
      'companion.app_title': 'AgriConnect Companion',
      'companion.sub_title': 'Palladam Farmer Command Center',
      'nav.dashboard': 'Dashboard',
      'nav.market_prices': 'Market Prices',
      'nav.my_crops': 'My Crops',
      'nav.advisory': 'Advisory',
      'nav.reports': 'Reports',
      'nav.search': 'Search/Browse',
      'nav.login': 'Login',
      'nav.logout': 'Logout',
      'profile.certified_producer': 'Certified Producer',
      'ticker.live_updates': 'Live Updates',
      'companion.good_morning': 'Good Morning',
      'companion.good_afternoon': 'Good Afternoon',
      'companion.good_evening': 'Good Evening',
      'companion.good_night': 'Good Night',
      'companion.greeting_sub': 'Farmer Command Center',
      'companion.weather_clear': '⛅ Clear & Dewy',
      'companion.humidity': 'Humidity',
      'companion.wind': 'Wind',
      'companion.soil': 'Soil',
      'companion.advisory_harvest': '💡 Optimal time to harvest tomatoes',
      'middleman.badge': '⚠️ MIDDLEMAN ALERT',
      'companion.middleman_alert_title': 'Are You Getting the Right Price for Your Produce?',
      'middleman.desc': 'Traditional intermediaries deduct 8-12% commission plus uncalibrated weight margins. Compare your net realization with official AgriConnect APMC Mandi pricing below:',
      'companion.understand_benefits': 'Understand APMC Mandi Benefits',
      'middleman.route_trad': '❌ Middleman Route',
      'middleman.route_trad_sub': 'High commission cuts & delayed 30-day payout',
      'middleman.route_coop': '🤝 Cooperative Option',
      'middleman.route_coop_sub': 'Moderate pooling & 7-day credit release',
      'middleman.route_apmc': '✅ APMC Mandi Rates',
      'middleman.route_apmc_sub': 'Zero commission & direct e-NAM settlement',
      'kpi.soil_health': 'Soil Health',
      'kpi.crop_yield': 'Crop Yield',
      'kpi.water_efficiency': 'Water Efficiency',
      'kpi.pest_risk': 'Pest Risk',
      'kpi.low': 'Low',
      'kpi.view_report': 'View Report →',
      'kpi.yield_forecast': 'Yield Forecast →',
      'kpi.drip_timers': 'Drip Timers →',
      'kpi.run_ai_scan': 'Run AI Scan →',
      'qa.title': 'Quick Actions',
      'qa.mandi_rates': 'APMC Market Rates',
      'qa.mandi_prices_sub': 'Live Mandi prices',
      'qa.crop_adv': 'Crop Advisory',
      'qa.crop_adv_sub': 'Health & agronomy guide',
      'qa.weather_alert': 'Weather Alert',
      'qa.weather_sub': '7-day forecast',
      'qa.analytics': 'Price Analytics',
      'qa.analytics_sub': 'Market trends & reports',
      'crops.active_title': '🌱 Active Crops in Field',
      'crops.active_sub': 'Track health, growth stage & harvest readiness',
      'crops.adv_link': 'Crop Advisory & Disease Guide →',
      'crops.stock_label': 'Stock Quantity:',
      'crops.stock_prefix': 'Stock Quantity / Stock:',
      'crops.stage_veg': 'Vegetative Stage',
      'crops.stage_flower': 'Flowering Stage',
      'crops.stage_mat': 'Maturation Stage',
      'crops.days_left': 'Days',
      'map.exact_location': '📍 Exact Farm Land Location',
      'map.verify_gps': 'Verify GPS 🎯',
      'dossier.title': 'CERTIFIED PRODUCER DOSSIER',
      'dossier.edit_name': '✏️ Edit Name',
      'dossier.farm_location': 'Farm Location:',
      'dossier.organic_cert': 'Organic Cert:',
      'dossier.land_area': 'Land Area:',
      'dossier.verification': 'Verification:',
      'dossier.verified_producer': 'Verified Producer',
      'dossier.apmc_producer': 'APMC Certified Producer',
      'dossier.rating_info': '98 successful deals • ₹2.4L volume • 4.9★ rating',
      'community.title': 'Farmers Helping Farmers',
      'community.sub': 'Farmer Information Forum • Real-time field rates',
      'community.submit_price': '+ Submit Price',
      'wisdom.badge': 'TODAY\'S ADVISORY',
      'companion.traditional_wisdom_title': 'Margazhi Morning Dew Boosts Crop Quality',
      'companion.traditional_wisdom_body': 'Morning dew during Margazhi month aids tomato pollination and flower retention. Ensure drip irrigation runs strictly between 6:00 AM and 8:00 AM to preserve root temperature.',
      'wisdom.field_rec_title': 'FIELD RECOMMENDATION:',
      'companion.field_recommendation': 'Apply organic Panchagavya spray (3%) before 9 AM on Plot A tomatoes to boost calyx firmness against afternoon drying winds.',
      'companion.escrow_guarantee_title': 'Official APMC Settlement & e-NAM Payment Protection',
      'escrow.desc': 'All transactions are secured with e-NAM verified price discovery. Payment is settled promptly upon APMC weighbridge verification.',
      'escrow.verify_bank': 'Verify Bank Account',
      'festival.badge': '🎉 FESTIVE DEMAND SURGE',
      'companion.pongal_heading': '🌾 Pongal Festival Market | APMC Festive Mandi Demand Surge',
      'companion.pongal_sub': 'APMC mandi demand surge active for festive crops: Sugarcane (+40% demand), Turmeric rhizomes (+35%), Fresh Coconuts (+25%). Instant APMC mandi routing available.',
      'festival.view_rates': 'View Mandi Rates →',
      'rates.spot_title': 'APMC Certified Spot Rates',
      'rates.spot_sub': 'Updated 15 mins ago from e-NAM',
      'rates.refresh': 'Refresh',
      'rates.th_commodity': 'Commodity / Market',
      'rates.th_high': 'High',
      'rates.th_low': 'Low',
      'rates.th_avg': 'Average',
      'rates.th_change': 'Change',
      'rates.th_trend': 'Trend',
      'forecast.title': '🤖 AI Price Forecast & Signal',
      'forecast.predicted_peak': 'Predicted Peak Rate',
      'forecast.smart_rec': '💡 Smart Selling Recommendation:',
      'forecast.smart_rec_text': 'Hold spot lot for 48 hours. Regional inflow is down 18%. Festive wholesale orders will drive rates to peak ₹33-35/kg by Friday afternoon.',
      'trad.title': '❌ Traditional Route',
      'trad.cut': '8% - 12% Middleman cut',
      'trad.weigh': 'Analog weighbridge loss',
      'trad.delay': '15 to 45 day payment wait',
      'apmc.title': '✅ APMC Mandi Rates',
      'apmc.pricing': 'Transparent APMC Pricing',
      'apmc.weight': 'Digital weight verification',
      'apmc.settlement': 'Direct e-NAM bank settlement',
      'arrivals.title': 'Live APMC Mandi Crop Arrivals',
      'cat.all': 'All Crops',
      'cat.vegetables': 'Vegetables',
      'cat.spices': 'Spices & Herbs',
      'cat.grains': 'Grains & Pulses',
      'cat.fruits': 'Fruits & Tree Crops',
      'cat.floriculture': 'Floriculture',
      'cat.grade': 'Grade:',
      'grading.title': 'Quality Standards & Certification',
      'grading.sub': 'How Produce is Graded & Certified',
      'grading.download': 'Download PDF →',
      'companion.otp_title': 'Test Secure OTP Flow',
      'otp.card_title': 'e-Kisan Escrow Delivery Verification',
      'otp.enter_code': 'Enter 4-Digit Weighbridge OTP (Demo Code: 8257):',
      'companion.otp_verify_btn': 'Verify & Release Payout to Bank',
      'footer.rights': '© 2026 AgriConnect. Empowering Indian Farmers. All rights reserved.',
      'dashboard.top_price_label': 'Today\'s Top Price',
      'dashboard.nearest_mandi_label': 'Nearest Mandi',
      'dashboard.smart_alert_label': 'Smart Alert',
      'dashboard.away': 'away',
      'dashboard.get_directions': 'Get Directions',
      'dashboard.field_name': 'Name',
      'dashboard.field_phone': 'Phone Number',
      'dashboard.field_language': 'Language',
      'dashboard.field_registered': 'Registration Date',
      'dashboard.field_village': 'Village',
      'dashboard.field_district': 'District',
      'dashboard.field_state': 'State',
      'dashboard.field_gps': 'GPS Location',
      'dashboard.update_location': 'Update Location',
      'dashboard.detecting': 'Detecting...',
      'dashboard.section_crops': 'My Crops',
      'dashboard.no_crops': 'No active crops selected',
      'dashboard.status_completed': 'Completed ✅',
      'dashboard.status_pending': 'Pending ⏳',
      'dashboard.status_cancelled': 'Cancelled ❌',
      'dashboard.view_details': 'Details',
      'crop.tomato': 'Tomato (நாட்டு) 🍅',
      'crop.onion': 'Shallots (வெங்காயம்) 🧅',
      'crop.rice': 'Samba Rice (சம்பா) 🌾',
      'crop.wheat': 'Wheat 🌿',
      'crop.sugarcane': 'Sugarcane 🎋',
      'crop.cotton': 'Cotton ☁️',
      'crop.banana': 'Banana 🍌',
      'crop.mango': 'Mango 🥭',
      'crop.potato': 'Potato 🥔',
      'crop.chilli': 'Chilli 🌶️',
      'crop.groundnut': 'Groundnut 🥜',
      'crop.coconut': 'Coconut 🥥',
      'crop.turmeric': 'Turmeric 🟡',
      'crop.maize': 'Maize 🌽',
      'crop.carrot': 'Carrot 🥕',
      'crop.beetroot': 'Beetroot 🫐',
      'crop.radish': 'Radish 🥢',
      'crop.cabbage': 'Cabbage 🥬',
      'rep.page_title': 'Reports & Data Export',
      'rep.page_desc': 'Download, inspect, and print your APMC price, transaction, and savings records',
      'rep.daily_price': 'Daily Price Report',
      'rep.daily_price_sub': 'APMC mandi rate sheet',
      'rep.my_tx': 'My Transactions',
      'rep.my_tx_sub': 'Sales & order ledger',
      'rep.savings': 'Savings Report',
      'rep.savings_sub': 'Direct APMC vs middleman',
      'rep.export_all': 'Export All Data',
      'rep.export_all_sub': 'Full CSV database export',
      'rep.btn_print': '🖨️ Print',
      'rep.btn_dl_txt': '💾 Download .txt',
      'rep.btn_dl_csv': '📊 Download .csv',
      'rep.export_title': 'Download Database (CSV)',
      'rep.export_note': 'This data can be provided to your Gram Panchayat, FPO, or NGO for official record keeping.'
    },
    hindi: {
      'companion.app_title': 'एग्रीकनेक्ट कंपेनियन',
      'companion.sub_title': 'पल्लडम किसान कमान केंद्र',
      'nav.dashboard': 'डैशबोर्ड',
      'nav.market_prices': 'मंडी भाव',
      'nav.my_crops': 'मेरी फसलें',
      'nav.advisory': 'कृषि सलाह',
      'nav.reports': 'रिपोर्ट्स',
      'nav.search': 'खोजें / ब्राउज़ करें',
      'nav.login': 'लॉग इन',
      'nav.logout': 'लॉग आउट',
      'profile.certified_producer': 'प्रमाणित उत्पादक',
      'ticker.live_updates': 'लाइव अपडेट',
      'companion.good_morning': 'सुप्रभात',
      'companion.good_afternoon': 'शुभ दोपहर',
      'companion.good_evening': 'शुभ संध्या',
      'companion.good_night': 'शुभ रात्रि',
      'companion.greeting_sub': 'किसान कमान केंद्र',
      'companion.weather_clear': '⛅ साफ व ओस युक्त',
      'companion.humidity': 'आर्द्रता',
      'companion.wind': 'हवा',
      'companion.soil': 'मिट्टी',
      'companion.advisory_harvest': '💡 टमाटर की कटाई का उत्तम समय',
      'middleman.badge': '⚠️ बिचौलिया चेतावनी',
      'companion.middleman_alert_title': 'क्या आपको अपनी उपज का सही मूल्य मिल रहा है?',
      'middleman.desc': 'पारंपरिक बिचौलिए 8-12% कमीशन और वजन में कटौती करते हैं। नीचे आधिकारिक एपीएमसी मंडी दरों के साथ अपनी शुद्ध कमाई की तुलना करें:',
      'companion.understand_benefits': 'एपीएमसी मंडी के लाभ समझें',
      'middleman.route_trad': '❌ बिचौलिया मार्ग',
      'middleman.route_trad_sub': 'भारी कमीशन कटौती और 30 दिन की देरी से भुगतान',
      'middleman.route_coop': '🤝 सहकारी विकल्प',
      'middleman.route_coop_sub': 'मध्यम पूलिंग और 7 दिन में भुगतान',
      'middleman.route_apmc': '✅ एपीएमसी मंडी भाव',
      'middleman.route_apmc_sub': 'शून्य कमीशन और सीधा ई-नाम बैंक भुगतान',
      'kpi.soil_health': 'मृदा स्वास्थ्य',
      'kpi.crop_yield': 'फसल उपज',
      'kpi.water_efficiency': 'जल दक्षता',
      'kpi.pest_risk': 'कीट जोखिम',
      'kpi.low': 'कम',
      'kpi.view_report': 'रिपोर्ट देखें →',
      'kpi.yield_forecast': 'उपज पूर्वानुमान →',
      'kpi.drip_timers': 'ड्रिप टाइमर →',
      'kpi.run_ai_scan': 'एआई स्कैन करें →',
      'qa.title': 'त्वरित कार्य',
      'qa.mandi_rates': 'एपीएमसी मंडी भाव',
      'qa.mandi_prices_sub': 'लाइव मंडी कीमतें',
      'qa.crop_adv': 'फसल सलाह',
      'qa.crop_adv_sub': 'स्वास्थ्य व कृषि मार्गदर्शिका',
      'qa.weather_alert': 'मौसम चेतावनी',
      'qa.weather_sub': '7-दिवसीय पूर्वानुमान',
      'qa.analytics': 'भाव विश्लेषण',
      'qa.analytics_sub': 'बाजार रुझान व रिपोर्ट्स',
      'crops.active_title': '🌱 खेत में सक्रिय फसलें',
      'crops.active_sub': 'स्वास्थ्य, विकास अवस्था और कटाई तत्परता ट्रैक करें',
      'crops.adv_link': 'फसल सलाह व रोग गाइड →',
      'crops.stock_label': 'स्टॉक मात्रा:',
      'crops.stock_prefix': 'स्टॉक मात्रा / Stock:',
      'crops.stage_veg': 'वानस्पतिक अवस्था',
      'crops.stage_flower': 'पुष्पन अवस्था',
      'crops.stage_mat': 'परिपक्वता अवस्था',
      'crops.days_left': 'दिन',
      'map.exact_location': '📍 सटीक कृषि भूमि स्थान',
      'map.verify_gps': 'जीपीएस सत्यापित करें 🎯',
      'dossier.title': 'प्रमाणित उत्पादक विवरण',
      'dossier.edit_name': '✏️ नाम बदलें',
      'dossier.farm_location': 'खेत का स्थान:',
      'dossier.organic_cert': 'जैविक प्रमाणीकरण:',
      'dossier.land_area': 'भूमि क्षेत्र:',
      'dossier.verification': 'सत्यापन स्थिति:',
      'dossier.verified_producer': 'सत्यापित उत्पादक',
      'dossier.apmc_producer': 'एपीएमसी प्रमाणित उत्पादक',
      'dossier.rating_info': '98 सफल सौदे • ₹2.4 लाख लेनदेन • 4.9★ रेटिंग',
      'community.title': 'किसानों की मदद करते किसान',
      'community.sub': 'किसान सूचना मंच • वास्तविक समय के खेत भाव',
      'community.submit_price': '+ भाव साझा करें',
      'wisdom.badge': 'आज की सलाह',
      'companion.traditional_wisdom_title': 'मार्गशीर्ष की सुबह की ओस फसल की गुणवत्ता बढ़ाती है',
      'companion.traditional_wisdom_body': 'मार्गशीर्ष माह की सुबह की ओस टमाटर के परागण व फूलों को झड़ने से रोकने में सहायक है। जड़ों का तापमान बनाए रखने हेतु ड्रिप सिंचाई सुबह 6:00 से 8:00 बजे के बीच ही करें।',
      'wisdom.field_rec_title': 'खेत की सिफारिश:',
      'companion.field_recommendation': 'दोपहर की शुष्क हवाओं से बचाने के लिए प्लॉट ए के टमाटरों पर सुबह 9 बजे से पहले 3% पंचगव्य का छिड़काव करें।',
      'companion.escrow_guarantee_title': 'आधिकारिक एपीएमसी निपटान व ई-नाम भुगतान सुरक्षा',
      'escrow.desc': 'सभी लेन-देन ई-नाम सत्यापित मूल्य खोज द्वारा सुरक्षित हैं। एपीएमसी धर्मकांटा सत्यापन के तुरंत बाद भुगतान बैंक खाते में भेजा जाता है।',
      'escrow.verify_bank': 'बैंक खाता सत्यापित करें',
      'festival.badge': '🎉 त्योहारी मांग में भारी उछाल',
      'companion.pongal_heading': '🌾 पोंगल विशेष बाजार | एपीएमसी मंडी में त्योहारी मांग',
      'companion.pongal_sub': 'त्योहारी फसलों की मंडी मांग में भारी उछाल: गन्ना (+40%), हल्दी (+35%), ताजा नारियल (+25%)। त्वरित मंडी प्रेषण उपलब्ध।',
      'festival.view_rates': 'मंडी भाव देखें →',
      'rates.spot_title': 'एपीएमसी प्रमाणित स्पॉट भाव',
      'rates.spot_sub': 'ई-नाम से 15 मिनट पहले अपडेट किया गया',
      'rates.refresh': 'रिफ्रेश',
      'rates.th_commodity': 'फसल / मंडी',
      'rates.th_high': 'उच्चतम',
      'rates.th_low': 'न्यूनतम',
      'rates.th_avg': 'औसत',
      'rates.th_change': 'बदलाव',
      'rates.th_trend': 'रुझान',
      'forecast.title': '🤖 एआई मूल्य पूर्वानुमान व संकेत',
      'forecast.predicted_peak': 'अनुमानित उच्चतम भाव',
      'forecast.smart_rec': '💡 स्मार्ट बिक्री सुझाव:',
      'forecast.smart_rec_text': 'फसल को 48 घंटे रोकें। आवक 18% कम हुई है। त्योहारी थोक मांग से शुक्रवार दोपहर तक भाव ₹33-35/किग्रा के शिखर पर पहुंचेगा।',
      'trad.title': '❌ पारंपरिक बिचौलिया मार्ग',
      'trad.cut': '8% - 12% बिचौलिया कटौती',
      'trad.weigh': 'पारंपरिक कांटे पर वजन नुकसान',
      'trad.delay': '15 से 45 दिन भुगतान प्रतीक्षा',
      'apmc.title': '✅ एपीएमसी मंडी भाव',
      'apmc.pricing': 'पारदर्शी एपीएमसी मूल्य निर्धारण',
      'apmc.weight': 'डिजिटल वजन सत्यापन',
      'apmc.settlement': 'सीधा ई-नाम बैंक भुगतान',
      'arrivals.title': 'लाइव एपीएमसी मंडी फसल आवक',
      'cat.all': 'सभी फसलें',
      'cat.vegetables': 'सब्जियां',
      'cat.spices': 'मसाले व जड़ी-बूटियां',
      'cat.grains': 'अनाज व दालें',
      'cat.fruits': 'फल व वृक्ष फसलें',
      'cat.floriculture': 'फूल की खेती',
      'cat.grade': 'ग्रेड:',
      'grading.title': 'गुणवत्ता मानक व प्रमाणीकरण',
      'grading.sub': 'उपज का वर्गीकरण और प्रमाणीकरण कैसे होता है',
      'grading.download': 'पीडीएफ डाउनलोड करें →',
      'companion.otp_title': 'सुरक्षित ओटीपी परीक्षण',
      'otp.card_title': 'ई-किसान एस्क्रो डिलीवरी सत्यापन',
      'otp.enter_code': '4-अंकों का धर्मकांटा ओटीपी दर्ज करें (डेमो कोड: 8257):',
      'companion.otp_verify_btn': 'सत्यापित करें और बैंक में भुगतान भेजें',
      'footer.rights': '© 2026 एग्रीकनेक्ट। भारतीय किसानों को सशक्त बनाना। सर्वाधिकार सुरक्षित।',
      'dashboard.top_price_label': 'आज की सबसे अच्छी कीमत',
      'dashboard.nearest_mandi_label': 'निकटतम मंडी',
      'dashboard.smart_alert_label': 'स्मार्ट अलर्ट',
      'dashboard.away': 'दूर',
      'dashboard.get_directions': 'रास्ता देखें',
      'dashboard.field_name': 'नाम',
      'dashboard.field_phone': 'फ़ोन नंबर',
      'dashboard.field_language': 'भाषा',
      'dashboard.field_registered': 'पंजीकरण तिथि',
      'dashboard.field_village': 'गाँव',
      'dashboard.field_district': 'जिला',
      'dashboard.field_state': 'राज्य',
      'dashboard.field_gps': 'GPS स्थान',
      'dashboard.update_location': 'स्थान अपडेट करें',
      'dashboard.detecting': 'पहचान रहा है...',
      'dashboard.section_crops': 'मेरी फसलें',
      'dashboard.no_crops': 'कोई फसल नहीं चुनी गई',
      'dashboard.status_completed': 'पूर्ण ✅',
      'dashboard.status_pending': 'लंबित ⏳',
      'dashboard.status_cancelled': 'रद्द ❌',
      'dashboard.view_details': 'विवरण',
      'crop.tomato': 'टमाटर 🍅',
      'crop.onion': 'प्याज 🧅',
      'crop.rice': 'चावल (सांभा) 🌾',
      'crop.wheat': 'गेहूँ 🌿',
      'crop.sugarcane': 'गन्ना 🎋',
      'crop.cotton': 'कपास ☁️',
      'crop.banana': 'केला 🍌',
      'crop.mango': 'आम 🥭',
      'crop.potato': 'आलू 🥔',
      'crop.chilli': 'मिर्च 🌶️',
      'crop.groundnut': 'मूंगफली 🥜',
      'crop.coconut': 'नारियल 🥥',
      'crop.turmeric': 'हल्दी 🟡',
      'crop.maize': 'मक्का 🌽',
      'crop.carrot': 'गाजर 🥕',
      'crop.beetroot': 'चुकंदर 🫐',
      'crop.radish': 'मूली 🥢',
      'crop.cabbage': 'पत्ता गोभी 🥬',
      'rep.page_title': 'रिपोर्ट्स और डेटा निर्यात',
      'rep.page_desc': 'मंडी भाव, लेन-देन इतिहास और बचत रिपोर्ट डाउनलोड व प्रिंट करें',
      'rep.daily_price': 'दैनिक मूल्य रिपोर्ट',
      'rep.daily_price_sub': 'APMC मंडी दर सूची',
      'rep.my_tx': 'मेरे लेन-देन',
      'rep.my_tx_sub': 'बिक्री और ऑर्डर विवरण',
      'rep.savings': 'बचत रिपोर्ट',
      'rep.savings_sub': 'सीधी बिक्री बनाम बिचौलिया',
      'rep.export_all': 'सभी डेटा निर्यात करें',
      'rep.export_all_sub': 'पूर्ण CSV डेटाबेस डाउनलोड',
      'rep.btn_print': '🖨️ प्रिंट करें',
      'rep.btn_dl_txt': '💾 .txt डाउनलोड करें',
      'rep.btn_dl_csv': '📊 .csv डाउनलोड करें',
      'rep.export_title': 'डेटाबेस डाउनलोड (CSV)',
      'rep.export_note': 'यह डेटा रिकॉर्ड रखने के लिए ग्राम पंचायत, FPO या एनजीओ को दिया जा सकता है।'
    }
  };

  /**
   * Parse a Java-style .properties file into a key→value object
   */
  function parseProperties(text) {
    const result = {};
    if (!text) return result;
    const lines = text.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('!')) continue;
      const eqIndex = trimmed.indexOf('=');
      if (eqIndex === -1) continue;
      const key = trimmed.substring(0, eqIndex).trim();
      const value = trimmed.substring(eqIndex + 1).trim();
      result[key] = value;
    }
    return result;
  }

  /**
   * Try fetching from multiple base paths if served over HTTP/HTTPS
   */
  async function fetchLangFile(lang) {
    if (window.location.protocol === 'file:') {
      return null; // Skip network fetch on file protocol to avoid CORS error
    }
    for (const basePath of LANG_PATHS) {
      try {
        const url = `${basePath}${lang}.properties`;
        const response = await fetch(url);
        if (response.ok) {
          return await response.text();
        }
      } catch (e) {
        // Try next path
      }
    }
    return null;
  }

  /**
   * Load a language and apply translations
   */
  async function load(lang) {
    const normalized = normalizeLang(lang);
    currentLang = normalized;

    // Persist in all used storage keys
    try {
      localStorage.setItem(STORAGE_KEY, normalized);
      const shortCode = normalized === 'tamil' ? 'ta' : normalized === 'hindi' ? 'hi' : 'en';
      localStorage.setItem(ALT_STORAGE_KEY, shortCode);
    } catch(e){}

    // 1. Immediately activate embedded dictionary (100% resilient & synchronous)
    strings = Object.assign({}, EMBEDDED_STRINGS[normalized] || EMBEDDED_STRINGS['tamil']);

    // 2. Try fetching external .properties if available to merge extra keys
    try {
      const text = await fetchLangFile(normalized);
      if (text) {
        const parsed = parseProperties(text);
        strings = Object.assign({}, strings, parsed);
      }
    } catch (err) {
      // Embedded fallback already in place
    }

    // 3. Update DOM language and apply to all data-lang attributes
    document.documentElement.lang = normalized === 'tamil' ? 'ta' : normalized === 'hindi' ? 'hi' : 'en';
    applyTranslations();

    // 4. Update language switcher UI elements on page
    document.querySelectorAll('.lang-btn').forEach(btn => {
      const btnLang = btn.getAttribute('data-lang-btn') || '';
      if (btnLang.toLowerCase() === normalized) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    // 5. Broadcast event so components (like dashboard.js) can re-render dynamic text
    try {
      window.dispatchEvent(new CustomEvent('fps_language_changed', { detail: { lang: normalized } }));
    } catch(e){}

    return strings;
  }

  /**
   * Apply loaded strings to all elements with data-lang attributes
   */
  function applyTranslations() {
    // Text content
    document.querySelectorAll('[data-lang]').forEach(el => {
      const key = el.getAttribute('data-lang');
      if (strings[key]) {
        el.textContent = strings[key];
      }
    });

    // Placeholders
    document.querySelectorAll('[data-lang-placeholder]').forEach(el => {
      const key = el.getAttribute('data-lang-placeholder');
      if (strings[key]) {
        el.placeholder = strings[key];
      }
    });

    // Title attributes
    document.querySelectorAll('[data-lang-title]').forEach(el => {
      const key = el.getAttribute('data-lang-title');
      if (strings[key]) {
        el.title = strings[key];
      }
    });
  }

  /**
   * Get a single translated string by key.
   */
  function get(key) {
    if (strings[key]) return strings[key];
    const normalized = normalizeLang(currentLang);
    if (EMBEDDED_STRINGS[normalized] && EMBEDDED_STRINGS[normalized][key]) {
      return EMBEDDED_STRINGS[normalized][key];
    }
    // Fallback: strip prefix like "crop." or "home." and capitalize
    const parts = key.split('.');
    if (parts.length > 1) {
      const word = parts[parts.length - 1];
      return word.charAt(0).toUpperCase() + word.slice(1).replace(/_/g, ' ');
    }
    return key;
  }

  /**
   * Get the currently loaded language
   */
  function getCurrent() {
    return currentLang;
  }

  /**
   * Get the saved language from localStorage, or default
   */
  function getSaved() {
    let saved = null;
    try {
      saved = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(ALT_STORAGE_KEY);
    } catch(e){}
    return normalizeLang(saved || 'tamil');
  }

  return { load, get, getCurrent, getSaved, applyTranslations, normalizeLang };
})();

// Attach globally
window.Lang = Lang;
