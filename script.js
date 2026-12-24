/* ==========================================================================
   WattSavvy by StrongBridge — Upgraded Prototype Logic
   - Simulated household readings (no hardware/ESP32 connected)
   - Demo local auth + OTP verification via localStorage
   - Illustrative regional slab & Time-of-Day tariff profiles (DEMO TARIFF DATA)
   - Live Open-Meteo weather integration (graceful labeled fallback if offline)
   - Sample News & Updates, persistent Storage / History, Support & Profile
   ========================================================================== */

(() => {
  'use strict';

  const KEYS = {
    accounts: 'wattsavvy_accounts_v2',
    session: 'wattsavvy_session_v2',
    settings: 'wattsavvy_settings_v2',
    history: 'wattsavvy_history_v2',
    enquiries: 'wattsavvy_enquiries_v2',
  };

  const SIM_INTERVAL_MS = 3000;
  const SIM_SECONDS_PER_TICK = 15;
  const HISTORY_POINTS = 18;

  const DEFAULT_SETTINGS = {
    budget: 3500,
    cycleDay: 18,
    includeFixedCharge: false,
    appliedRecs: [],
    hasUps: true,
    waHeavyRain: true,
    waBudget: true,
    waHighLoad: false,
  };

  // =========================================================================
  // States, Districts (with Coordinates) & Illustrative Demo Tariff Profiles
  // =========================================================================
  const LOCATION_TARIFFS = {
    'Tamil Nadu': {
      code: 'TN',
      profileName: 'TN Domestic (Demo)',
      providerLabel: 'Illustrative Tamil Nadu Domestic Profile — DEMO TARIFF DATA (not official rates)',
      fixedFee: 100,
      portalUrl: 'https://www.tangedco.org',
      portalName: 'TANGEDCO Info Portal',
      slabs: [
        { label: '0 – 100 units', from: 0, to: 100, rate: 0.0 },
        { label: '101 – 200 units', from: 100, to: 200, rate: 3.5 },
        { label: '201 – 400 units', from: 200, to: 400, rate: 5.5 },
        { label: '401 – 500 units', from: 400, to: 500, rate: 7.0 },
        { label: '501+ units', from: 500, to: Infinity, rate: 9.0 },
      ],
      tod: [
        { id: 'offpeak', name: 'Off-Peak', window: '10:00 PM – 6:00 AM', rate: 4.8, startH: 22, endH: 6 },
        { id: 'normal', name: 'Normal', window: '6:00 AM – 6:00 PM', rate: 6.2, startH: 6, endH: 18 },
        { id: 'peak', name: 'Peak', window: '6:00 PM – 10:00 PM', rate: 8.1, startH: 18, endH: 22 },
      ],
      districts: {
        Coimbatore: { lat: 11.0168, lon: 76.9558 },
        Chennai: { lat: 13.0827, lon: 80.2707 },
        Madurai: { lat: 9.9252, lon: 78.1198 },
        Tiruchirappalli: { lat: 10.7905, lon: 78.7047 },
        Salem: { lat: 11.6643, lon: 78.1460 },
        Erode: { lat: 11.3410, lon: 77.7172 },
        Tiruppur: { lat: 11.1085, lon: 77.3411 },
      },
    },
    Karnataka: {
      code: 'KA',
      profileName: 'KA Domestic (Demo)',
      providerLabel: 'Illustrative Karnataka Domestic Profile — DEMO TARIFF DATA (not official rates)',
      fixedFee: 140,
      portalUrl: 'https://bescom.karnataka.gov.in',
      portalName: 'BESCOM Info Portal',
      slabs: [
        { label: '0 – 100 units', from: 0, to: 100, rate: 4.2 },
        { label: '101 – 200 units', from: 100, to: 200, rate: 6.0 },
        { label: '201 – 400 units', from: 200, to: 400, rate: 7.4 },
        { label: '401+ units', from: 400, to: Infinity, rate: 8.9 },
      ],
      tod: [
        { id: 'offpeak', name: 'Off-Peak', window: '10:00 PM – 6:00 AM', rate: 5.2, startH: 22, endH: 6 },
        { id: 'normal', name: 'Normal', window: '6:00 AM – 6:00 PM', rate: 6.9, startH: 6, endH: 18 },
        { id: 'peak', name: 'Peak', window: '6:00 PM – 10:00 PM', rate: 8.8, startH: 18, endH: 22 },
      ],
      districts: {
        Bengaluru: { lat: 12.9716, lon: 77.5946 },
        Mysuru: { lat: 12.2958, lon: 76.6394 },
        Mangaluru: { lat: 12.9141, lon: 74.8560 },
        Hubballi: { lat: 15.3647, lon: 75.1240 },
      },
    },
    Maharashtra: {
      code: 'MH',
      profileName: 'MH Domestic (Demo)',
      providerLabel: 'Illustrative Maharashtra Domestic Profile — DEMO TARIFF DATA (not official rates)',
      fixedFee: 160,
      portalUrl: 'https://www.mahadiscom.in',
      portalName: 'MSEDCL Info Portal',
      slabs: [
        { label: '0 – 100 units', from: 0, to: 100, rate: 4.5 },
        { label: '101 – 300 units', from: 100, to: 300, rate: 7.8 },
        { label: '301 – 500 units', from: 300, to: 500, rate: 10.5 },
        { label: '501+ units', from: 500, to: Infinity, rate: 12.2 },
      ],
      tod: [
        { id: 'offpeak', name: 'Off-Peak', window: '10:00 PM – 6:00 AM', rate: 6.0, startH: 22, endH: 6 },
        { id: 'normal', name: 'Normal', window: '6:00 AM – 6:00 PM', rate: 8.1, startH: 6, endH: 18 },
        { id: 'peak', name: 'Peak', window: '6:00 PM – 10:00 PM', rate: 10.4, startH: 18, endH: 22 },
      ],
      districts: {
        Mumbai: { lat: 19.0760, lon: 72.8777 },
        Pune: { lat: 18.5204, lon: 73.8567 },
        Nagpur: { lat: 21.1458, lon: 79.0882 },
        Nashik: { lat: 19.9975, lon: 73.7898 },
      },
    },
    Kerala: {
      code: 'KL',
      profileName: 'KL Domestic (Demo)',
      providerLabel: 'Illustrative Kerala Domestic Profile — DEMO TARIFF DATA (not official rates)',
      fixedFee: 110,
      portalUrl: 'https://www.kseb.in',
      portalName: 'KSEB Info Portal',
      slabs: [
        { label: '0 – 100 units', from: 0, to: 100, rate: 3.4 },
        { label: '101 – 200 units', from: 100, to: 200, rate: 5.2 },
        { label: '201 – 350 units', from: 200, to: 350, rate: 6.8 },
        { label: '351+ units', from: 350, to: Infinity, rate: 8.4 },
      ],
      tod: [
        { id: 'offpeak', name: 'Off-Peak', window: '10:00 PM – 6:00 AM', rate: 4.5, startH: 22, endH: 6 },
        { id: 'normal', name: 'Normal', window: '6:00 AM – 6:00 PM', rate: 6.0, startH: 6, endH: 18 },
        { id: 'peak', name: 'Peak', window: '6:00 PM – 10:00 PM', rate: 7.9, startH: 18, endH: 22 },
      ],
      districts: {
        Kochi: { lat: 9.9312, lon: 76.2673 },
        Thiruvananthapuram: { lat: 8.5241, lon: 76.9366 },
        Kozhikode: { lat: 11.2588, lon: 75.7804 },
        Thrissur: { lat: 10.5276, lon: 76.2144 },
      },
    },
    Delhi: {
      code: 'DL',
      profileName: 'DL Domestic (Demo)',
      providerLabel: 'Illustrative Delhi Domestic Profile — DEMO TARIFF DATA (not official rates)',
      fixedFee: 125,
      portalUrl: 'https://www.bsesdelhi.com',
      portalName: 'BSES Delhi Portal',
      slabs: [
        { label: '0 – 200 units', from: 0, to: 200, rate: 3.0 },
        { label: '201 – 400 units', from: 200, to: 400, rate: 4.8 },
        { label: '401 – 800 units', from: 400, to: 800, rate: 6.8 },
        { label: '801+ units', from: 800, to: Infinity, rate: 8.5 },
      ],
      tod: [
        { id: 'offpeak', name: 'Off-Peak', window: '10:00 PM – 6:00 AM', rate: 4.2, startH: 22, endH: 6 },
        { id: 'normal', name: 'Normal', window: '6:00 AM – 6:00 PM', rate: 5.8, startH: 6, endH: 18 },
        { id: 'peak', name: 'Peak', window: '6:00 PM – 10:00 PM', rate: 7.6, startH: 18, endH: 22 },
      ],
      districts: {
        'New Delhi': { lat: 28.6139, lon: 77.2090 },
        'South Delhi': { lat: 28.5245, lon: 77.2066 },
        'East Delhi': { lat: 28.6280, lon: 77.2950 },
      },
    },
    Telangana: {
      code: 'TS',
      profileName: 'TS Domestic (Demo)',
      providerLabel: 'Illustrative Telangana Domestic Profile — DEMO TARIFF DATA (not official rates)',
      fixedFee: 120,
      portalUrl: 'https://www.tssouthernpower.com',
      portalName: 'TGSPDCL Info Portal',
      slabs: [
        { label: '0 – 100 units', from: 0, to: 100, rate: 3.2 },
        { label: '101 – 200 units', from: 100, to: 200, rate: 5.1 },
        { label: '201 – 400 units', from: 200, to: 400, rate: 7.2 },
        { label: '401+ units', from: 400, to: Infinity, rate: 9.1 },
      ],
      tod: [
        { id: 'offpeak', name: 'Off-Peak', window: '10:00 PM – 6:00 AM', rate: 4.9, startH: 22, endH: 6 },
        { id: 'normal', name: 'Normal', window: '6:00 AM – 6:00 PM', rate: 6.5, startH: 6, endH: 18 },
        { id: 'peak', name: 'Peak', window: '6:00 PM – 10:00 PM', rate: 8.6, startH: 18, endH: 22 },
      ],
      districts: {
        Hyderabad: { lat: 17.3850, lon: 78.4867 },
        Warangal: { lat: 17.9689, lon: 79.5941 },
        Nizamabad: { lat: 18.6725, lon: 78.0941 },
      },
    },
    Gujarat: {
      code: 'GJ',
      profileName: 'GJ Domestic (Demo)',
      providerLabel: 'Illustrative Gujarat Domestic Profile — DEMO TARIFF DATA (not official rates)',
      fixedFee: 90,
      portalUrl: 'https://www.ugvcl.com',
      portalName: 'UGVCL Info Portal',
      slabs: [
        { label: '0 – 50 units', from: 0, to: 50, rate: 3.2 },
        { label: '51 – 100 units', from: 50, to: 100, rate: 3.9 },
        { label: '101 – 250 units', from: 100, to: 250, rate: 4.9 },
        { label: '251+ units', from: 250, to: Infinity, rate: 6.4 },
      ],
      tod: [
        { id: 'offpeak', name: 'Off-Peak', window: '10:00 PM – 6:00 AM', rate: 4.0, startH: 22, endH: 6 },
        { id: 'normal', name: 'Normal', window: '6:00 AM – 6:00 PM', rate: 5.1, startH: 6, endH: 18 },
        { id: 'peak', name: 'Peak', window: '6:00 PM – 10:00 PM', rate: 6.7, startH: 18, endH: 22 },
      ],
      districts: {
        Ahmedabad: { lat: 23.0225, lon: 72.5714 },
        Surat: { lat: 21.1702, lon: 72.8311 },
        Vadodara: { lat: 22.3072, lon: 73.1812 },
        Rajkot: { lat: 22.3039, lon: 70.8022 },
      },
    },
  };

  const VIEW_META = {
    dashboard: { title: 'Dashboard', subtitle: 'Household overview, demo tariff banner, and simulated live demand' },
    rooms: { title: 'Room Monitoring', subtitle: 'Circuit-level breakdown with interactive simulated appliance controls' },
    analytics: { title: 'Energy Analytics', subtitle: 'Daily, weekly, and monthly consumption trends from sample data' },
    bill: { title: 'Bill Estimator', subtitle: 'Automatic regional demo slab estimates in Indian Rupees (₹)' },
    recommendations: { title: 'Smart Recommendations', subtitle: 'Rule-based energy-saving prototype tips from simulated load' },
    weather: { title: 'Weather & Alerts', subtitle: 'Live Open-Meteo forecasts, rain advisories, UPS tips & WhatsApp preview' },
    news: { title: 'News & Updates', subtitle: 'Illustrative electricity updates, smart meter info & reference portals' },
    history: { title: 'Storage / History', subtitle: 'Persistent simulated consumption records saved in localStorage' },
    support: { title: 'Product Support', subtitle: 'How WattSavvy works, FAQs, and local demo customer enquiries' },
    profile: { title: 'Profile / Logout', subtitle: 'Manage your demo household details, location profile, and session' },
  };

  const ROOM_COLORS = { bedroom: '#059669', living: '#475569', kitchen: '#0284c7' };

  const ROOM_ICONS = {
    bedroom: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 18v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5"></path><path d="M2 14h20"></path><path d="M4 11V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"></path><path d="M4 18v2M20 18v2"></path></svg>`,
    living: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="13" rx="2"></rect><path d="M8 21h8M12 17v4"></path></svg>`,
    kitchen: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h16v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4z"></path><path d="M4 10h16"></path><path d="M8 7h2M8 14h2"></path></svg>`,
  };

  // Sample analytics datasets
  const ANALYTICS_DATA = {
    daily: {
      title: 'Daily Consumption by Room (kWh)',
      subtitle: 'Hour-by-hour simulated breakdown across Bedroom, Living Room, and Kitchen',
      totalLabel: 'Total Usage (24h)',
      avgLabel: 'Hourly Average',
      labels: ['12a', '1a', '2a', '3a', '4a', '5a', '6a', '7a', '8a', '9a', '10a', '11a', '12p', '1p', '2p', '3p', '4p', '5p', '6p', '7p', '8p', '9p', '10p', '11p'],
      bedroom: [0.48, 0.44, 0.62, 0.66, 0.42, 0.30, 0.22, 0.16, 0.14, 0.12, 0.12, 0.14, 0.20, 0.26, 0.34, 0.30, 0.24, 0.20, 0.24, 0.32, 0.40, 0.48, 0.46, 0.44],
      kitchen: [0.10, 0.09, 0.09, 0.09, 0.09, 0.11, 0.18, 0.32, 0.58, 0.26, 0.14, 0.15, 0.22, 0.28, 0.14, 0.12, 0.15, 0.20, 0.26, 0.30, 0.20, 0.12, 0.10, 0.10],
      living:  [0.06, 0.05, 0.04, 0.04, 0.04, 0.05, 0.08, 0.12, 0.14, 0.12, 0.11, 0.12, 0.14, 0.16, 0.15, 0.14, 0.16, 0.20, 0.26, 0.34, 0.38, 0.32, 0.18, 0.10],
    },
    weekly: {
      title: 'Weekly Consumption by Room (kWh)',
      subtitle: '7-day simulated household comparison (Monday to Sunday)',
      totalLabel: 'Total Usage (7 Days)',
      avgLabel: 'Daily Average',
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      bedroom: [6.8, 7.1, 7.4, 7.0, 7.6, 8.8, 8.5],
      kitchen: [3.9, 4.0, 4.1, 3.8, 4.3, 4.7, 4.9],
      living:  [3.0, 2.9, 3.1, 3.2, 3.5, 4.8, 4.4],
    },
    monthly: {
      title: 'Monthly Consumption by Room (kWh)',
      subtitle: '30-day simulated energy profile across all three rooms',
      totalLabel: 'Total Usage (30 Days)',
      avgLabel: 'Daily Average',
      labels: Array.from({ length: 30 }, (_, i) => `D${i + 1}`),
      bedroom: [6.9, 7.2, 7.0, 6.8, 7.5, 8.6, 8.2, 7.1, 6.9, 7.4, 7.8, 7.6, 8.9, 8.4, 7.0, 6.7, 7.3, 7.6, 7.2, 8.5, 8.7, 7.4, 7.1, 6.9, 7.3, 7.7, 8.4, 8.2, 7.1, 7.0],
      kitchen: [3.8, 4.1, 3.9, 4.0, 4.2, 4.8, 4.6, 3.9, 4.0, 4.3, 4.1, 4.4, 4.9, 4.7, 3.8, 3.9, 4.1, 4.2, 4.0, 4.6, 4.8, 4.0, 3.9, 4.1, 4.2, 4.3, 4.7, 4.5, 4.0, 3.9],
      living:  [2.9, 3.1, 3.0, 2.8, 3.4, 4.6, 4.3, 3.0, 3.1, 3.2, 3.3, 3.5, 4.9, 4.5, 3.0, 2.9, 3.2, 3.3, 3.1, 4.4, 4.7, 3.2, 3.0, 3.1, 3.2, 3.4, 4.5, 4.2, 3.1, 3.0],
    },
  };

  const SAMPLE_ANOMALIES = [
    {
      id: 'anom_bed_night', period: 'daily', roomId: 'bedroom', roomLabel: 'Bedroom', indices: [2, 3],
      severity: 'High', title: 'Overnight AC Power Spike',
      desc: 'Simulated usage stayed elevated between 2:00 AM and 4:00 AM, ~0.46 kWh above the sleep baseline.',
      extraKwh: 0.46, windowLabel: '2:00 AM – 4:00 AM',
    },
    {
      id: 'anom_kit_morning', period: 'daily', roomId: 'kitchen', roomLabel: 'Kitchen', indices: [8],
      severity: 'Medium', title: 'Morning Appliance Overlap',
      desc: 'Peak morning draw at 8:00 AM reflects overlapping induction/heating loads in the sample profile.',
      extraKwh: 0.34, windowLabel: '8:00 AM – 9:00 AM',
    },
    {
      id: 'anom_liv_weekend', period: 'weekly', roomId: 'living', roomLabel: 'Living Room', indices: [5, 6],
      severity: 'Medium', title: 'Weekend Entertainment Surge',
      desc: 'Living Room demand rose ~48% on Saturday and Sunday compared with weekday simulated averages.',
      extraKwh: 3.10, windowLabel: 'Sat – Sun',
    },
  ];

  // App state
  const state = {
    pendingAuth: null, // { mode: 'login'|'register', name, mobile, state, district, otp }
    currentUser: null,
    activeView: 'dashboard',
    selectedRoomId: 'bedroom',
    dashChartMode: 'live',
    roomChartRange: '24h',
    analyticsPeriod: 'daily',
    analyticsMode: 'stacked',
    highlightedAnomalyId: null,
    recFilter: 'all',
    newsFilter: 'all',
    historyPeriod: 'daily',
    historyMetric: 'kwh',
    simRunning: true,
    simTimer: null,
    prevTotalWatts: 0,
    lastTickTime: new Date(),
    tariffDetailsOpen: false,
    settings: loadSettings(),
    historyRecords: [],
    weather: null, // loaded from Open-Meteo or fallback
    weatherSource: 'loading',
    rooms: [
      {
        id: 'bedroom', name: 'Bedroom', circuitLabel: 'MCB 1 (Sim)', color: ROOM_COLORS.bedroom,
        currentWatts: 1218, peakWatts: 1465, todayKwh: 7.60, prev17DaysKwh: 121.8, historyWatts: [],
        appliances: [
          { id: 'bed_ac', name: 'Split AC (1.5T Inverter)', ratedW: 1120, on: true, jitter: 0.08 },
          { id: 'bed_fan', name: 'Ceiling Fan', ratedW: 55, on: true, jitter: 0.02 },
          { id: 'bed_led', name: 'LED Lights', ratedW: 18, on: true, jitter: 0.01 },
          { id: 'bed_desk', name: 'Laptop & Wi-Fi Router', ratedW: 45, on: true, jitter: 0.05 },
          { id: 'bed_lamp', name: 'Bedside Lamp', ratedW: 12, on: false, jitter: 0.01 },
        ],
      },
      {
        id: 'kitchen', name: 'Kitchen', circuitLabel: 'MCB 2 (Sim)', color: ROOM_COLORS.kitchen,
        currentWatts: 505, peakWatts: 1420, todayKwh: 4.15, prev17DaysKwh: 68.4, historyWatts: [],
        appliances: [
          { id: 'kit_fridge', name: 'Double-Door Refrigerator', ratedW: 165, on: true, jitter: 0.12 },
          { id: 'kit_ro', name: 'RO Water Purifier', ratedW: 25, on: true, jitter: 0.02 },
          { id: 'kit_exhaust', name: 'Exhaust Fan', ratedW: 40, on: true, jitter: 0.02 },
          { id: 'kit_light', name: 'LED Tube Light', ratedW: 20, on: true, jitter: 0.01 },
          { id: 'kit_warm', name: 'Microwave (Warm Cycle)', ratedW: 260, on: true, jitter: 0.06 },
          { id: 'kit_ind', name: 'Induction Cooktop', ratedW: 1200, on: false, jitter: 0.05 },
        ],
      },
      {
        id: 'living', name: 'Living Room', circuitLabel: 'MCB 3 (Sim)', color: ROOM_COLORS.living,
        currentWatts: 286, peakWatts: 410, todayKwh: 3.25, prev17DaysKwh: 56.2, historyWatts: [],
        appliances: [
          { id: 'liv_tv', name: '43" Smart LED TV', ratedW: 95, on: true, jitter: 0.04 },
          { id: 'liv_fans', name: 'Ceiling Fans (×2)', ratedW: 110, on: true, jitter: 0.02 },
          { id: 'liv_lights', name: 'LED Panel Lights', ratedW: 36, on: true, jitter: 0.01 },
          { id: 'liv_purifier', name: 'Air Purifier', ratedW: 45, on: true, jitter: 0.03 },
          { id: 'liv_sound', name: 'Audio Soundbar', ratedW: 28, on: false, jitter: 0.02 },
        ],
      },
    ],
    timeLabels: [],
    totalHistoryWatts: [],
  };

  const charts = { dash: null, room: null, analyticsMain: null, analyticsDonut: null, bill: null, weather: null, history: null };
  let analyticsChartSig = '';
  let historyChartSig = '';

  // =========================================================================
  // Formatting & Storage Helpers
  // =========================================================================
  const inr0 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  const inr2 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function formatINR(val, decimals = 0) {
    if (!Number.isFinite(val)) return '₹0';
    return decimals > 0 ? inr2.format(val) : inr0.format(Math.round(val));
  }

  function formatWatts(w) { return `${Math.round(w).toLocaleString('en-IN')} W`; }
  function formatTime(d) { return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }); }
  function isoDate(d) { return d.toISOString().slice(0, 10); }
  function clampNum(v, min, max, fb) { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb; }

  function readJSON(key, fallback) {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
  }
  function writeJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* ignore storage errors */ }
  }

  function getAccounts() {
    const list = readJSON(KEYS.accounts, null);
    if (Array.isArray(list) && list.length) return list;
    const seeded = [{
      name: 'Arjun Kumar',
      mobile: '9876543210',
      state: 'Tamil Nadu',
      district: 'Coimbatore',
      budget: 3500,
      onboarded: false,
      createdAt: isoDate(new Date()),
    }];
    writeJSON(KEYS.accounts, seeded);
    return seeded;
  }

  function saveAccount(account) {
    const list = getAccounts();
    const idx = list.findIndex((a) => a.mobile === account.mobile);
    if (idx >= 0) list[idx] = { ...list[idx], ...account };
    else list.push(account);
    writeJSON(KEYS.accounts, list);
  }

  function loadSettings() {
    const raw = readJSON(KEYS.settings, {});
    return {
      budget: clampNum(raw.budget, 500, 50000, DEFAULT_SETTINGS.budget),
      cycleDay: Math.round(clampNum(raw.cycleDay, 1, 30, DEFAULT_SETTINGS.cycleDay)),
      includeFixedCharge: Boolean(raw.includeFixedCharge),
      appliedRecs: Array.isArray(raw.appliedRecs) ? raw.appliedRecs : [],
      hasUps: raw.hasUps !== undefined ? Boolean(raw.hasUps) : true,
      waHeavyRain: raw.waHeavyRain !== undefined ? Boolean(raw.waHeavyRain) : true,
      waBudget: raw.waBudget !== undefined ? Boolean(raw.waBudget) : true,
      waHighLoad: Boolean(raw.waHighLoad),
    };
  }

  function saveSettings() {
    writeJSON(KEYS.settings, state.settings);
    if (state.currentUser) {
      state.currentUser.budget = state.settings.budget;
      saveAccount(state.currentUser);
      writeJSON(KEYS.session, state.currentUser);
    }
  }

  function getEnquiries() {
    const list = readJSON(KEYS.enquiries, []);
    return Array.isArray(list) ? list : [];
  }

  function addEnquiry(category, message) {
    const list = getEnquiries();
    list.unshift({
      id: `enq_${Date.now()}`,
      category,
      message,
      date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
      user: state.currentUser ? state.currentUser.name : 'Guest',
    });
    writeJSON(KEYS.enquiries, list.slice(0, 20));
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2800);
  }

  // =========================================================================
  // Regional Tariff & Progressive Slab Engine (DEMO TARIFF DATA)
  // =========================================================================
  function getActiveTariffProfile() {
    const st = state.currentUser && LOCATION_TARIFFS[state.currentUser.state] ? state.currentUser.state : 'Tamil Nadu';
    const profile = LOCATION_TARIFFS[st];
    const dist = state.currentUser && profile.districts[state.currentUser.district]
      ? state.currentUser.district
      : Object.keys(profile.districts)[0];
    return { stateName: st, districtName: dist, coords: profile.districts[dist], ...profile };
  }

  function getActiveTodSlot(profile) {
    const h = new Date().getHours();
    if (h >= 22 || h < 6) return profile.tod.find((t) => t.id === 'offpeak');
    if (h >= 18 && h < 22) return profile.tod.find((t) => t.id === 'peak');
    return profile.tod.find((t) => t.id === 'normal');
  }

  function calculateSlabBill(units, profile, includeFixed = false) {
    const safeUnits = Math.max(0, Number(units) || 0);
    let remaining = safeUnits;
    let energyCost = 0;
    const breakdown = [];

    for (const slab of profile.slabs) {
      const cap = slab.to === Infinity ? remaining : slab.to - slab.from;
      const used = Math.max(0, Math.min(remaining, cap));
      const charge = used * slab.rate;
      energyCost += charge;
      remaining -= used;
      breakdown.push({ label: slab.label, rate: slab.rate, used, charge });
    }

    const fixedFee = includeFixed ? profile.fixedFee : 0;
    const total = energyCost + fixedFee;
    const avgRate = safeUnits > 0 ? energyCost / safeUnits : profile.tod[1].rate;
    return { energyCost, fixedFee, total, avgRate, breakdown };
  }

  function estimateUnitsForBudget(budget, profile, includeFixed = false) {
    const target = Math.max(0, budget - (includeFixed ? profile.fixedFee : 0));
    let low = 0;
    let high = 5000;
    for (let i = 0; i < 24; i++) {
      const mid = (low + high) / 2;
      if (calculateSlabBill(mid, profile, false).energyCost < target) low = mid;
      else high = mid;
    }
    return Math.round(low);
  }

  // =========================================================================
  // Persistent Consumption History (localStorage)
  // =========================================================================
  function seedHistoryRecords() {
    const records = [];
    const today = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const isWeekend = d.getDay() === 0 || d.getDay() === 6;
      const bump = isWeekend ? 1.15 : 1.0;
      const seed = Math.sin((i + 3) * 1.37);
      const bedroom = Number(((7.0 + seed * 0.85) * bump).toFixed(2));
      const kitchen = Number(((4.0 + Math.cos(i * 0.9) * 0.35) * (isWeekend ? 1.08 : 1)).toFixed(2));
      const living = Number(((3.1 + Math.sin(i * 0.7) * 0.3) * (isWeekend ? 1.35 : 1)).toFixed(2));
      records.push({
        date: isoDate(d),
        bedroom,
        kitchen,
        living,
        total: Number((bedroom + kitchen + living).toFixed(2)),
      });
    }
    writeJSON(KEYS.history, records);
    return records;
  }

  function loadHistoryRecords() {
    const stored = readJSON(KEYS.history, null);
    if (Array.isArray(stored) && stored.length >= 7) return stored;
    return seedHistoryRecords();
  }

  function syncTodayHistoryRecord() {
    const todayKey = isoDate(new Date());
    const bed = state.rooms.find((r) => r.id === 'bedroom').todayKwh;
    const kit = state.rooms.find((r) => r.id === 'kitchen').todayKwh;
    const liv = state.rooms.find((r) => r.id === 'living').todayKwh;
    const entry = {
      date: todayKey,
      bedroom: Number(bed.toFixed(2)),
      kitchen: Number(kit.toFixed(2)),
      living: Number(liv.toFixed(2)),
      total: Number((bed + kit + liv).toFixed(2)),
    };
    const idx = state.historyRecords.findIndex((r) => r.date === todayKey);
    if (idx >= 0) state.historyRecords[idx] = entry;
    else state.historyRecords.push(entry);
    writeJSON(KEYS.history, state.historyRecords.slice(-60));
  }

  // =========================================================================
  // Core Metrics & Simulation
  // =========================================================================
  function getTotalWatts() { return state.rooms.reduce((s, r) => s + r.currentWatts, 0); }
  function getTodayTotalKwh() { return state.rooms.reduce((s, r) => s + r.todayKwh, 0); }
  function getTopRoomByLiveWatts() { return [...state.rooms].sort((a, b) => b.currentWatts - a.currentWatts)[0]; }

  function getRoomMtdKwh(room) {
    const avgPriorDaily = room.prev17DaysKwh / 17;
    const priorDays = Math.max(0, state.settings.cycleDay - 1);
    return avgPriorDaily * priorDays + room.todayKwh;
  }

  function getBillMetrics() {
    const profile = getActiveTariffProfile();
    const { budget, cycleDay, includeFixedCharge } = state.settings;
    const mtdKwh = state.rooms.reduce((s, r) => s + getRoomMtdKwh(r), 0);
    const projectedKwh = (mtdKwh / cycleDay) * 30;

    const projSlab = calculateSlabBill(projectedKwh, profile, includeFixedCharge);
    const mtdSlab = calculateSlabBill(mtdKwh, profile, false);
    const mtdFixedProrated = includeFixedCharge ? profile.fixedFee * (cycleDay / 30) : 0;
    const mtdCost = mtdSlab.energyCost + mtdFixedProrated;

    const projectedBill = projSlab.total;
    const avgDailyCost = mtdCost / cycleDay;
    const budgetPct = budget > 0 ? (projectedBill / budget) * 100 : 0;
    const remainingBudget = budget - projectedBill;
    const remainingDays = Math.max(1, 30 - cycleDay);
    const allowedTotalKwh = estimateUnitsForBudget(budget, profile, includeFixedCharge);
    const dailyTargetKwh = allowedTotalKwh / 30;
    const remainingAllowedKwhPerDay = Math.max(0, (allowedTotalKwh - mtdKwh) / remainingDays);

    return {
      profile,
      mtdKwh,
      projectedKwh,
      fixedFee: projSlab.fixedFee,
      mtdCost,
      projectedBill,
      avgDailyCost,
      effectiveRate: projSlab.avgRate,
      slabBreakdown: projSlab.breakdown,
      budgetPct,
      remainingBudget,
      remainingDays,
      dailyTargetKwh,
      remainingAllowedKwhPerDay,
    };
  }

  function computeRoomTargetWatts(room, jitter = true) {
    let total = 0;
    room.appliances.forEach((app) => {
      if (!app.on) { total += 1.5; return; }
      if (jitter) total += Math.max(0, app.ratedW * (1 + (Math.random() * 2 - 1) * app.jitter));
      else total += app.ratedW;
    });
    return Math.round(total);
  }

  function seedInitialHistory() {
    const now = Date.now();
    state.timeLabels = [];
    state.totalHistoryWatts = [];
    state.rooms.forEach((r) => { r.historyWatts = []; });
    for (let i = HISTORY_POINTS - 1; i >= 0; i--) {
      state.timeLabels.push(formatTime(new Date(now - i * SIM_INTERVAL_MS * 5)));
      let sum = 0;
      state.rooms.forEach((room) => {
        const w = computeRoomTargetWatts(room, true);
        room.historyWatts.push(w);
        if (i === 0) room.currentWatts = w;
        sum += w;
      });
      state.totalHistoryWatts.push(sum);
    }
    state.prevTotalWatts = state.totalHistoryWatts[state.totalHistoryWatts.length - 2] || getTotalWatts();
    state.lastTickTime = new Date(now);
  }

  let tickCounter = 0;
  function stepSimulation() {
    state.prevTotalWatts = getTotalWatts();
    const now = new Date();
    state.lastTickTime = now;
    let totalW = 0;
    state.rooms.forEach((room) => {
      const w = computeRoomTargetWatts(room, true);
      room.currentWatts = w;
      if (w > room.peakWatts) room.peakWatts = w;
      room.todayKwh += (w / 1000) * (SIM_SECONDS_PER_TICK / 3600);
      room.historyWatts.push(w);
      if (room.historyWatts.length > HISTORY_POINTS) room.historyWatts.shift();
      totalW += w;
    });
    state.timeLabels.push(formatTime(now));
    if (state.timeLabels.length > HISTORY_POINTS) state.timeLabels.shift();
    state.totalHistoryWatts.push(totalW);
    if (state.totalHistoryWatts.length > HISTORY_POINTS) state.totalHistoryWatts.shift();

    tickCounter += 1;
    if (tickCounter % 4 === 0) syncTodayHistoryRecord();

    if (state.currentUser && !document.getElementById('appShell').hidden) {
      renderActiveView();
    }
  }

  // =========================================================================
  // Auth & Onboarding Flow
  // =========================================================================
  function populateStateDistrictDropdowns(stateSelId, distSelId, defaultState = 'Tamil Nadu', defaultDist = 'Coimbatore') {
    const stateSel = document.getElementById(stateSelId);
    const distSel = document.getElementById(distSelId);
    if (!stateSel || !distSel) return;

    const states = Object.keys(LOCATION_TARIFFS);
    stateSel.innerHTML = states.map((s) => `<option value="${s}">${s}</option>`).join('');
    stateSel.value = LOCATION_TARIFFS[defaultState] ? defaultState : states[0];

    const fillDistricts = (stName, targetDist) => {
      const dList = Object.keys(LOCATION_TARIFFS[stName].districts);
      distSel.innerHTML = dList.map((d) => `<option value="${d}">${d}</option>`).join('');
      distSel.value = dList.includes(targetDist) ? targetDist : dList[0];
    };

    fillDistricts(stateSel.value, defaultDist);
    stateSel.onchange = () => {
      fillDistricts(stateSel.value, '');
      updateAuthTariffPreview();
    };
    distSel.onchange = updateAuthTariffPreview;
  }

  function updateAuthTariffPreview() {
    const stSel = document.getElementById('regState');
    const distSel = document.getElementById('regDistrict');
    const txt = document.getElementById('regTariffPreviewText');
    if (!stSel || !distSel || !txt) return;
    const profile = LOCATION_TARIFFS[stSel.value];
    txt.textContent = `${stSel.value} — ${distSel.value}: ${profile.profileName} slabs & ToD rates (DEMO TARIFF DATA) will auto-apply.`;
  }

  function showStage(stage) {
    document.getElementById('authScreen').hidden = stage !== 'auth';
    document.getElementById('onboardingScreen').hidden = stage !== 'onboarding';
    document.getElementById('appShell').hidden = stage !== 'app';

    if (stage === 'onboarding') {
      renderOnboarding();
    } else if (stage === 'app') {
      updateUserChrome();
      fetchWeatherForLocation();
      const hash = window.location.hash.replace('#', '');
      navigateTo(VIEW_META[hash] ? hash : 'dashboard');
    }
  }

  function startOtpStep(payload) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    state.pendingAuth = { ...payload, otp: code };
    document.getElementById('authFormStep').hidden = true;
    document.getElementById('authOtpStep').hidden = false;
    document.getElementById('otpTargetMobile').textContent = `+91 ${payload.mobile}`;
    document.getElementById('otpDemoCode').textContent = code;
    document.getElementById('otpInput').value = '';
    document.getElementById('otpError').hidden = true;
    document.getElementById('otpInput').focus();
  }

  function completeOtpVerification() {
    const entered = document.getElementById('otpInput').value.trim();
    const err = document.getElementById('otpError');
    if (!state.pendingAuth || entered !== state.pendingAuth.otp) {
      err.textContent = 'Incorrect demo OTP. Use the simulated 6-digit code shown above.';
      err.hidden = false;
      return;
    }

    const p = state.pendingAuth;
    let user;
    if (p.mode === 'register') {
      user = {
        name: p.name,
        mobile: p.mobile,
        state: p.state,
        district: p.district,
        budget: state.settings.budget,
        onboarded: false,
        createdAt: isoDate(new Date()),
      };
      saveAccount(user);
    } else {
      const existing = getAccounts().find((a) => a.mobile === p.mobile);
      user = existing || {
        name: 'Demo User', mobile: p.mobile, state: 'Tamil Nadu', district: 'Coimbatore',
        budget: state.settings.budget, onboarded: false, createdAt: isoDate(new Date()),
      };
    }

    state.currentUser = user;
    state.settings.budget = clampNum(user.budget, 500, 50000, DEFAULT_SETTINGS.budget);
    writeJSON(KEYS.session, user);
    writeJSON(KEYS.settings, state.settings);
    state.pendingAuth = null;

    showToast(`Welcome, ${user.name}!`);
    showStage(user.onboarded ? 'app' : 'onboarding');
  }

  function renderOnboarding() {
    const user = state.currentUser;
    if (!user) return;
    const profile = getActiveTariffProfile();
    document.getElementById('onboardUserName').textContent = user.name;
    document.getElementById('onboardLocationTag').textContent = `${profile.stateName} · ${profile.districtName}`;
    document.getElementById('onboardTariffName').textContent = profile.profileName;
    syncOnboardBudgetUI(state.settings.budget);
  }

  function syncOnboardBudgetUI(val) {
    const budget = clampNum(val, 500, 50000, DEFAULT_SETTINGS.budget);
    const profile = getActiveTariffProfile();
    document.getElementById('onboardBudgetInput').value = budget;
    document.getElementById('onboardBudgetSlider').value = Math.min(15000, Math.max(500, budget));
    document.getElementById('onboardBudgetPreview').textContent = `${formatINR(budget)} / mo`;
    document.getElementById('onboardEstUnits').textContent = `~${estimateUnitsForBudget(budget, profile, false)} kWh / month`;
    document.querySelectorAll('[data-onboard-preset]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.onboardPreset) === budget);
    });
  }

  function logoutUser() {
    localStorage.removeItem(KEYS.session);
    state.currentUser = null;
    state.pendingAuth = null;
    document.getElementById('authOtpStep').hidden = true;
    document.getElementById('authFormStep').hidden = false;
    closeMobileMenu();
    showStage('auth');
    showToast('Logged out. Saved account & history remain in localStorage.');
  }

  function getInitials(name) {
    return (name || 'WS').trim().split(/\s+/).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  }

  function updateUserChrome() {
    if (!state.currentUser) return;
    const profile = getActiveTariffProfile();
    const initials = getInitials(state.currentUser.name);
    document.getElementById('sidebarAvatar').textContent = initials;
    document.getElementById('sidebarUserName').textContent = state.currentUser.name;
    document.getElementById('sidebarUserLoc').textContent = `${profile.districtName}, ${profile.code}`;
    document.getElementById('fixedChargeDesc').textContent = `Adds ${formatINR(profile.fixedFee)}/month illustrative baseline fee`;
    document.getElementById('waPhoneDisplay').value = `+91 ${state.currentUser.mobile}`;
    document.getElementById('newsStateFilterBtn').textContent = profile.stateName;
    document.getElementById('newsLocationPill').textContent = `Location: ${profile.districtName}, ${profile.code}`;
  }

  // =========================================================================
  // Open-Meteo Live Weather Integration (+ Graceful Labeled Fallback)
  // =========================================================================
  function describeWmoCode(code) {
    if (code === 0) return { label: 'Clear Sky', severe: false, rain: false };
    if (code >= 1 && code <= 3) return { label: 'Partly Cloudy', severe: false, rain: false };
    if (code === 45 || code === 48) return { label: 'Foggy / Misty', severe: false, rain: false };
    if ((code >= 51 && code <= 57)) return { label: 'Light Drizzle', severe: false, rain: true };
    if ((code >= 61 && code <= 65) || (code >= 80 && code <= 81)) return { label: 'Moderate Rain', severe: false, rain: true };
    if (code === 66 || code === 67 || code === 82) return { label: 'Heavy Rain', severe: true, rain: true };
    if (code >= 95) return { label: 'Thunderstorm', severe: true, rain: true };
    return { label: 'Cloudy', severe: false, rain: false };
  }

  function buildFallbackWeather(profile) {
    const nowH = new Date().getHours();
    const hourlyLabels = [];
    const hourlyTemp = [];
    const hourlyRain = [];
    for (let i = 0; i < 24; i++) {
      const h = (nowH + i) % 24;
      hourlyLabels.push(`${h}:00`);
      hourlyTemp.push(Number((26 + Math.sin((h - 8) / 3.8) * 5).toFixed(1)));
      hourlyRain.push(i >= 6 && i <= 11 ? 65 : 25);
    }
    const days = [];
    for (let i = 0; i < 5; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      days.push({
        day: i === 0 ? 'Today' : d.toLocaleDateString('en-IN', { weekday: 'short' }),
        code: i === 1 ? 63 : i === 3 ? 80 : 2,
        tMax: 31 - (i === 1 ? 2 : 0),
        tMin: 22,
        rainProb: i === 1 ? 72 : i === 3 ? 55 : 20,
      });
    }
    return {
      source: 'fallback',
      locationLabel: `${profile.districtName}, ${profile.stateName}`,
      current: { temp: 29.4, feelsLike: 31.2, humidity: 68, wind: 14.5, code: 2, rainProb: 65 },
      hourly: { labels: hourlyLabels, temp: hourlyTemp, rain: hourlyRain },
      daily: days,
    };
  }

  async function fetchWeatherForLocation() {
    const profile = getActiveTariffProfile();
    const { lat, lon } = profile.coords;
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=5`;

    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      const hourlyLabels = data.hourly.time.slice(0, 24).map((t) => t.slice(11, 16));
      const hourlyTemp = data.hourly.temperature_2m.slice(0, 24);
      const hourlyRain = data.hourly.precipitation_probability.slice(0, 24);
      const todayMaxRain = data.daily.precipitation_probability_max[0] ?? hourlyRain[0] ?? 0;

      const daily = data.daily.time.map((t, idx) => ({
        day: idx === 0 ? 'Today' : new Date(t).toLocaleDateString('en-IN', { weekday: 'short' }),
        code: data.daily.weather_code[idx],
        tMax: Math.round(data.daily.temperature_2m_max[idx]),
        tMin: Math.round(data.daily.temperature_2m_min[idx]),
        rainProb: data.daily.precipitation_probability_max[idx] ?? 0,
      }));

      state.weather = {
        source: 'live',
        locationLabel: `${profile.districtName}, ${profile.stateName}`,
        current: {
          temp: data.current.temperature_2m,
          feelsLike: data.current.apparent_temperature,
          humidity: data.current.relative_humidity_2m,
          wind: data.current.wind_speed_10m,
          code: data.current.weather_code,
          rainProb: todayMaxRain,
        },
        hourly: { labels: hourlyLabels, temp: hourlyTemp, rain: hourlyRain },
        daily,
      };
    } catch {
      state.weather = buildFallbackWeather(profile);
    }
    renderDashboardWeather();
    if (state.activeView === 'weather') renderWeatherView();
  }

  function renderDashboardWeather() {
    const wx = state.weather;
    const profile = getActiveTariffProfile();
    document.getElementById('dashWeatherLoc').textContent = `Forecast for ${profile.districtName}, ${profile.code}`;
    if (!wx) return;
    const cond = describeWmoCode(wx.current.code);
    const isLive = wx.source === 'live';
    const srcTag = document.getElementById('dashWeatherSourceTag');
    srcTag.textContent = isLive ? 'Live · Open-Meteo' : 'Sample Fallback';
    srcTag.className = isLive ? 'status-pill status-good' : 'status-pill status-warn';
    document.getElementById('dashWeatherTemp').textContent = `${wx.current.temp.toFixed(1)}°C`;
    document.getElementById('dashWeatherCond').textContent = cond.label;
    document.getElementById('dashWeatherRain').textContent = `Max rain chance: ${wx.current.rainProb}%`;
    document.getElementById('dashWeatherTip').textContent =
      cond.severe || wx.current.rainProb >= 60
        ? `Elevated rain risk (${wx.current.rainProb}%). Keep UPS charged, avoid unnecessary heavy loads during storms. (Advisory only — not a confirmed outage.)`
        : `Normal conditions forecast. Good window for daytime natural lighting and keeping cooling near 24–25°C.`;
  }

  // =========================================================================
  // Recommendations Engine
  // =========================================================================
  function buildRecommendations() {
    const bill = getBillMetrics();
    const rate = bill.effectiveRate;
    const totalW = Math.max(1, getTotalWatts());
    const topRoom = getTopRoomByLiveWatts();
    const bed = state.rooms.find((r) => r.id === 'bedroom');
    const kit = state.rooms.find((r) => r.id === 'kitchen');
    const liv = state.rooms.find((r) => r.id === 'living');
    const ac = bed.appliances.find((a) => a.id === 'bed_ac');
    const ind = kit.appliances.find((a) => a.id === 'kit_ind');
    const warm = kit.appliances.find((a) => a.id === 'kit_warm');
    const tv = liv.appliances.find((a) => a.id === 'liv_tv');

    const recs = [
      {
        id: 'rec_bed_ac', roomId: 'bedroom', roomLabel: 'Bedroom', impact: ac.on ? 'high' : 'low',
        title: ac.on ? 'Set Bedroom AC to 24–25°C & Use Timer' : 'Keep AC Filter Clean for Efficiency',
        body: ac.on
          ? `Bedroom is drawing ${formatWatts(bed.currentWatts)} (${Math.round((bed.currentWatts / totalW) * 100)}% of load) with Split AC active. Raising thermostat by 2°C with a ceiling fan trims compressor runtime.`
          : `Bedroom Split AC is currently toggled off in the demo. Regular filter cleaning and 24–25°C settings lower cooling demand.`,
        saveKwh: ac.on ? 38 : 18, saveInr: Math.round((ac.on ? 38 : 18) * rate),
      },
      {
        id: 'rec_kit_stagger', roomId: 'kitchen', roomLabel: 'Kitchen', impact: ind.on || warm.on ? 'high' : 'medium',
        title: ind.on ? 'Avoid Overlapping Induction & Heating Loads' : 'Use Covered Vessels & Batch Cooking',
        body: ind.on
          ? `Kitchen is drawing ${formatWatts(kit.currentWatts)} with Induction active. Flat-bottom covered cookware reduces cooking time and peak spike load.`
          : `Kitchen logged ${kit.todayKwh.toFixed(2)} kWh today (simulated). Using lids while heating and shutting exhaust fans promptly trims steady consumption.`,
        saveKwh: ind.on ? 28 : 16, saveInr: Math.round((ind.on ? 28 : 16) * rate),
      },
      {
        id: 'rec_kit_fridge', roomId: 'kitchen', roomLabel: 'Kitchen', impact: 'medium',
        title: 'Maintain Refrigerator Airflow & Seals',
        body: `The simulated refrigerator cycles continuously (~165 W). Keeping 3–4 inches rear clearance and 4°C / −18°C settings reduces compressor duty cycles.`,
        saveKwh: 14, saveInr: Math.round(14 * rate),
      },
      {
        id: 'rec_liv_standby', roomId: 'living', roomLabel: 'Living Room', impact: tv.on ? 'medium' : 'low',
        title: 'Cut Standby Draw in Living Room',
        body: `Living Room draws ${formatWatts(liv.currentWatts)} (${Math.round((liv.currentWatts / totalW) * 100)}% share). Switching off TVs and soundbars at the strip overnight removes phantom loads.`,
        saveKwh: 11, saveInr: Math.round(11 * rate),
      },
      {
        id: 'rec_liv_blfan', roomId: 'living', roomLabel: 'Living Room', impact: 'medium',
        title: 'Upgrade Heavy-Use Ceiling Fans to BLDC',
        body: `Two simulated fans (~110 W combined) run daily. Efficient BLDC fans (~28 W each) halve fan energy use over long Indian summers.`,
        saveKwh: 22, saveInr: Math.round(22 * rate),
      },
      {
        id: 'rec_bed_sleep', roomId: 'bedroom', roomLabel: 'Bedroom', impact: 'low',
        title: 'Unplug Idle Chargers & Enable Laptop Sleep',
        body: `Workstation electronics add steady baseline draw. Shorter sleep timers help shave overnight units automatically.`,
        saveKwh: 7, saveInr: Math.round(7 * rate),
      },
    ];

    if (topRoom.id !== 'bedroom') {
      recs.unshift({
        id: 'rec_top_dynamic', roomId: topRoom.id, roomLabel: topRoom.name, impact: 'high',
        title: `Review Peak Load in ${topRoom.name}`,
        body: `${topRoom.name} currently leads household consumption at ${formatWatts(topRoom.currentWatts)} (${Math.round((topRoom.currentWatts / totalW) * 100)}% share). Staggering heavy appliances reduces peak-hour slab impact.`,
        saveKwh: 24, saveInr: Math.round(24 * rate),
      });
    }

    if (bill.budgetPct >= 85) {
      recs.push({
        id: 'rec_budget_pace', roomId: topRoom.id, roomLabel: topRoom.name,
        impact: bill.budgetPct > 100 ? 'high' : 'medium',
        title: bill.budgetPct > 100 ? 'Projected Spend Exceeds Monthly Budget' : 'Preserve Budget Headroom This Cycle',
        body: `Using ${bill.profile.profileName} demo slabs, projected spend is ${formatINR(bill.projectedBill)} vs ${formatINR(state.settings.budget)} budget. Aim for ≤ ${bill.remainingAllowedKwhPerDay.toFixed(1)} kWh/day for the next ${bill.remainingDays} days.`,
        saveKwh: 20, saveInr: Math.round(20 * rate),
      });
    }

    const rank = { high: 0, medium: 1, low: 2 };
    recs.sort((a, b) => rank[a.impact] - rank[b.impact] || b.saveInr - a.saveInr);
    return recs;
  }

  // =========================================================================
  // Sample News & Updates Generator (Explicitly Illustrative)
  // =========================================================================
  function getNewsArticles() {
    const profile = getActiveTariffProfile();
    return [
      {
        id: 'n_state_portal', category: 'state', isState: true,
        tag: `${profile.stateName} · Sample`, date: 'Sample Update',
        title: `${profile.stateName} Domestic Consumer Portal & Billing Guide`,
        summary: `Illustrative card showing where ${profile.districtName} households can check official utility announcements, slab notices, and online service links directly from their state DISCOM.`,
        source: 'Illustrative Sample (Reference Link)', url: profile.portalUrl, linkLabel: `Visit ${profile.portalName} ↗`,
      },
      {
        id: 'n_smart_meter', category: 'smart-meter', isState: false,
        tag: 'Smart Meters · Sample', date: 'Sample Update',
        title: 'Understanding Smart Prepaid & Interval Electricity Meters',
        summary: 'A primer on how interval metering helps households inspect hourly load patterns, avoid estimated readings, and align high-wattage chores with off-peak hours.',
        source: 'Illustrative Sample (Reference Link)', url: 'https://powermin.gov.in', linkLabel: 'Ministry of Power Portal ↗',
      },
      {
        id: 'n_tod_tariff', category: 'tariff', isState: false,
        tag: 'Tariff Education · Sample', date: 'Sample Update',
        title: 'How Time-of-Day (ToD) Slots Can Influence Household Bills',
        summary: 'Conceptual guide explaining Off-Peak, Normal, and Peak pricing slots. WattSavvy demonstrates this using clearly labeled DEMO TARIFF DATA until live utility feeds are integrated.',
        source: 'Illustrative Sample (Reference Link)', url: 'https://cea.nic.in', linkLabel: 'CEA India Portal ↗',
      },
      {
        id: 'n_bee_star', category: 'schemes', isState: false,
        tag: 'Energy Savings · Sample', date: 'Sample Update',
        title: 'Choosing Star-Rated Appliances to Lower Cooling & Fan Loads',
        summary: 'Practical consumer guidance on checking Bureau of Energy Efficiency (BEE) labels when selecting air conditioners, refrigerators, and BLDC ceiling fans.',
        source: 'Illustrative Sample (Reference Link)', url: 'https://beeindia.gov.in', linkLabel: 'BEE India Portal ↗',
      },
      {
        id: 'n_rooftop_solar', category: 'schemes', isState: false,
        tag: 'Schemes & Solar · Sample', date: 'Sample Update',
        title: 'Exploring Rooftop Solar Information Resources for Homes',
        summary: 'Illustrative placeholder pointing homeowners to official renewable energy guidance portals for checking eligibility, guidelines, and net-metering rules.',
        source: 'Illustrative Sample (Reference Link)', url: 'https://mnre.gov.in', linkLabel: 'MNRE Portal ↗',
      },
      {
        id: 'n_state_monsoon', category: 'state', isState: true,
        tag: `${profile.districtName} · Sample`, date: 'Sample Update',
        title: `Seasonal Electrical Safety Tips for ${profile.districtName} Homes`,
        summary: 'Illustrative regional reminder on surge protection, earthing checks, and keeping inverter/UPS batteries healthy before heavy monsoon showers.',
        source: 'Illustrative Sample (Reference Link)', url: profile.portalUrl, linkLabel: 'Check Official Portal ↗',
      },
    ];
  }

  // =========================================================================
  // Navigation & Rendering Coordinator
  // =========================================================================
  function navigateTo(viewId, options = {}) {
    if (!VIEW_META[viewId]) viewId = 'dashboard';
    state.activeView = viewId;
    if (options.roomId && state.rooms.some((r) => r.id === options.roomId)) {
      state.selectedRoomId = options.roomId;
    }

    document.querySelectorAll('.view').forEach((sec) => sec.classList.toggle('active', sec.dataset.view === viewId));
    document.querySelectorAll('.sidebar-nav .nav-item').forEach((btn) => {
      const act = btn.dataset.nav === viewId;
      btn.classList.toggle('active', act);
      if (act) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    document.getElementById('pageTitle').textContent = VIEW_META[viewId].title;
    document.getElementById('pageSubtitle').textContent = VIEW_META[viewId].subtitle;
    if (window.location.hash !== `#${viewId}`) history.replaceState(null, '', `#${viewId}`);
    closeMobileMenu();
    renderActiveView();
    requestAnimationFrame(() => {
      Object.values(charts).forEach((c) => { if (c && typeof c.resize === 'function') c.resize(); });
    });
  }

  function openMobileMenu() {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebarBackdrop').classList.add('open');
    document.getElementById('mobileMenuBtn').setAttribute('aria-expanded', 'true');
  }
  function closeMobileMenu() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarBackdrop').classList.remove('open');
    document.getElementById('mobileMenuBtn').setAttribute('aria-expanded', 'false');
  }

  function updateSidebarMeta() {
    const pulse = document.getElementById('sidebarPulse');
    const txt = document.getElementById('sidebarSimText');
    pulse.classList.toggle('paused', !state.simRunning);
    txt.textContent = state.simRunning ? 'Simulation Active' : 'Simulation Paused';
    document.getElementById('lastUpdatedSidebar').textContent = formatTime(state.lastTickTime);
    document.getElementById('toggleSimBtn').setAttribute('aria-pressed', String(!state.simRunning));
    document.getElementById('simBtnLabel').textContent = state.simRunning ? 'Pause Demo' : 'Resume Demo';
    document.getElementById('simBtnIcon').innerHTML = state.simRunning
      ? '<rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect>'
      : '<polygon points="6 4 20 12 6 20 6 4"></polygon>';
  }

  function renderActiveView(forceChart = false) {
    updateSidebarMeta();
    const recs = buildRecommendations();
    document.getElementById('navRecCount').textContent = String(
      recs.filter((r) => !state.settings.appliedRecs.includes(r.id)).length
    );

    switch (state.activeView) {
      case 'dashboard': renderDashboard(recs); break;
      case 'rooms': renderRooms(); break;
      case 'analytics': renderAnalytics(forceChart); break;
      case 'bill': renderBillEstimator(); break;
      case 'recommendations': renderRecommendations(recs); break;
      case 'weather': renderWeatherView(); break;
      case 'news': renderNewsView(); break;
      case 'history': renderHistoryView(forceChart); break;
      case 'support': renderSupportView(); break;
      case 'profile': renderProfileView(); break;
    }
  }

  // =========================================================================
  // View 1: Dashboard + Continuously Visible Tariff Banner
  // =========================================================================
  function renderTariffBanner() {
    const profile = getActiveTariffProfile();
    const activeTod = getActiveTodSlot(profile);
    document.getElementById('bannerRegionText').textContent = `${profile.stateName} · ${profile.districtName}`;
    document.getElementById('bannerProviderText').textContent = profile.providerLabel;
    document.getElementById('bannerActiveTodText').textContent = `Active Slot: ${activeTod.name} (${formatINR(activeTod.rate, 2)}/kWh)`;

    document.getElementById('bannerTodStrip').innerHTML = profile.tod.map((slot) => {
      const isActive = slot.id === activeTod.id;
      return `
        <div class="tod-slot-card ${isActive ? 'active-slot' : ''}">
          <div class="tod-slot-meta">
            <strong>${slot.name} ${isActive ? '· Now' : ''}</strong>
            <span>${slot.window}</span>
          </div>
          <div class="tod-slot-rate">${formatINR(slot.rate, 2)}/kWh</div>
        </div>
      `;
    }).join('');

    document.getElementById('bannerSlabGrid').innerHTML = profile.slabs.map((slab) => `
      <div class="slab-pill-card">
        <span>${slab.label}</span>
        <strong>${slab.rate === 0 ? 'Free (Demo)' : `${formatINR(slab.rate, 2)} / unit`}</strong>
      </div>
    `).join('');

    document.getElementById('tariffExpandPanel').hidden = !state.tariffDetailsOpen;
    document.getElementById('toggleTariffDetailsBtn').setAttribute('aria-expanded', String(state.tariffDetailsOpen));
    document.getElementById('toggleTariffDetailsBtn').textContent = state.tariffDetailsOpen ? 'Hide Slabs & ToD' : 'Show Slabs & ToD';
  }

  function renderDashboard(recs) {
    renderTariffBanner();
    const totalW = getTotalWatts();
    const todayKwh = getTodayTotalKwh();
    const bill = getBillMetrics();
    const topRoom = getTopRoomByLiveWatts();
    const topShare = totalW > 0 ? Math.round((topRoom.currentWatts / totalW) * 100) : 0;

    document.getElementById('dashTopRoomName').textContent = topRoom.name;
    document.getElementById('dashTopRoomWatts').textContent = formatWatts(topRoom.currentWatts);
    document.getElementById('dashTopRoomShare').textContent = `${topShare}%`;
    document.getElementById('dashTopRoomKwh').textContent = `${topRoom.todayKwh.toFixed(2)} kWh`;

    document.getElementById('kpiTotalWatts').textContent = formatWatts(totalW);
    const loadPill = document.getElementById('kpiLoadStatus');
    if (totalW >= 2800) { loadPill.textContent = 'High Load'; loadPill.className = 'status-pill status-danger'; }
    else if (totalW >= 1800) { loadPill.textContent = 'Moderate'; loadPill.className = 'status-pill status-warn'; }
    else { loadPill.textContent = 'Low Load'; loadPill.className = 'status-pill status-good'; }

    const diffW = Math.round(totalW - state.prevTotalWatts);
    const deltaEl = document.getElementById('kpiPowerDelta');
    deltaEl.textContent = diffW > 0 ? `+${diffW} W vs prev tick` : diffW < 0 ? `${diffW} W vs prev tick` : 'Steady vs prev tick';
    deltaEl.className = `kpi-delta tabular ${diffW > 0 ? 'up' : diffW < 0 ? 'down' : ''}`;

    document.getElementById('kpiTodayKwh').textContent = `${todayKwh.toFixed(2)} kWh`;
    document.getElementById('kpiDailyTarget').textContent = `Target: ${bill.dailyTargetKwh.toFixed(1)} kWh/day`;
    document.getElementById('kpiTodayCost').textContent = `≈ ${formatINR(todayKwh * bill.effectiveRate, 2)} today`;

    document.getElementById('kpiEstBill').textContent = formatINR(bill.projectedBill);
    document.getElementById('kpiProjKwh').textContent = `Projected: ${Math.round(bill.projectedKwh)} kWh/mo`;
    document.getElementById('kpiTariffTag').textContent = `Slab avg ${formatINR(bill.effectiveRate, 2)}/kWh`;

    document.getElementById('kpiBudgetVal').textContent = formatINR(state.settings.budget);
    const bar = document.getElementById('kpiBudgetBar');
    const clampedPct = Math.min(100, Math.max(0, bill.budgetPct));
    bar.style.width = `${clampedPct.toFixed(1)}%`;
    bar.className = 'progress-fill' + (bill.budgetPct > 100 ? ' danger' : bill.budgetPct >= 80 ? ' warn' : '');
    document.getElementById('kpiBudgetBarWrap').setAttribute('aria-valuenow', String(Math.round(clampedPct)));
    document.getElementById('kpiBudgetPct').textContent = `${Math.round(bill.budgetPct)}% projected`;
    document.getElementById('kpiBudgetRemain').textContent = bill.remainingBudget >= 0
      ? `${formatINR(bill.remainingBudget)} left` : `${formatINR(Math.abs(bill.remainingBudget))} over`;

    const listEl = document.getElementById('dashRoomsList');
    listEl.innerHTML = state.rooms.map((room) => {
      const share = totalW > 0 ? Math.round((room.currentWatts / totalW) * 100) : 0;
      const isTop = room.id === topRoom.id;
      return `
        <button type="button" class="dash-room-item" data-jump-room="${room.id}">
          <div class="dash-room-top">
            <div class="room-title-row">
              <span class="room-dot" style="background:${room.color};"></span>
              <span class="room-name">${room.name}</span>
              ${isTop ? '<span class="status-pill status-peak">Highest</span>' : ''}
            </div>
            <span class="room-watts tabular">${formatWatts(room.currentWatts)}</span>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${share}%; background:${room.color};"></div></div>
          <div class="dash-room-meta">
            <span class="tabular">${room.todayKwh.toFixed(2)} kWh today</span>
            <span class="tabular">${share}% of household</span>
          </div>
        </button>`;
    }).join('');
    listEl.querySelectorAll('[data-jump-room]').forEach((b) => b.addEventListener('click', () => navigateTo('rooms', { roomId: b.dataset.jumpRoom })));

    const activeRecs = recs.filter((r) => !state.settings.appliedRecs.includes(r.id));
    document.getElementById('dashMiniRecs').innerHTML = (activeRecs.length ? activeRecs : recs).slice(0, 2).map((r) => `
      <div class="mini-rec-item">
        <div><h3>${r.title}</h3><p>${r.roomLabel} · Est. ${r.saveKwh} kWh/mo saved</p></div>
        <span class="mini-rec-save tabular">Save ~${formatINR(r.saveInr)}/mo</span>
      </div>`).join('');

    renderDashboardWeather();
    renderDashChart();
  }

  function renderDashChart() {
    const canvas = document.getElementById('dashHistoryChart');
    if (!canvas || typeof Chart === 'undefined') return;
    const isLive = state.dashChartMode === 'live';
    document.getElementById('dashChartSubtitle').textContent = isLive
      ? 'Simulated rolling household power readings (Watts)' : 'Simulated hourly total energy consumption today (kWh)';
    const labels = isLive ? state.timeLabels : ANALYTICS_DATA.daily.labels;
    const values = isLive ? state.totalHistoryWatts : ANALYTICS_DATA.daily.labels.map((_, i) =>
      Number((ANALYTICS_DATA.daily.bedroom[i] + ANALYTICS_DATA.daily.kitchen[i] + ANALYTICS_DATA.daily.living[i]).toFixed(2)));
    const type = isLive ? 'line' : 'bar';
    if (!charts.dash || charts.dash.config.type !== type) {
      if (charts.dash) charts.dash.destroy();
      charts.dash = new Chart(canvas.getContext('2d'), {
        type,
        data: {
          labels,
          datasets: [{
            label: isLive ? 'Total Power (W)' : 'Hourly Usage (kWh)', data: values,
            borderColor: '#059669', backgroundColor: isLive ? 'rgba(16, 185, 129, 0.16)' : 'rgba(5, 150, 105, 0.85)',
            borderWidth: isLive ? 2.4 : 0, borderRadius: isLive ? 0 : 6, fill: isLive, tension: 0.35, pointRadius: isLive ? 2.5 : 0,
          }],
        },
        options: {
          responsive: true, maintainAspectRatio: false, animation: { duration: isLive ? 220 : 350 },
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { display: false },
            tooltip: { backgroundColor: '#064e3b', padding: 10, cornerRadius: 8, callbacks: { label: (c) => isLive ? ` ${Math.round(c.parsed.y)} W` : ` ${c.parsed.y.toFixed(2)} kWh` } },
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: '#567364', font: { size: 11 }, maxTicksLimit: 8 } },
            y: { beginAtZero: true, grid: { color: '#e6f2ea' }, ticks: { color: '#567364', font: { size: 11 }, callback: (v) => isLive ? `${v} W` : `${v} kWh` } },
          },
        },
      });
    } else {
      charts.dash.data.labels = labels;
      charts.dash.data.datasets[0].data = values;
      charts.dash.update('none');
    }
  }

  // =========================================================================
  // View 2: Room Monitoring
  // =========================================================================
  function renderRooms() {
    const bill = getBillMetrics();
    const totalW = Math.max(1, getTotalWatts());
    const topRoom = getTopRoomByLiveWatts();
    const grid = document.getElementById('roomSelectorGrid');

    grid.innerHTML = state.rooms.map((room) => {
      const share = Math.round((room.currentWatts / totalW) * 100);
      const isSelected = room.id === state.selectedRoomId;
      const isTop = room.id === topRoom.id;
      const estMo = (getRoomMtdKwh(room) / state.settings.cycleDay) * 30 * bill.effectiveRate;
      const activeApps = room.appliances.filter((a) => a.on).length;
      return `
        <button type="button" class="room-select-card ${isSelected ? 'active' : ''}" data-select-room="${room.id}">
          <div class="room-card-head">
            <div class="room-card-id">
              <span class="room-icon-box">${ROOM_ICONS[room.id]}</span>
              <div><h3 class="room-card-name">${room.name}</h3><span class="room-card-sub">${room.circuitLabel} · ${activeApps} active</span></div>
            </div>
            ${isTop ? '<span class="status-pill status-peak">Highest Load</span>' : `<span class="subtle-tag tabular">${share}% share</span>`}
          </div>
          <div class="room-card-power tabular">${formatWatts(room.currentWatts)}</div>
          <div class="progress-track"><div class="progress-fill" style="width:${share}%; background:${room.color};"></div></div>
          <div class="room-card-stats">
            <div class="room-stat-mini"><span>Today</span><strong class="tabular">${room.todayKwh.toFixed(2)} kWh</strong></div>
            <div class="room-stat-mini"><span>Share</span><strong class="tabular">${share}%</strong></div>
            <div class="room-stat-mini"><span>Est. / Mo</span><strong class="tabular">${formatINR(estMo)}</strong></div>
          </div>
        </button>`;
    }).join('');
    grid.querySelectorAll('[data-select-room]').forEach((b) => b.addEventListener('click', () => { state.selectedRoomId = b.dataset.selectRoom; renderRooms(); }));

    const room = state.rooms.find((r) => r.id === state.selectedRoomId) || state.rooms[0];
    document.getElementById('selectedRoomTitle').textContent = room.name;
    document.getElementById('selectedRoomCircuit').textContent = room.circuitLabel;
    document.getElementById('selectedRoomPeakBadge').hidden = room.id !== topRoom.id;
    document.getElementById('detailPower').textContent = formatWatts(room.currentWatts);
    document.getElementById('detailTodayKwh').textContent = `${room.todayKwh.toFixed(2)} kWh`;
    document.getElementById('detailShare').textContent = `${Math.round((room.currentWatts / totalW) * 100)}%`;
    document.getElementById('detailEstCost').textContent = formatINR((getRoomMtdKwh(room) / state.settings.cycleDay) * 30 * bill.effectiveRate);
    document.getElementById('detailPeakW').textContent = formatWatts(room.peakWatts);

    const appList = document.getElementById('applianceList');
    appList.innerHTML = room.appliances.map((app) => `
      <div class="appliance-row ${app.on ? 'on' : ''}">
        <div class="appliance-info"><strong>${app.name}</strong><span class="tabular">${app.on ? `Simulated load: ~${app.ratedW} W` : 'Off (standby ~1.5 W)'}</span></div>
        <label class="switch" aria-label="Toggle ${app.name}"><input type="checkbox" data-toggle-app="${app.id}" ${app.on ? 'checked' : ''}><span class="slider"></span></label>
      </div>`).join('');
    appList.querySelectorAll('[data-toggle-app]').forEach((chk) => chk.addEventListener('change', () => {
      const app = room.appliances.find((a) => a.id === chk.dataset.toggleApp);
      if (!app) return;
      app.on = chk.checked;
      state.prevTotalWatts = getTotalWatts();
      room.currentWatts = computeRoomTargetWatts(room, false);
      if (room.currentWatts > room.peakWatts) room.peakWatts = room.currentWatts;
      room.historyWatts[room.historyWatts.length - 1] = room.currentWatts;
      state.totalHistoryWatts[state.totalHistoryWatts.length - 1] = getTotalWatts();
      showToast(`${app.name} turned ${app.on ? 'ON' : 'OFF'} (simulated)`);
      renderActiveView();
    }));

    document.getElementById('roomCompareSummary').textContent = `${formatWatts(totalW)} total`;
    document.getElementById('roomShareStackedBar').innerHTML = state.rooms.map((r) =>
      `<div class="stacked-seg" style="width:${((r.currentWatts / totalW) * 100).toFixed(1)}%; background:${r.color};"></div>`).join('');
    document.getElementById('roomShareLegend').innerHTML = state.rooms.map((r) =>
      `<span class="legend-item"><span class="room-dot" style="background:${r.color};"></span>${r.name} ${Math.round((r.currentWatts / totalW) * 100)}%</span>`).join('');

    renderRoomDetailChart(room);
  }

  function renderRoomDetailChart(room) {
    const canvas = document.getElementById('roomDetailChart');
    if (!canvas || typeof Chart === 'undefined') return;
    const isLive = state.roomChartRange === 'live';
    const is7d = state.roomChartRange === '7d';
    const labels = isLive ? state.timeLabels : is7d ? ANALYTICS_DATA.weekly.labels : ANALYTICS_DATA.daily.labels;
    const data = isLive ? room.historyWatts : is7d ? ANALYTICS_DATA.weekly[room.id] : ANALYTICS_DATA.daily[room.id];
    document.getElementById('selectedRoomSubtitle').textContent = isLive
      ? `Simulated live wattage stream for ${room.name}` : is7d ? `Simulated 7-day totals for ${room.name} (kWh)` : `Simulated hourly consumption for ${room.name} (kWh)`;
    const type = is7d ? 'bar' : 'line';
    if (charts.room && charts.room.config.type !== type) { charts.room.destroy(); charts.room = null; }
    if (!charts.room) {
      charts.room = new Chart(canvas.getContext('2d'), {
        type,
        data: { labels, datasets: [{ label: room.name, data, borderColor: room.color, backgroundColor: is7d ? room.color : `${room.color}22`, borderWidth: is7d ? 0 : 2.4, borderRadius: is7d ? 7 : 0, fill: !is7d, tension: 0.35, pointRadius: is7d ? 0 : 2.5 }] },
        options: {
          responsive: true, maintainAspectRatio: false, animation: { duration: isLive ? 200 : 300 },
          plugins: { legend: { display: false }, tooltip: { backgroundColor: '#064e3b', padding: 10, cornerRadius: 8, callbacks: { label: (i) => isLive ? ` ${Math.round(i.parsed.y)} W` : ` ${i.parsed.y.toFixed(2)} kWh` } } },
          scales: { x: { grid: { display: false }, ticks: { color: '#567364', font: { size: 11 }, maxTicksLimit: 8 } }, y: { beginAtZero: true, grid: { color: '#e6f2ea' }, ticks: { color: '#567364', font: { size: 11 }, callback: (v) => isLive ? `${v} W` : `${v} kWh` } } },
        },
      });
    } else {
      charts.room.data.labels = labels;
      charts.room.data.datasets[0].data = data;
      charts.room.data.datasets[0].borderColor = room.color;
      charts.room.data.datasets[0].backgroundColor = is7d ? room.color : `${room.color}22`;
      charts.room.options.scales.y.ticks.callback = (v) => isLive ? `${v} W` : `${v} kWh`;
      charts.room.options.plugins.tooltip.callbacks.label = (i) => isLive ? ` ${Math.round(i.parsed.y)} W` : ` ${i.parsed.y.toFixed(2)} kWh`;
      charts.room.update(isLive ? 'none' : undefined);
    }
  }

  // =========================================================================
  // View 3: Energy Analytics
  // =========================================================================
  function renderAnalytics(forceRebuild = false) {
    const period = state.analyticsPeriod;
    const ds = ANALYTICS_DATA[period];
    const bill = getBillMetrics();
    const rate = bill.effectiveRate;
    const sum = (a) => a.reduce((x, y) => x + y, 0);
    const totals = { bedroom: sum(ds.bedroom), kitchen: sum(ds.kitchen), living: sum(ds.living) };
    const combined = ds.labels.map((_, i) => Number((ds.bedroom[i] + ds.kitchen[i] + ds.living[i]).toFixed(2)));
    const grandTotal = sum(combined);
    let peakVal = -1; let peakIdx = 0;
    combined.forEach((v, i) => { if (v > peakVal) { peakVal = v; peakIdx = i; } });

    document.getElementById('anTotalLabel').textContent = ds.totalLabel;
    document.getElementById('anTotalKwh').textContent = `${grandTotal.toFixed(1)} kWh`;
    document.getElementById('anAvgLabel').textContent = ds.avgLabel;
    document.getElementById('anAvgKwh').textContent = `${(grandTotal / ds.labels.length).toFixed(2)} kWh`;
    document.getElementById('anPeakKwh').textContent = `${peakVal.toFixed(2)} kWh`;
    document.getElementById('anPeakTime').textContent = `Occurred at ${ds.labels[peakIdx]}`;
    document.getElementById('anEstCost').textContent = formatINR(grandTotal * rate);
    document.getElementById('anTariffNote').textContent = `Avg ${formatINR(rate, 2)}/kWh (demo)`;
    document.getElementById('analyticsChartTitle').textContent = ds.title;
    document.getElementById('analyticsChartSubtitle').textContent = ds.subtitle;

    document.getElementById('analyticsRoomTable').innerHTML = state.rooms.map((r) => {
      const kwh = totals[r.id];
      return `<div class="breakdown-row"><div class="room-title-row"><span class="room-dot" style="background:${r.color};"></span><strong>${r.name}</strong></div><div class="breakdown-right"><strong>${kwh.toFixed(1)} kWh (${Math.round((kwh / grandTotal) * 100)}%)</strong><span>${formatINR(kwh * rate)} est.</span></div></div>`;
    }).join('');

    const activeAnomaly = SAMPLE_ANOMALIES.find((a) => a.id === state.highlightedAnomalyId && a.period === period);
    document.getElementById('clearAnomalyBtn').hidden = !activeAnomaly;

    const anomalyGrid = document.getElementById('anomalyGrid');
    anomalyGrid.innerHTML = SAMPLE_ANOMALIES.map((a) => {
      const sel = a.id === state.highlightedAnomalyId;
      return `
        <article class="anomaly-card ${sel ? 'selected' : ''}">
          <div class="anomaly-head"><span class="subtle-tag">${a.roomLabel} · ${a.windowLabel}</span><span class="status-pill ${a.severity === 'High' ? 'status-danger' : 'status-warn'}">${a.severity}</span></div>
          <h3 class="anomaly-title">${a.title}</h3>
          <p class="anomaly-desc">${a.desc}</p>
          <div class="anomaly-meta"><span class="tabular">+${a.extraKwh.toFixed(2)} kWh (≈ ${formatINR(a.extraKwh * rate)})</span><button type="button" class="link-btn" data-highlight-anomaly="${a.id}">${sel ? 'Highlighted' : 'Highlight →'}</button></div>
        </article>`;
    }).join('');
    anomalyGrid.querySelectorAll('[data-highlight-anomaly]').forEach((b) => b.addEventListener('click', () => {
      const t = SAMPLE_ANOMALIES.find((x) => x.id === b.dataset.highlightAnomaly);
      if (!t) return;
      state.highlightedAnomalyId = t.id;
      if (state.analyticsPeriod !== t.period) {
        state.analyticsPeriod = t.period;
        document.querySelectorAll('[data-analytics-period]').forEach((pb) => { pb.classList.toggle('active', pb.dataset.analyticsPeriod === t.period); });
      }
      renderAnalytics(true);
      document.getElementById('analyticsMainChart').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }));

    if (typeof Chart === 'undefined') return;
    const nextSig = `${period}|${state.analyticsMode}|${activeAnomaly ? activeAnomaly.id : 'none'}`;
    if (forceRebuild || !charts.analyticsMain || analyticsChartSig !== nextSig) {
      if (charts.analyticsMain) charts.analyticsMain.destroy();
      analyticsChartSig = nextSig;
      const highlightSet = new Set(activeAnomaly ? activeAnomaly.indices : []);
      let type = 'bar'; let datasets = [];
      if (state.analyticsMode === 'stacked') {
        datasets = state.rooms.map((r) => ({
          label: r.name, data: ds[r.id], borderRadius: 4, stack: 'total',
          backgroundColor: ds.labels.map((_, i) => !activeAnomaly ? r.color : (highlightSet.has(i) && r.id === activeAnomaly.roomId ? '#d97706' : (highlightSet.has(i) ? r.color : `${r.color}44`))),
        }));
      } else if (state.analyticsMode === 'compare') {
        type = 'line';
        datasets = state.rooms.map((r) => ({
          label: r.name, data: ds[r.id], borderColor: r.color, borderWidth: 2.3, tension: 0.35, fill: false,
          pointRadius: ds.labels.map((_, i) => activeAnomaly && highlightSet.has(i) && r.id === activeAnomaly.roomId ? 7 : 2.5),
          pointBackgroundColor: ds.labels.map((_, i) => activeAnomaly && highlightSet.has(i) && r.id === activeAnomaly.roomId ? '#d97706' : r.color),
        }));
      } else {
        type = 'line';
        datasets = [{ label: 'Total (kWh)', data: combined, borderColor: '#059669', backgroundColor: 'rgba(16,185,129,0.16)', borderWidth: 2.5, tension: 0.35, fill: true, pointRadius: ds.labels.map((_, i) => activeAnomaly && highlightSet.has(i) ? 7 : 3), pointBackgroundColor: ds.labels.map((_, i) => activeAnomaly && highlightSet.has(i) ? '#d97706' : '#059669') }];
      }
      charts.analyticsMain = new Chart(document.getElementById('analyticsMainChart').getContext('2d'), {
        type, data: { labels: ds.labels, datasets },
        options: {
          responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
          plugins: { legend: { position: 'top', align: 'end', labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true, color: '#314d3f' } }, tooltip: { backgroundColor: '#064e3b', padding: 10, cornerRadius: 8, callbacks: { label: (c) => ` ${c.dataset.label}: ${c.parsed.y.toFixed(2)} kWh` } } },
          scales: { x: { stacked: state.analyticsMode === 'stacked', grid: { display: false }, ticks: { color: '#567364', maxTicksLimit: 12 } }, y: { stacked: state.analyticsMode === 'stacked', beginAtZero: true, grid: { color: '#e6f2ea' }, ticks: { color: '#567364', callback: (v) => `${v} kWh` } } },
        },
      });
    }

    const donutVals = state.rooms.map((r) => Number(totals[r.id].toFixed(2)));
    if (!charts.analyticsDonut) {
      charts.analyticsDonut = new Chart(document.getElementById('analyticsDonutChart').getContext('2d'), {
        type: 'doughnut',
        data: { labels: state.rooms.map((r) => r.name), datasets: [{ data: donutVals, backgroundColor: state.rooms.map((r) => r.color), borderWidth: 2, borderColor: '#fff' }] },
        options: { responsive: true, maintainAspectRatio: false, cutout: '66%', plugins: { legend: { display: false }, tooltip: { backgroundColor: '#064e3b', callbacks: { label: (i) => ` ${i.label}: ${i.parsed.toFixed(1)} kWh` } } } },
      });
    } else {
      charts.analyticsDonut.data.datasets[0].data = donutVals;
      charts.analyticsDonut.update();
    }
  }

  // =========================================================================
  // View 4: Bill Estimator (AUTOMATIC REGIONAL DEMO SLABS — No Manual Tariff)
  // =========================================================================
  function renderBillEstimator() {
    const s = state.settings;
    const b = getBillMetrics();
    const activeTod = getActiveTodSlot(b.profile);

    const budgetInput = document.getElementById('budgetInput');
    if (document.activeElement !== budgetInput) budgetInput.value = s.budget;
    document.getElementById('budgetSlider').value = Math.min(15000, Math.max(500, s.budget));
    document.getElementById('budgetSliderLabel').textContent = formatINR(s.budget);
    document.querySelectorAll('[data-budget-preset]').forEach((btn) => btn.classList.toggle('active', Number(btn.dataset.budgetPreset) === s.budget));

    document.getElementById('billTariffProfileTitle').textContent = `${b.profile.stateName} — ${b.profile.districtName}`;
    document.getElementById('billEffectiveRate').textContent = `${formatINR(b.effectiveRate, 2)} / kWh`;
    document.getElementById('billCurrentTodSlot').textContent = `${activeTod.name} (${formatINR(activeTod.rate, 2)}/kWh)`;
    document.getElementById('cycleDaySlider').value = s.cycleDay;
    document.getElementById('cycleDayLabel').textContent = `Day ${s.cycleDay} of 30`;
    document.getElementById('fixedChargeToggle').checked = s.includeFixedCharge;
    document.getElementById('fixedChargeDesc').textContent = `Adds ${formatINR(b.profile.fixedFee)}/month illustrative baseline fee`;

    document.getElementById('billProjectedValue').textContent = formatINR(b.projectedBill);
    document.getElementById('billProjectedSub').textContent =
      `${Math.round(b.projectedKwh)} kWh projected across 30 days` + (s.includeFixedCharge ? ` (incl. ${formatINR(b.profile.fixedFee)} fixed fee)` : '');

    const badge = document.getElementById('billBudgetBadge');
    const fill = document.getElementById('billProgressFill');
    const guidance = document.getElementById('billGuidanceBox');
    fill.style.width = `${Math.min(100, Math.max(0, b.budgetPct)).toFixed(1)}%`;
    document.getElementById('billProgressWrap').setAttribute('aria-valuenow', String(Math.round(Math.min(100, b.budgetPct))));

    if (b.budgetPct > 100) {
      badge.textContent = 'Over Budget'; badge.className = 'status-pill status-danger'; fill.className = 'progress-fill danger'; guidance.className = 'guidance-callout danger';
      guidance.innerHTML = `Projected spend exceeds <strong>${formatINR(s.budget)}</strong> by <strong>${formatINR(Math.abs(b.remainingBudget))}</strong>. Aim near <strong>${b.remainingAllowedKwhPerDay.toFixed(1)} kWh/day</strong> for the remaining ${b.remainingDays} days.`;
    } else if (b.budgetPct >= 80) {
      badge.textContent = 'Approaching Budget'; badge.className = 'status-pill status-warn'; fill.className = 'progress-fill warn'; guidance.className = 'guidance-callout warn';
      guidance.innerHTML = `Tracking close to budget (${Math.round(b.budgetPct)}%). Keep daily demand under <strong>${b.remainingAllowedKwhPerDay.toFixed(1)} kWh/day</strong> to finish under <strong>${formatINR(s.budget)}</strong>.`;
    } else {
      badge.textContent = 'Within Budget'; badge.className = 'status-pill status-good'; fill.className = 'progress-fill'; guidance.className = 'guidance-callout';
      guidance.innerHTML = `Great pacing! Leaving <strong>${formatINR(b.remainingBudget)}</strong> in headroom below your monthly budget under <strong>${b.profile.profileName}</strong> slabs.`;
    }

    document.getElementById('billPctText').textContent = `${Math.round(b.budgetPct)}% of ${formatINR(s.budget)} budget`;
    document.getElementById('billDeltaText').textContent = b.remainingBudget >= 0 ? `${formatINR(b.remainingBudget)} remaining` : `${formatINR(Math.abs(b.remainingBudget))} over budget`;
    document.getElementById('billMtdCost').textContent = formatINR(b.mtdCost);
    document.getElementById('billAvgDailyCost').textContent = `${formatINR(b.avgDailyCost)}/day`;
    document.getElementById('billAllowedKwh').textContent = `${b.dailyTargetKwh.toFixed(1)} kWh/day`;

    document.getElementById('billSlabBreakdownBody').innerHTML = b.slabBreakdown.map((row) => `
      <tr>
        <td><strong>${row.label}</strong></td>
        <td class="num">${row.used.toFixed(1)} kWh</td>
        <td class="num">${row.rate === 0 ? 'Free' : formatINR(row.rate, 2)}</td>
        <td class="num"><strong>${formatINR(row.charge, 2)}</strong></td>
      </tr>`).join('');

    document.getElementById('billRoomTableBody').innerHTML = state.rooms.map((room) => {
      const mtd = getRoomMtdKwh(room);
      const proj = (mtd / s.cycleDay) * 30;
      const share = b.projectedKwh > 0 ? proj / b.projectedKwh : 0;
      return `<tr><td><div class="room-title-row"><span class="room-dot" style="background:${room.color};"></span><strong>${room.name}</strong></div></td><td class="num">${mtd.toFixed(1)}</td><td class="num">${proj.toFixed(1)} kWh</td><td class="num">${Math.round(share * 100)}%</td><td class="num"><strong>${formatINR(share * (b.projectedBill - b.fixedFee))}</strong></td></tr>`;
    }).join('');

    if (typeof Chart !== 'undefined') {
      const data = [Math.round(b.mtdCost), Math.round(b.projectedBill), Math.round(s.budget)];
      const colors = ['#0284c7', b.budgetPct > 100 ? '#dc2626' : b.budgetPct >= 80 ? '#d97706' : '#059669', '#64748b'];
      if (!charts.bill) {
        charts.bill = new Chart(document.getElementById('billComparisonChart').getContext('2d'), {
          type: 'bar', data: { labels: ['Accrued MTD', 'Projected Month', 'Monthly Budget'], datasets: [{ data, backgroundColor: colors, borderRadius: 7, barThickness: 26 }] },
          options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { backgroundColor: '#064e3b', callbacks: { label: (i) => ` ${formatINR(i.parsed.x)}` } } }, scales: { x: { beginAtZero: true, grid: { color: '#e6f2ea' }, ticks: { color: '#567364', callback: (v) => `₹${Number(v).toLocaleString('en-IN')}` } }, y: { grid: { display: false }, ticks: { color: '#0b1f16', font: { weight: '600' } } } } },
        });
      } else {
        charts.bill.data.datasets[0].data = data;
        charts.bill.data.datasets[0].backgroundColor = colors;
        charts.bill.update();
      }
    }
  }

  // =========================================================================
  // View 5: Smart Recommendations
  // =========================================================================
  function renderRecommendations(recs) {
    const bill = getBillMetrics();
    const topRoom = getTopRoomByLiveWatts();
    const totalW = Math.max(1, getTotalWatts());
    document.getElementById('recTopRoomName').textContent = topRoom.name;
    document.getElementById('recTopRoomDesc').textContent = `Accounts for ${Math.round((topRoom.currentWatts / totalW) * 100)}% of simulated household demand.`;
    document.getElementById('recTopRoomWatts').textContent = formatWatts(topRoom.currentWatts);
    document.getElementById('recTopRoomKwh').textContent = `${topRoom.todayKwh.toFixed(2)} kWh`;
    document.getElementById('recTopRoomBill').textContent = formatINR((getRoomMtdKwh(topRoom) / state.settings.cycleDay) * 30 * bill.effectiveRate);

    const potInr = recs.reduce((s, r) => s + r.saveInr, 0);
    const potKwh = recs.reduce((s, r) => s + r.saveKwh, 0);
    const applied = recs.filter((r) => state.settings.appliedRecs.includes(r.id));
    const appInr = applied.reduce((s, r) => s + r.saveInr, 0);
    document.getElementById('recPotentialTotal').textContent = `${formatINR(potInr)} / mo`;
    document.getElementById('recPotentialKwh').textContent = `Up to ${potKwh} kWh/month in estimated prototype savings`;
    document.getElementById('recAppliedBar').style.width = `${potInr > 0 ? (appInr / potInr) * 100 : 0}%`;
    document.getElementById('recAppliedSummary').textContent = `${applied.length} of ${recs.length} applied`;
    document.getElementById('recAppliedSavings').textContent = `${formatINR(appInr)}/mo tracked`;

    const f = state.recFilter;
    const filtered = recs.filter((r) => f === 'all' ? true : f === 'high' ? r.impact === 'high' : f === 'applied' ? state.settings.appliedRecs.includes(r.id) : r.roomId === f);
    const grid = document.getElementById('recCardsGrid');
    if (!filtered.length) { grid.innerHTML = `<div class="rec-empty">No recommendations match this filter. Try switching to <strong>All</strong>.</div>`; return; }
    grid.innerHTML = filtered.map((rec) => {
      const isApp = state.settings.appliedRecs.includes(rec.id);
      const cls = rec.impact === 'high' ? 'status-danger' : rec.impact === 'medium' ? 'status-warn' : 'status-good';
      return `
        <article class="card rec-card ${isApp ? 'applied' : ''}">
          <div class="rec-card-top"><div class="rec-tags"><span class="status-pill ${cls}">${rec.impact.toUpperCase()}</span><span class="subtle-tag">${rec.roomLabel}</span></div><span class="rec-saving-pill tabular">Save ~${formatINR(rec.saveInr)}/mo</span></div>
          <h3 class="rec-card-title">${rec.title}</h3>
          <p class="rec-card-body">${rec.body}</p>
          <div class="rec-card-foot"><span class="rec-kwh-note">Est. ${rec.saveKwh} kWh/mo saved</span><button type="button" class="btn btn-sm ${isApp ? 'btn-secondary' : 'btn-primary'}" data-toggle-rec="${rec.id}">${isApp ? '✓ Applied (Undo)' : 'Mark as Applied'}</button></div>
        </article>`;
    }).join('');
    grid.querySelectorAll('[data-toggle-rec]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.toggleRec;
      const idx = state.settings.appliedRecs.indexOf(id);
      if (idx >= 0) state.settings.appliedRecs.splice(idx, 1); else state.settings.appliedRecs.push(id);
      saveSettings();
      renderActiveView();
    }));
  }

  // =========================================================================
  // View 6: Weather & Alerts (Open-Meteo + UPS Tips + WhatsApp Preview)
  // =========================================================================
  function renderWeatherView() {
    const profile = getActiveTariffProfile();
    const wx = state.weather || buildFallbackWeather(profile);
    const cond = describeWmoCode(wx.current.code);
    const isLive = wx.source === 'live';
    const highRain = wx.current.rainProb >= 60 || cond.rain;
    const isSevere = cond.severe || wx.current.rainProb >= 80 || wx.current.wind >= 35;

    const srcBadge = document.getElementById('weatherDataSourceBadge');
    srcBadge.textContent = isLive ? 'LIVE API · Open-Meteo' : 'SAMPLE FALLBACK WEATHER (Offline)';
    srcBadge.className = isLive ? 'status-pill status-good' : 'status-pill status-warn';
    document.getElementById('weatherLocationBadge').textContent = `${profile.districtName}, ${profile.stateName}`;

    const banner = document.getElementById('weatherAdvisoryBanner');
    banner.className = 'weather-advisory-banner' + (isSevere ? ' severe' : highRain ? ' warn' : '');
    document.getElementById('weatherAdvisoryTitle').textContent = isSevere
      ? `Severe Weather / Heavy Rain Risk in ${profile.districtName}`
      : highRain ? `Elevated Rain Probability (${wx.current.rainProb}%) Expected`
      : `Low Weather-Related Outage Risk Today`;
    document.getElementById('weatherAdvisoryDesc').textContent = isSevere
      ? 'Strong rain or gusts increase the chance of precautionary feeder trips. This is a weather-based risk advisory only — NOT a confirmed utility outage.'
      : highRain ? 'Moderate-to-high rainfall chance today. Consider charging inverters/UPS and unplugging sensitive electronics during lightning.'
      : 'Conditions look calm for household power stability. Weather advisories are distinct from confirmed electricity outages.';

    document.getElementById('wxTemp').textContent = `${wx.current.temp.toFixed(1)}°C`;
    document.getElementById('wxFeelsLike').textContent = `Feels like ${wx.current.feelsLike.toFixed(1)}°C`;
    document.getElementById('wxRainProb').textContent = `${wx.current.rainProb}%`;
    document.getElementById('wxRainStatus').textContent = highRain ? 'Rain precautionary window' : 'Low rain likelihood';
    document.getElementById('wxCondition').textContent = cond.label;
    document.getElementById('wxHumidity').textContent = `Humidity: ${wx.current.humidity}%`;
    document.getElementById('wxWind').textContent = `${wx.current.wind} km/h`;
    document.getElementById('wxRiskLabel').textContent = isSevere ? 'Outage risk: High' : highRain ? 'Outage risk: Moderate' : 'Outage risk: Low';

    document.getElementById('weatherDailyList').innerHTML = wx.daily.map((d) => {
      const dc = describeWmoCode(d.code);
      const alert = d.rainProb >= 60 || dc.severe;
      return `
        <div class="forecast-row ${alert ? 'rain-alert' : ''}">
          <span class="forecast-day">${d.day}</span>
          <span class="forecast-cond">${dc.label}${alert ? ' · Rain Alert' : ''}</span>
          <div class="forecast-temps"><strong>${d.tMax}° / ${d.tMin}°</strong><span>${d.rainProb}% rain</span></div>
        </div>`;
    }).join('');

    const energyTips = highRain || isSevere ? [
      'Unplug TVs, desktop PCs, and sensitive chargers during lightning or heavy squalls.',
      'Avoid running heavy appliances (geyser, induction cooktop, AC) simultaneously if voltage fluctuates.',
      'Top up phones, power banks, and LED emergency lamps before peak rain hours.',
      'Use natural ventilation when rain cools outdoor temperatures to reduce AC load.',
    ] : [
      'Keep AC thermostat near 24–25°C and leverage ceiling fans during warm afternoon hours.',
      'Open curtains for daylighting to reduce daytime LED lighting draw.',
      'Shift washing machine / ironing cycles away from evening Peak ToD slots.',
      'Check surge protectors and MCB trip switches periodically as routine preventive safety.',
    ];
    document.getElementById('weatherEnergyTips').innerHTML = energyTips.map((t) => `<li>${t}</li>`).join('');

    document.getElementById('upsToggle').checked = state.settings.hasUps;
    document.getElementById('upsTipsWrap').hidden = !state.settings.hasUps;
    document.getElementById('upsOffNote').hidden = state.settings.hasUps;
    document.getElementById('upsTipsList').innerHTML = [
      'Keep only essentials (Wi-Fi router, 1–2 LED bulbs, and ceiling fans) on the UPS line during outages.',
      'Switch off heavy resistive loads like electric kettles, irons, and microwaves before switching to backup.',
      'Dim monitor/TV brightness or turn off entertainment devices to extend battery runtime significantly.',
      'Ensure battery terminals are ventilated and check inverter distilled water levels monthly (lead-acid units).',
    ].map((t) => `<li>${t}</li>`).join('');

    // WhatsApp alert prefs & sample preview
    document.getElementById('waPhoneDisplay').value = state.currentUser ? `+91 ${state.currentUser.mobile}` : '+91 9876543210';
    document.getElementById('waHeavyRainToggle').checked = state.settings.waHeavyRain;
    document.getElementById('waBudgetToggle').checked = state.settings.waBudget;
    document.getElementById('waHighLoadToggle').checked = state.settings.waHighLoad;
    renderWaPreviews(wx, profile);

    if (typeof Chart !== 'undefined') {
      const ctx = document.getElementById('weatherForecastChart').getContext('2d');
      if (charts.weather) charts.weather.destroy();
      charts.weather = new Chart(ctx, {
        data: {
          labels: wx.hourly.labels.filter((_, i) => i % 2 === 0),
          datasets: [
            { type: 'line', label: 'Temp (°C)', data: wx.hourly.temp.filter((_, i) => i % 2 === 0), borderColor: '#059669', backgroundColor: 'rgba(16,185,129,0.14)', borderWidth: 2.4, tension: 0.35, yAxisID: 'y' },
            { type: 'bar', label: 'Rain Prob (%)', data: wx.hourly.rain.filter((_, i) => i % 2 === 0), backgroundColor: 'rgba(2,132,199,0.38)', borderRadius: 5, yAxisID: 'y1' },
          ],
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { position: 'top', align: 'end', labels: { boxWidth: 10, usePointStyle: true } }, tooltip: { backgroundColor: '#064e3b' } },
          scales: {
            x: { grid: { display: false }, ticks: { color: '#567364', font: { size: 11 } } },
            y: { position: 'left', grid: { color: '#e6f2ea' }, ticks: { color: '#059669', callback: (v) => `${v}°` } },
            y1: { position: 'right', min: 0, max: 100, grid: { display: false }, ticks: { color: '#0284c7', callback: (v) => `${v}%` } },
          },
        },
      });
    }
  }

  function renderWaPreviews(wx, profile) {
    const bill = getBillMetrics();
    const bubbles = [];
    if (state.settings.waHeavyRain) {
      bubbles.push({
        title: `🌧️ WattSavvy Weather Advisory (${profile.districtName})`,
        body: `Forecast rain chance: ${wx.current.rainProb}%. Charge your UPS and avoid simultaneous heavy loads during storms. (Risk advisory only — not a confirmed outage.)`,
        time: 'Sample · 6:30 PM',
      });
    }
    if (state.settings.waBudget) {
      bubbles.push({
        title: '📊 Monthly Budget Update (Demo)',
        body: `Projected bill is ${formatINR(bill.projectedBill)} (${Math.round(bill.budgetPct)}% of your ${formatINR(state.settings.budget)} budget) under ${profile.profileName} slabs.`,
        time: 'Sample · 9:00 AM',
      });
    }
    if (state.settings.waHighLoad) {
      bubbles.push({
        title: '⚡ High Load Alert (Simulated)',
        body: `Current household load hit ${formatWatts(getTotalWatts())} with ${getTopRoomByLiveWatts().name} leading consumption.`,
        time: 'Sample · Now',
      });
    }
    document.getElementById('waPreviewBubbles').innerHTML = bubbles.length
      ? bubbles.map((b) => `<div class="wa-bubble"><strong>${b.title}</strong>${b.body}<span class="wa-time">${b.time}</span></div>`).join('')
      : `<div class="wa-bubble"><strong>No Alerts Enabled</strong>Toggle at least one WhatsApp alert preference on the left to preview sample notifications.</div>`;
  }

  // =========================================================================
  // View 7: News & Updates
  // =========================================================================
  function renderNewsView() {
    const items = getNewsArticles();
    const filtered = items.filter((a) => state.newsFilter === 'all' ? true : state.newsFilter === 'state' ? a.isState : a.category === state.newsFilter);
    document.getElementById('newsGrid').innerHTML = filtered.map((a) => `
      <article class="card news-card">
        <div class="news-card-head">
          <span class="subtle-tag">${a.tag}</span>
          <span class="news-date">${a.date}</span>
        </div>
        <h3>${a.title}</h3>
        <p>${a.summary}</p>
        <div class="news-card-foot">
          <span class="news-source">${a.source}</span>
          <a href="${a.url}" target="_blank" rel="noopener noreferrer" class="link-btn">${a.linkLabel}</a>
        </div>
      </article>`).join('');
  }

  // =========================================================================
  // View 8: Manage -> Storage / History (localStorage Persisted)
  // =========================================================================
  function renderHistoryView(forceRebuild = false) {
    const bill = getBillMetrics();
    const rate = bill.effectiveRate;
    const raw = [...state.historyRecords].sort((a, b) => a.date.localeCompare(b.date));

    let rows = [];
    if (state.historyPeriod === 'daily') {
      rows = raw.slice(-14).map((r) => ({ label: r.date, bedroom: r.bedroom, kitchen: r.kitchen, living: r.living, total: r.total }));
    } else if (state.historyPeriod === 'weekly') {
      const buckets = [];
      for (let i = 0; i < raw.length; i += 7) {
        const chunk = raw.slice(i, i + 7);
        const sum = (k) => Number(chunk.reduce((s, x) => s + x[k], 0).toFixed(2));
        buckets.push({
          label: `${chunk[0].date.slice(5)} → ${chunk[chunk.length - 1].date.slice(5)}`,
          bedroom: sum('bedroom'), kitchen: sum('kitchen'), living: sum('living'), total: sum('total'),
        });
      }
      rows = buckets;
    } else {
      rows = raw.slice(-30).map((r) => ({ label: r.date, bedroom: r.bedroom, kitchen: r.kitchen, living: r.living, total: r.total }));
    }

    const totalKwh = rows.reduce((s, r) => s + r.total, 0);
    const totalCost = totalKwh * rate;
    const dayDiv = state.historyPeriod === 'weekly' ? Math.max(1, raw.length) : Math.max(1, rows.length);
    const latest = raw[raw.length - 1] || { total: 0 };
    const prev = raw[raw.length - 2] || latest;
    const dodPct = prev.total > 0 ? ((latest.total - prev.total) / prev.total) * 100 : 0;

    document.getElementById('histTotalKwh').textContent = `${totalKwh.toFixed(1)} kWh`;
    document.getElementById('histTotalCost').textContent = formatINR(totalCost);
    document.getElementById('histTariffNote').textContent = `Avg ${formatINR(rate, 2)}/kWh (${bill.profile.profileName})`;
    document.getElementById('histAvgDaily').textContent = `${(totalKwh / dayDiv).toFixed(2)} kWh/day`;
    document.getElementById('histRecordsCount').textContent = `${raw.length} total days saved`;
    document.getElementById('histDeltaPct').textContent = `${dodPct >= 0 ? '+' : ''}${dodPct.toFixed(1)}%`;
    document.getElementById('histDeltaNote').textContent = `${latest.total.toFixed(2)} vs ${prev.total.toFixed(2)} kWh`;

    // Table newest first with prev comparison
    const tableRows = rows.map((r, i) => {
      const p = i > 0 ? rows[i - 1].total : r.total;
      const pct = p > 0 ? ((r.total - p) / p) * 100 : 0;
      const cls = i === 0 ? '' : pct > 0.5 ? 'delta-up' : pct < -0.5 ? 'delta-down' : '';
      const deltaStr = i === 0 ? '—' : `${pct >= 0 ? '▲' : '▼'} ${Math.abs(pct).toFixed(1)}%`;
      return `<tr><td><strong>${r.label}</strong></td><td class="num">${r.bedroom.toFixed(2)}</td><td class="num">${r.kitchen.toFixed(2)}</td><td class="num">${r.living.toFixed(2)}</td><td class="num"><strong>${r.total.toFixed(2)}</strong></td><td class="num">${formatINR(r.total * rate)}</td><td class="num ${cls}">${deltaStr}</td></tr>`;
    }).reverse().join('');
    document.getElementById('historyTableBody').innerHTML = tableRows;

    if (typeof Chart !== 'undefined') {
      const sig = `${state.historyPeriod}|${state.historyMetric}|${rows.length}|${latest.total.toFixed(2)}`;
      if (forceRebuild || !charts.history || historyChartSig !== sig) {
        if (charts.history) charts.history.destroy();
        historyChartSig = sig;
        const isCost = state.historyMetric === 'cost';
        const datasets = isCost
          ? [{ label: 'Est. Cost (₹)', data: rows.map((r) => Math.round(r.total * rate)), backgroundColor: '#059669', borderRadius: 6 }]
          : state.rooms.map((rm) => ({ label: rm.name, data: rows.map((r) => r[rm.id]), backgroundColor: rm.color, borderRadius: 4, stack: 'hist' }));
        charts.history = new Chart(document.getElementById('historyChart').getContext('2d'), {
          type: 'bar', data: { labels: rows.map((r) => r.label.length > 10 ? r.label : r.label.slice(5)), datasets },
          options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { position: 'top', align: 'end', labels: { boxWidth: 10, usePointStyle: true } }, tooltip: { backgroundColor: '#064e3b', callbacks: { label: (c) => isCost ? ` ${formatINR(c.parsed.y)}` : ` ${c.dataset.label}: ${c.parsed.y.toFixed(2)} kWh` } } },
            scales: { x: { stacked: !isCost, grid: { display: false }, ticks: { color: '#567364', maxTicksLimit: 12 } }, y: { stacked: !isCost, beginAtZero: true, grid: { color: '#e6f2ea' }, ticks: { color: '#567364', callback: (v) => isCost ? `₹${v}` : `${v} kWh` } } },
          },
        });
      }
    }
  }

  function exportHistoryCsv() {
    const bill = getBillMetrics();
    const lines = ['Date,Bedroom_kWh,Kitchen_kWh,LivingRoom_kWh,Total_kWh,Est_Cost_INR'];
    state.historyRecords.forEach((r) => {
      lines.push(`${r.date},${r.bedroom},${r.kitchen},${r.living},${r.total},${Math.round(r.total * bill.effectiveRate)}`);
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'wattsavvy-demo-history.csv'; a.click();
    URL.revokeObjectURL(url);
    showToast('Exported simulated history as CSV');
  }

  // =========================================================================
  // View 9 & 10: Product Support & Profile / Logout
  // =========================================================================
  function renderSupportView() {
    const list = getEnquiries();
    const el = document.getElementById('savedEnquiriesList');
    if (!list.length) { el.innerHTML = `<p class="form-help">No demo enquiries submitted yet.</p>`; return; }
    el.innerHTML = list.map((e) => `
      <div class="enquiry-item"><div class="enquiry-item-head"><strong>${e.category}</strong><span>${e.date}</span></div><p>${e.message}</p></div>`).join('');
  }

  function renderProfileView() {
    const user = state.currentUser;
    if (!user) return;
    const profile = getActiveTariffProfile();
    document.getElementById('profileAvatarLg').textContent = getInitials(user.name);
    document.getElementById('profileNameHeading').textContent = user.name;
    document.getElementById('profileMobileHeading').textContent = `+91 ${user.mobile}`;
    document.getElementById('profileRegionPill').textContent = `${profile.stateName} · ${profile.districtName}`;
    document.getElementById('profName').value = user.name;
    populateStateDistrictDropdowns('profState', 'profDistrict', profile.stateName, profile.districtName);

    document.getElementById('profSummaryBudget').textContent = formatINR(state.settings.budget);
    document.getElementById('profSummaryTariff').textContent = profile.profileName;
    document.getElementById('profSummaryHistory').textContent = `${state.historyRecords.length} days`;
    document.getElementById('profSummaryEnquiries').textContent = String(getEnquiries().length);
    document.getElementById('profSummaryAccounts').textContent = String(getAccounts().length);
  }

  // =========================================================================
  // Event Wiring
  // =========================================================================
  function bindEvents() {
    // Auth tabs
    document.querySelectorAll('[data-auth-tab]').forEach((btn) => btn.addEventListener('click', () => {
      const isReg = btn.dataset.authTab === 'register';
      document.querySelectorAll('[data-auth-tab]').forEach((b) => { b.classList.toggle('active', b === btn); b.setAttribute('aria-selected', String(b === btn)); });
      document.getElementById('registerForm').hidden = !isReg;
      document.getElementById('loginForm').hidden = isReg;
    }));

    document.getElementById('registerForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('regName').value.trim();
      const mobile = document.getElementById('regMobile').value.replace(/\D/g, '');
      const st = document.getElementById('regState').value;
      const dist = document.getElementById('regDistrict').value;
      const err = document.getElementById('regError');
      if (!name) { err.textContent = 'Please enter your full name.'; err.hidden = false; return; }
      if (mobile.length !== 10) { err.textContent = 'Enter a valid 10-digit Indian mobile number.'; err.hidden = false; return; }
      err.hidden = true;
      startOtpStep({ mode: 'register', name, mobile, state: st, district: dist });
    });

    document.getElementById('loginForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const mobile = document.getElementById('loginMobile').value.replace(/\D/g, '');
      const err = document.getElementById('loginError');
      if (mobile.length !== 10) { err.textContent = 'Enter a valid 10-digit mobile number.'; err.hidden = false; return; }
      const existing = getAccounts().find((a) => a.mobile === mobile);
      if (!existing) { err.textContent = 'No local demo account found for that number. Please switch to Register or use the Demo Account button.'; err.hidden = false; return; }
      err.hidden = true;
      startOtpStep({ mode: 'login', mobile });
    });

    document.getElementById('quickDemoBtn').addEventListener('click', () => {
      const demo = getAccounts()[0];
      startOtpStep({ mode: 'login', mobile: demo.mobile });
    });

    document.getElementById('autoFillOtpBtn').addEventListener('click', () => {
      if (state.pendingAuth) document.getElementById('otpInput').value = state.pendingAuth.otp;
    });
    document.getElementById('otpForm').addEventListener('submit', (e) => { e.preventDefault(); completeOtpVerification(); });
    document.getElementById('otpBackBtn').addEventListener('click', () => {
      document.getElementById('authOtpStep').hidden = true;
      document.getElementById('authFormStep').hidden = false;
    });
    document.getElementById('otpResendBtn').addEventListener('click', () => {
      if (!state.pendingAuth) return;
      state.pendingAuth.otp = String(Math.floor(100000 + Math.random() * 900000));
      document.getElementById('otpDemoCode').textContent = state.pendingAuth.otp;
      showToast('Generated new simulated OTP');
    });

    // Onboarding
    document.getElementById('onboardBudgetInput').addEventListener('input', (e) => {
      if (Number(e.target.value) >= 500) syncOnboardBudgetUI(e.target.value);
    });
    document.getElementById('onboardBudgetSlider').addEventListener('input', (e) => syncOnboardBudgetUI(e.target.value));
    document.querySelectorAll('[data-onboard-preset]').forEach((b) => b.addEventListener('click', () => syncOnboardBudgetUI(b.dataset.onboardPreset)));
    document.getElementById('onboardingBudgetForm').addEventListener('submit', (e) => {
      e.preventDefault();
      state.settings.budget = Math.round(clampNum(document.getElementById('onboardBudgetInput').value, 500, 50000, DEFAULT_SETTINGS.budget));
      if (state.currentUser) { state.currentUser.onboarded = true; state.currentUser.budget = state.settings.budget; saveAccount(state.currentUser); writeJSON(KEYS.session, state.currentUser); }
      saveSettings();
      showToast('Monthly budget saved!');
      showStage('app');
    });
    document.getElementById('onboardEnquiryForm').addEventListener('submit', (e) => {
      e.preventDefault();
      addEnquiry(document.getElementById('onboardEnquiryTopic').value.trim(), document.getElementById('onboardEnquiryMsg').value.trim());
      e.target.reset();
      showToast('Demo enquiry saved locally');
    });

    // Sidebar / Topbar
    document.querySelectorAll('[data-nav]').forEach((el) => el.addEventListener('click', (e) => {
      if (e.target.closest('#sidebarLogoutBtn')) return;
      e.preventDefault();
      navigateTo(el.dataset.nav);
    }));
    document.getElementById('mobileMenuBtn').addEventListener('click', openMobileMenu);
    document.getElementById('sidebarBackdrop').addEventListener('click', closeMobileMenu);
    document.getElementById('sidebarLogoutBtn').addEventListener('click', (e) => { e.stopPropagation(); logoutUser(); });
    document.getElementById('profileLogoutBtn').addEventListener('click', logoutUser);

    document.getElementById('toggleTariffDetailsBtn').addEventListener('click', () => {
      state.tariffDetailsOpen = !state.tariffDetailsOpen;
      renderTariffBanner();
    });

    document.getElementById('dashInspectTopRoom').addEventListener('click', () => navigateTo('rooms', { roomId: getTopRoomByLiveWatts().id }));
    document.getElementById('recInspectTopBtn').addEventListener('click', () => navigateTo('rooms', { roomId: getTopRoomByLiveWatts().id }));

    document.getElementById('toggleSimBtn').addEventListener('click', () => {
      state.simRunning = !state.simRunning;
      if (state.simRunning) { startSimLoop(); showToast('Simulated updates resumed'); } else { stopSimLoop(); showToast('Simulated updates paused'); }
      updateSidebarMeta();
    });
    document.getElementById('manualRefreshBtn').addEventListener('click', () => { stepSimulation(); showToast('Generated next simulated reading'); });

    // Dashboard & Room controls
    document.querySelectorAll('[data-dash-chart]').forEach((btn) => btn.addEventListener('click', () => {
      state.dashChartMode = btn.dataset.dashChart;
      document.querySelectorAll('[data-dash-chart]').forEach((b) => b.classList.toggle('active', b === btn));
      renderDashChart();
    }));
    document.querySelectorAll('[data-room-range]').forEach((btn) => btn.addEventListener('click', () => {
      state.roomChartRange = btn.dataset.roomRange;
      document.querySelectorAll('[data-room-range]').forEach((b) => b.classList.toggle('active', b === btn));
      renderRoomDetailChart(state.rooms.find((r) => r.id === state.selectedRoomId) || state.rooms[0]);
    }));

    // Analytics
    document.querySelectorAll('[data-analytics-period]').forEach((btn) => btn.addEventListener('click', () => {
      state.analyticsPeriod = btn.dataset.analyticsPeriod;
      document.querySelectorAll('[data-analytics-period]').forEach((b) => b.classList.toggle('active', b === btn));
      renderAnalytics(true);
    }));
    document.querySelectorAll('[data-analytics-mode]').forEach((btn) => btn.addEventListener('click', () => {
      state.analyticsMode = btn.dataset.analyticsMode;
      document.querySelectorAll('[data-analytics-mode]').forEach((b) => b.classList.toggle('active', b === btn));
      renderAnalytics(true);
    }));
    document.getElementById('clearAnomalyBtn').addEventListener('click', () => { state.highlightedAnomalyId = null; renderAnalytics(true); });

    // Bill Estimator
    const updateBudget = (v, clampLow = true) => {
      const n = Number(v);
      if (!Number.isFinite(n) || (!clampLow && n < 500)) return;
      state.settings.budget = Math.round(clampNum(n, 500, 50000, state.settings.budget));
      saveSettings(); renderActiveView();
    };
    document.getElementById('budgetInput').addEventListener('input', (e) => updateBudget(e.target.value, false));
    document.getElementById('budgetInput').addEventListener('change', (e) => updateBudget(e.target.value, true));
    document.getElementById('budgetSlider').addEventListener('input', (e) => updateBudget(e.target.value, true));
    document.querySelectorAll('[data-budget-preset]').forEach((b) => b.addEventListener('click', () => updateBudget(b.dataset.budgetPreset, true)));
    document.getElementById('cycleDaySlider').addEventListener('input', (e) => { state.settings.cycleDay = Math.round(clampNum(e.target.value, 1, 30, 18)); saveSettings(); renderActiveView(); });
    document.getElementById('fixedChargeToggle').addEventListener('change', (e) => { state.settings.includeFixedCharge = e.target.checked; saveSettings(); renderActiveView(); });
    document.getElementById('resetSettingsBtn').addEventListener('click', () => {
      state.settings.budget = DEFAULT_SETTINGS.budget; state.settings.cycleDay = DEFAULT_SETTINGS.cycleDay; state.settings.includeFixedCharge = false;
      saveSettings(); renderActiveView(); showToast('Budget settings reset to defaults');
    });

    // Recommendations
    document.querySelectorAll('[data-rec-filter]').forEach((btn) => btn.addEventListener('click', () => {
      state.recFilter = btn.dataset.recFilter;
      document.querySelectorAll('[data-rec-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      renderRecommendations(buildRecommendations());
    }));
    document.getElementById('resetRecsBtn').addEventListener('click', () => { state.settings.appliedRecs = []; saveSettings(); renderActiveView(); });

    // Weather & WhatsApp
    document.getElementById('refreshWeatherBtn').addEventListener('click', () => { showToast('Refreshing Open-Meteo forecast...'); fetchWeatherForLocation(); });
    document.getElementById('upsToggle').addEventListener('change', (e) => { state.settings.hasUps = e.target.checked; saveSettings(); renderWeatherView(); });
    ['waHeavyRainToggle', 'waBudgetToggle', 'waHighLoadToggle'].forEach((id) => {
      document.getElementById(id).addEventListener('change', () => {
        state.settings.waHeavyRain = document.getElementById('waHeavyRainToggle').checked;
        state.settings.waBudget = document.getElementById('waBudgetToggle').checked;
        state.settings.waHighLoad = document.getElementById('waHighLoadToggle').checked;
        saveSettings();
        renderWaPreviews(state.weather || buildFallbackWeather(getActiveTariffProfile()), getActiveTariffProfile());
      });
    });
    document.getElementById('saveWaPrefsBtn').addEventListener('click', () => { saveSettings(); showToast('WhatsApp prototype alert preferences saved locally'); });

    // News filters
    document.querySelectorAll('[data-news-filter]').forEach((btn) => btn.addEventListener('click', () => {
      state.newsFilter = btn.dataset.newsFilter;
      document.querySelectorAll('[data-news-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      renderNewsView();
    }));

    // History controls
    document.querySelectorAll('[data-history-period]').forEach((btn) => btn.addEventListener('click', () => {
      state.historyPeriod = btn.dataset.historyPeriod;
      document.querySelectorAll('[data-history-period]').forEach((b) => b.classList.toggle('active', b === btn));
      renderHistoryView(true);
    }));
    document.querySelectorAll('[data-history-metric]').forEach((btn) => btn.addEventListener('click', () => {
      state.historyMetric = btn.dataset.historyMetric;
      document.querySelectorAll('[data-history-metric]').forEach((b) => b.classList.toggle('active', b === btn));
      renderHistoryView(true);
    }));
    document.getElementById('saveSnapshotBtn').addEventListener('click', () => { syncTodayHistoryRecord(); renderHistoryView(true); showToast("Saved today's consumption snapshot to localStorage"); });
    document.getElementById('exportHistoryCsvBtn').addEventListener('click', exportHistoryCsv);
    document.getElementById('resetHistoryBtn').addEventListener('click', () => { state.historyRecords = seedHistoryRecords(); syncTodayHistoryRecord(); renderHistoryView(true); showToast('Reseeded 30 days of demo history'); });

    // Support enquiry
    document.getElementById('supportEnquiryForm').addEventListener('submit', (e) => {
      e.preventDefault();
      addEnquiry(document.getElementById('supCategory').value, document.getElementById('supMessage').value.trim());
      e.target.reset(); renderSupportView(); showToast('Demo enquiry saved locally');
    });

    // Profile update
    document.getElementById('profileUpdateForm').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!state.currentUser) return;
      state.currentUser.name = document.getElementById('profName').value.trim() || state.currentUser.name;
      state.currentUser.state = document.getElementById('profState').value;
      state.currentUser.district = document.getElementById('profDistrict').value;
      saveAccount(state.currentUser);
      writeJSON(KEYS.session, state.currentUser);
      updateUserChrome();
      fetchWeatherForLocation();
      renderProfileView();
      showToast('Profile & regional demo tariff updated!');
    });
    document.getElementById('reopenOnboardingBtn').addEventListener('click', () => showStage('onboarding'));

    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMobileMenu(); });
    window.addEventListener('hashchange', () => {
      const target = window.location.hash.replace('#', '');
      if (state.currentUser && !document.getElementById('appShell').hidden && VIEW_META[target] && target !== state.activeView) navigateTo(target);
    });
  }

  function startSimLoop() { stopSimLoop(); state.simTimer = setInterval(stepSimulation, SIM_INTERVAL_MS); }
  function stopSimLoop() { if (state.simTimer) { clearInterval(state.simTimer); state.simTimer = null; } }

  // =========================================================================
  // Boot
  // =========================================================================
  function init() {
    getAccounts(); // ensure default demo account exists
    populateStateDistrictDropdowns('regState', 'regDistrict', 'Tamil Nadu', 'Coimbatore');
    updateAuthTariffPreview();
    seedInitialHistory();
    state.historyRecords = loadHistoryRecords();
    syncTodayHistoryRecord();
    bindEvents();

    const savedSession = readJSON(KEYS.session, null);
    if (savedSession && savedSession.mobile) {
      state.currentUser = savedSession;
      showStage(savedSession.onboarded ? 'app' : 'onboarding');
    } else {
      showStage('auth');
    }
    startSimLoop();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
