/* ==========================================================================
   WattSavvy by StrongBridge — Prototype Interactive Logic
   DEMO MODE: All readings and analytics are simulated locally in the browser.
   No hardware, ESP32 device, or backend services are connected.
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'wattsavvy_proto_settings_v1';
  const FIXED_CHARGE_INR = 150;
  const SIM_INTERVAL_MS = 3000;
  const SIM_SECONDS_PER_TICK = 15; // gentle demo speed so kWh increments are visible
  const HISTORY_POINTS = 18;

  const DEFAULT_SETTINGS = {
    budget: 3500,
    tariff: 7.0,
    cycleDay: 18,
    includeFixedCharge: false,
    appliedRecs: [],
  };

  const VIEW_META = {
    dashboard: {
      title: 'Dashboard',
      subtitle: 'Household electricity overview using simulated readings',
    },
    rooms: {
      title: 'Room Monitoring',
      subtitle: 'Circuit-level room breakdown with interactive demo load controls',
    },
    analytics: {
      title: 'Energy Analytics',
      subtitle: 'Daily, weekly, and monthly consumption trends from sample data',
    },
    bill: {
      title: 'Bill Estimator',
      subtitle: 'Estimated charges in Indian Rupees (₹) and monthly budget planning',
    },
    recommendations: {
      title: 'Smart Recommendations',
      subtitle: 'Rule-based energy-saving prototype tips from simulated usage',
    },
  };

  const ROOM_COLORS = {
    bedroom: '#059669',
    living: '#64748b',
    kitchen: '#0284c7',
  };

  const ROOM_ICONS = {
    bedroom: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M2 18v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5"></path>
      <path d="M2 14h20"></path>
      <path d="M4 11V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"></path>
      <path d="M4 18v2M20 18v2"></path>
    </svg>`,
    living: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="2" y="4" width="20" height="13" rx="2"></rect>
      <path d="M8 21h8M12 17v4"></path>
    </svg>`,
    kitchen: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M4 4h16v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4z"></path>
      <path d="M4 10h16"></path>
      <path d="M8 7h2M8 14h2"></path>
    </svg>`,
  };

  // Sample realistic rooms for an urban Indian household
  const state = {
    activeView: 'dashboard',
    selectedRoomId: 'bedroom',
    dashChartMode: 'live',      // 'live' | 'hourly'
    roomChartRange: '24h',      // '24h' | 'live' | '7d'
    analyticsPeriod: 'daily',   // 'daily' | 'weekly' | 'monthly'
    analyticsMode: 'stacked',   // 'stacked' | 'compare' | 'total'
    highlightedAnomalyId: null,
    recFilter: 'all',
    simRunning: true,
    simTimer: null,
    prevTotalWatts: 0,
    lastTickTime: new Date(),
    settings: loadSettings(),
    rooms: [
      {
        id: 'bedroom',
        name: 'Bedroom',
        circuitLabel: 'MCB 1 (Sim)',
        color: ROOM_COLORS.bedroom,
        currentWatts: 1218,
        peakWatts: 1465,
        todayKwh: 7.60,
        prev17DaysKwh: 121.8, // avg ~7.16 kWh/day
        historyWatts: [],
        appliances: [
          { id: 'bed_ac', name: 'Split AC (1.5T Inverter)', ratedW: 1120, on: true, jitter: 0.08 },
          { id: 'bed_fan', name: 'Ceiling Fan', ratedW: 55, on: true, jitter: 0.02 },
          { id: 'bed_led', name: 'LED Lights', ratedW: 18, on: true, jitter: 0.01 },
          { id: 'bed_desk', name: 'Laptop & Wi-Fi Router', ratedW: 45, on: true, jitter: 0.05 },
          { id: 'bed_lamp', name: 'Bedside Lamp', ratedW: 12, on: false, jitter: 0.01 },
        ],
      },
      {
        id: 'kitchen',
        name: 'Kitchen',
        circuitLabel: 'MCB 2 (Sim)',
        color: ROOM_COLORS.kitchen,
        currentWatts: 505,
        peakWatts: 1420,
        todayKwh: 4.15,
        prev17DaysKwh: 68.4, // avg ~4.02 kWh/day
        historyWatts: [],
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
        id: 'living',
        name: 'Living Room',
        circuitLabel: 'MCB 3 (Sim)',
        color: ROOM_COLORS.living,
        currentWatts: 286,
        peakWatts: 410,
        todayKwh: 3.25,
        prev17DaysKwh: 56.2, // avg ~3.31 kWh/day
        historyWatts: [],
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

  // Sample historical datasets (kWh) for Analytics & Room Monitoring
  const ANALYTICS_DATA = {
    daily: {
      title: 'Daily Consumption by Room (kWh)',
      subtitle: 'Hour-by-hour simulated breakdown across Bedroom, Living Room, and Kitchen',
      totalLabel: 'Total Usage (24h)',
      avgLabel: 'Hourly Average',
      labels: [
        '12a', '1a', '2a', '3a', '4a', '5a',
        '6a', '7a', '8a', '9a', '10a', '11a',
        '12p', '1p', '2p', '3p', '4p', '5p',
        '6p', '7p', '8p', '9p', '10p', '11p',
      ],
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

  // Sample unusual consumption patterns (explicitly labeled as sample data)
  const SAMPLE_ANOMALIES = [
    {
      id: 'anom_bed_night',
      period: 'daily',
      roomId: 'bedroom',
      roomLabel: 'Bedroom',
      indices: [2, 3],
      severity: 'High',
      title: 'Overnight AC Power Spike',
      desc: 'Simulated usage stayed elevated between 2:00 AM and 4:00 AM, ~0.46 kWh above the typical sleep baseline.',
      extraKwh: 0.46,
      windowLabel: '2:00 AM – 4:00 AM',
    },
    {
      id: 'anom_kit_morning',
      period: 'daily',
      roomId: 'kitchen',
      roomLabel: 'Kitchen',
      indices: [8],
      severity: 'Medium',
      title: 'Morning Appliance Overlap',
      desc: 'Peak morning draw at 8:00 AM reflects overlapping induction/heating loads in the sample profile.',
      extraKwh: 0.34,
      windowLabel: '8:00 AM – 9:00 AM',
    },
    {
      id: 'anom_liv_weekend',
      period: 'weekly',
      roomId: 'living',
      roomLabel: 'Living Room',
      indices: [5, 6],
      severity: 'Medium',
      title: 'Weekend Entertainment Surge',
      desc: 'Living Room demand rose ~48% on Saturday and Sunday compared with weekday simulated averages.',
      extraKwh: 3.10,
      windowLabel: 'Sat – Sun',
    },
  ];

  // Chart instances
  const charts = {
    dash: null,
    room: null,
    analyticsMain: null,
    analyticsDonut: null,
    bill: null,
  };
  let analyticsChartSig = '';

  // =========================================================================
  // Formatting & Persistence Helpers
  // =========================================================================
  const inr0 = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  });

  const inr2 = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  function formatINR(val, decimals = 0) {
    if (!Number.isFinite(val)) return '₹0';
    return decimals > 0 ? inr2.format(val) : inr0.format(Math.round(val));
  }

  function formatWatts(w) {
    return `${Math.round(w).toLocaleString('en-IN')} W`;
  }

  function formatTime(date) {
    return date.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const parsed = JSON.parse(raw);
      return {
        budget: clampNum(parsed.budget, 500, 50000, DEFAULT_SETTINGS.budget),
        tariff: clampNum(parsed.tariff, 1, 25, DEFAULT_SETTINGS.tariff),
        cycleDay: Math.round(clampNum(parsed.cycleDay, 1, 30, DEFAULT_SETTINGS.cycleDay)),
        includeFixedCharge: Boolean(parsed.includeFixedCharge),
        appliedRecs: Array.isArray(parsed.appliedRecs) ? parsed.appliedRecs : [],
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.settings));
      const ind = document.getElementById('savedIndicator');
      if (ind) {
        ind.textContent = 'Saved locally';
        ind.style.opacity = '1';
      }
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  function clampNum(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2600);
  }

  // =========================================================================
  // Core Calculations (Single Source of Truth)
  // =========================================================================
  function getTotalWatts() {
    return state.rooms.reduce((sum, r) => sum + r.currentWatts, 0);
  }

  function getTodayTotalKwh() {
    return state.rooms.reduce((sum, r) => sum + r.todayKwh, 0);
  }

  function getRoomMtdKwh(room) {
    // Scale baseline prev days proportionally if user changes cycle day
    const avgPriorDaily = room.prev17DaysKwh / 17;
    const priorDays = Math.max(0, state.settings.cycleDay - 1);
    return avgPriorDaily * priorDays + room.todayKwh;
  }

  function getBillMetrics() {
    const { budget, tariff, cycleDay, includeFixedCharge } = state.settings;
    const mtdKwh = state.rooms.reduce((sum, r) => sum + getRoomMtdKwh(r), 0);
    const projectedKwh = (mtdKwh / cycleDay) * 30;
    const fixedFee = includeFixedCharge ? FIXED_CHARGE_INR : 0;
    const mtdCost = mtdKwh * tariff + (fixedFee * (cycleDay / 30));
    const projectedBill = projectedKwh * tariff + fixedFee;
    const avgDailyCost = mtdCost / cycleDay;
    const budgetPct = budget > 0 ? (projectedBill / budget) * 100 : 0;
    const remainingBudget = budget - projectedBill;
    const remainingDays = Math.max(1, 30 - cycleDay);
    const energyBudgetAfterFixed = Math.max(0, budget - fixedFee);
    const allowedTotalKwh = energyBudgetAfterFixed / tariff;
    const dailyTargetKwh = allowedTotalKwh / 30;
    const remainingAllowedKwhPerDay = Math.max(0, (allowedTotalKwh - mtdKwh) / remainingDays);

    return {
      mtdKwh,
      projectedKwh,
      fixedFee,
      mtdCost,
      projectedBill,
      avgDailyCost,
      budgetPct,
      remainingBudget,
      remainingDays,
      dailyTargetKwh,
      remainingAllowedKwhPerDay,
    };
  }

  function getTopRoomByLiveWatts() {
    return [...state.rooms].sort((a, b) => b.currentWatts - a.currentWatts)[0];
  }

  function getTopRoomByTodayKwh() {
    return [...state.rooms].sort((a, b) => b.todayKwh - a.todayKwh)[0];
  }

  function computeRoomTargetWatts(room, tickVariation = true) {
    let total = 0;
    room.appliances.forEach((app) => {
      if (!app.on) {
        total += 1.5; // tiny standby draw
        return;
      }
      if (tickVariation) {
        const swing = 1 + (Math.random() * 2 - 1) * app.jitter;
        total += Math.max(0, app.ratedW * swing);
      } else {
        total += app.ratedW;
      }
    });
    return Math.round(total);
  }

  function seedInitialHistory() {
    const now = Date.now();
    state.timeLabels = [];
    state.totalHistoryWatts = [];
    state.rooms.forEach((r) => { r.historyWatts = []; });

    for (let i = HISTORY_POINTS - 1; i >= 0; i--) {
      const t = new Date(now - i * SIM_INTERVAL_MS * 5);
      state.timeLabels.push(formatTime(t));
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

  function stepSimulation() {
    state.prevTotalWatts = getTotalWatts();
    const now = new Date();
    const label = formatTime(now);
    state.lastTickTime = now;

    let totalW = 0;
    state.rooms.forEach((room) => {
      const w = computeRoomTargetWatts(room, true);
      room.currentWatts = w;
      if (w > room.peakWatts) room.peakWatts = w;
      // Realistic kWh increment using demo speed multiplier
      const deltaKwh = (w / 1000) * (SIM_SECONDS_PER_TICK / 3600);
      room.todayKwh += deltaKwh;

      room.historyWatts.push(w);
      if (room.historyWatts.length > HISTORY_POINTS) room.historyWatts.shift();
      totalW += w;
    });

    state.timeLabels.push(label);
    if (state.timeLabels.length > HISTORY_POINTS) state.timeLabels.shift();

    state.totalHistoryWatts.push(totalW);
    if (state.totalHistoryWatts.length > HISTORY_POINTS) state.totalHistoryWatts.shift();

    renderAll();
  }

  // =========================================================================
  // Dynamic Rule-Based Prototype Recommendations
  // =========================================================================
  function buildRecommendations() {
    const tariff = state.settings.tariff;
    const totalW = Math.max(1, getTotalWatts());
    const topRoom = getTopRoomByLiveWatts();
    const bill = getBillMetrics();

    const bed = state.rooms.find((r) => r.id === 'bedroom');
    const kit = state.rooms.find((r) => r.id === 'kitchen');
    const liv = state.rooms.find((r) => r.id === 'living');

    const ac = bed.appliances.find((a) => a.id === 'bed_ac');
    const ind = kit.appliances.find((a) => a.id === 'kit_ind');
    const warm = kit.appliances.find((a) => a.id === 'kit_warm');
    const tv = liv.appliances.find((a) => a.id === 'liv_tv');

    const recs = [];

    // 1. Bedroom AC optimization
    const bedShare = Math.round((bed.currentWatts / totalW) * 100);
    const acKwhSave = ac.on ? 38 : 18;
    recs.push({
      id: 'rec_bed_ac',
      roomId: 'bedroom',
      roomLabel: 'Bedroom',
      impact: ac.on ? 'high' : 'low',
      title: ac.on ? 'Set Bedroom AC to 24–25°C & Use Timer' : 'Keep AC Filter Clean for Peak Efficiency',
      body: ac.on
        ? `Bedroom is currently drawing ${formatWatts(bed.currentWatts)} (${bedShare}% of household load) with the Split AC active. Raising thermostat temperature by 2°C and pairing with a ceiling fan can cut compressor runtime.`
        : `Bedroom Split AC is currently toggled off in the demo. When used regularly, keeping the thermostat near 24–25°C and cleaning filters monthly lowers seasonal cooling bills.`,
      saveKwh: acKwhSave,
      saveInr: Math.round(acKwhSave * tariff),
    });

    // 2. Top-consuming room callout
    if (topRoom.id !== 'bedroom') {
      const topShare = Math.round((topRoom.currentWatts / totalW) * 100);
      const topSave = 24;
      recs.push({
        id: 'rec_top_dynamic',
        roomId: topRoom.id,
        roomLabel: topRoom.name,
        impact: 'high',
        title: `Review Peak Load in ${topRoom.name}`,
        body: `${topRoom.name} is currently your highest-consuming simulated room at ${formatWatts(topRoom.currentWatts)} (${topShare}% of total demand). Staggering high-wattage appliances here reduces peak draw.`,
        saveKwh: topSave,
        saveInr: Math.round(topSave * tariff),
      });
    }

    // 3. Kitchen cooking & heating loads
    const kitSave = ind.on ? 28 : (warm.on ? 16 : 12);
    recs.push({
      id: 'rec_kit_stagger',
      roomId: 'kitchen',
      roomLabel: 'Kitchen',
      impact: ind.on || warm.on ? 'high' : 'medium',
      title: ind.on ? 'Avoid Simultaneous Induction & Heating Loads' : 'Use Batch Cooking & Lid-On Heating',
      body: ind.on
        ? `Kitchen is drawing ${formatWatts(kit.currentWatts)} with the Induction Cooktop active. Cooking with flat-bottomed covered vessels and turning off warm cycles promptly cuts wasted heat.`
        : `Kitchen accounts for ${kit.todayKwh.toFixed(2)} kWh today (simulated). Using lids while boiling, defrosting items naturally before microwaving, and switching off the exhaust fan early saves steady units.`,
      saveKwh: kitSave,
      saveInr: Math.round(kitSave * tariff),
    });

    // 4. Refrigerator efficiency
    recs.push({
      id: 'rec_kit_fridge',
      roomId: 'kitchen',
      roomLabel: 'Kitchen',
      impact: 'medium',
      title: 'Check Refrigerator Door Seal & Airflow',
      body: `The simulated refrigerator runs continuously in the background (~165 W cycling). Keeping 3–4 inches of rear clearance and setting temperatures to 4°C (fridge) / −18°C (freezer) improves compressor efficiency.`,
      saveKwh: 14,
      saveInr: Math.round(14 * tariff),
    });

    // 5. Living room entertainment & airflow
    recs.push({
      id: 'rec_liv_standby',
      roomId: 'living',
      roomLabel: 'Living Room',
      impact: tv.on ? 'medium' : 'low',
      title: 'Cut Standby Draw in Living Room',
      body: `Living Room is currently at ${formatWatts(liv.currentWatts)} (${Math.round((liv.currentWatts / totalW) * 100)}% of live load). Switching off TVs, set-top boxes, and soundbars at the wall strip overnight prevents phantom loads.`,
      saveKwh: 11,
      saveInr: Math.round(11 * tariff),
    });

    // 6. Ceiling fan / LED upgrade tip
    recs.push({
      id: 'rec_liv_blfan',
      roomId: 'living',
      roomLabel: 'Living Room',
      impact: 'medium',
      title: 'Consider BLDC Fans for Long Daily Hours',
      body: `With two simulated Living Room fans running (~110 W combined), switching to energy-efficient BLDC fans (approx. 28 W each) can halve fan electricity consumption over long summer schedules.`,
      saveKwh: 22,
      saveInr: Math.round(22 * tariff),
    });

    // 7. Budget pacing recommendation (dynamic!)
    if (bill.budgetPct >= 85) {
      const gapKwh = Math.max(10, Math.round(bill.projectedKwh - (state.settings.budget - bill.fixedFee) / tariff));
      recs.push({
        id: 'rec_budget_pace',
        roomId: topRoom.id,
        roomLabel: topRoom.name,
        impact: bill.budgetPct > 100 ? 'high' : 'medium',
        title: bill.budgetPct > 100 ? 'Action Needed: Projected Spend Exceeds Budget' : 'Stay Ahead of Your Monthly Budget Target',
        body: bill.budgetPct > 100
          ? `At the current tariff of ${formatINR(tariff, 2)}/kWh, your simulated projection is ${formatINR(bill.projectedBill)} — ${formatINR(Math.abs(bill.remainingBudget))} over budget. Trimming ~${gapKwh} kWh across the cycle brings it back in line.`
          : `You are projected to use ${Math.round(bill.budgetPct)}% of your ${formatINR(state.settings.budget)} budget. Keeping average daily demand below ${bill.remainingAllowedKwhPerDay.toFixed(1)} kWh/day preserves headroom.`,
        saveKwh: gapKwh,
        saveInr: Math.round(gapKwh * tariff),
      });
    }

    // 8. Bedroom standby & overnight lights
    recs.push({
      id: 'rec_bed_sleep',
      roomId: 'bedroom',
      roomLabel: 'Bedroom',
      impact: 'low',
      title: 'Unplug Idle Chargers & Enable Sleep Mode',
      body: `Bedroom workstation loads (laptop & router) contribute steady baseline draw (${formatWatts(bed.appliances.find(a => a.id === 'bed_desk').on ? 45 : 0)}). Setting laptop sleep timers to 10 minutes reduces overnight consumption.`,
      saveKwh: 7,
      saveInr: Math.round(7 * tariff),
    });

    // Rank high -> medium -> low
    const rank = { high: 0, medium: 1, low: 2 };
    recs.sort((a, b) => rank[a.impact] - rank[b.impact] || b.saveInr - a.saveInr);
    return recs;
  }

  // =========================================================================
  // Navigation & Drawer
  // =========================================================================
  function navigateTo(viewId, options = {}) {
    if (!VIEW_META[viewId]) viewId = 'dashboard';
    state.activeView = viewId;

    if (options.roomId && state.rooms.some((r) => r.id === options.roomId)) {
      state.selectedRoomId = options.roomId;
    }

    document.querySelectorAll('.view').forEach((sec) => {
      sec.classList.toggle('active', sec.dataset.view === viewId);
    });

    document.querySelectorAll('.sidebar-nav .nav-item').forEach((btn) => {
      const isActive = btn.dataset.nav === viewId;
      btn.classList.toggle('active', isActive);
      if (isActive) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    document.getElementById('pageTitle').textContent = VIEW_META[viewId].title;
    document.getElementById('pageSubtitle').textContent = VIEW_META[viewId].subtitle;

    if (window.location.hash !== `#${viewId}`) {
      history.replaceState(null, '', `#${viewId}`);
    }

    closeMobileMenu();
    renderAll();

    // Ensure Chart.js measures newly visible containers cleanly
    requestAnimationFrame(() => {
      Object.values(charts).forEach((c) => {
        if (c && typeof c.resize === 'function') c.resize();
      });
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

  // =========================================================================
  // Render Functions
  // =========================================================================
  function renderAll(forceAnalyticsChart = false) {
    updateSidebarMeta();
    const recs = buildRecommendations();
    document.getElementById('navRecCount').textContent = String(
      recs.filter((r) => !state.settings.appliedRecs.includes(r.id)).length
    );

    if (state.activeView === 'dashboard') {
      renderDashboard(recs);
    } else if (state.activeView === 'rooms') {
      renderRooms();
    } else if (state.activeView === 'analytics') {
      renderAnalytics(forceAnalyticsChart);
    } else if (state.activeView === 'bill') {
      renderBillEstimator();
    } else if (state.activeView === 'recommendations') {
      renderRecommendations(recs);
    }
  }

  function updateSidebarMeta() {
    const pulse = document.getElementById('sidebarPulse');
    const txt = document.getElementById('sidebarSimText');
    const lastEl = document.getElementById('lastUpdatedSidebar');
    const toggleBtn = document.getElementById('toggleSimBtn');
    const toggleLabel = document.getElementById('simBtnLabel');
    const toggleIcon = document.getElementById('simBtnIcon');

    pulse.classList.toggle('paused', !state.simRunning);
    txt.textContent = state.simRunning ? 'Simulation Active' : 'Simulation Paused';
    lastEl.textContent = formatTime(state.lastTickTime);
    toggleBtn.setAttribute('aria-pressed', String(!state.simRunning));
    toggleLabel.textContent = state.simRunning ? 'Pause Demo' : 'Resume Demo';
    toggleIcon.innerHTML = state.simRunning
      ? '<rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect>'
      : '<polygon points="6 4 20 12 6 20 6 4"></polygon>';
  }

  function renderDashboard(recs) {
    const totalW = getTotalWatts();
    const todayKwh = getTodayTotalKwh();
    const bill = getBillMetrics();
    const topRoom = getTopRoomByLiveWatts();
    const topShare = totalW > 0 ? Math.round((topRoom.currentWatts / totalW) * 100) : 0;

    // Top room banner
    document.getElementById('dashTopRoomName').textContent = topRoom.name;
    document.getElementById('dashTopRoomWatts').textContent = formatWatts(topRoom.currentWatts);
    document.getElementById('dashTopRoomShare').textContent = `${topShare}%`;
    document.getElementById('dashTopRoomKwh').textContent = `${topRoom.todayKwh.toFixed(2)} kWh`;

    // KPI 1: Current Power
    document.getElementById('kpiTotalWatts').textContent = formatWatts(totalW);
    const loadPill = document.getElementById('kpiLoadStatus');
    if (totalW >= 2800) {
      loadPill.textContent = 'High Load';
      loadPill.className = 'status-pill status-danger';
    } else if (totalW >= 1800) {
      loadPill.textContent = 'Moderate';
      loadPill.className = 'status-pill status-warn';
    } else {
      loadPill.textContent = 'Low Load';
      loadPill.className = 'status-pill status-good';
    }

    const diffW = Math.round(totalW - state.prevTotalWatts);
    const deltaEl = document.getElementById('kpiPowerDelta');
    if (diffW > 0) {
      deltaEl.textContent = `+${diffW} W vs prev tick`;
      deltaEl.className = 'kpi-delta up tabular';
    } else if (diffW < 0) {
      deltaEl.textContent = `${diffW} W vs prev tick`;
      deltaEl.className = 'kpi-delta down tabular';
    } else {
      deltaEl.textContent = 'Steady vs prev tick';
      deltaEl.className = 'kpi-delta tabular';
    }

    // KPI 2: Today's Consumption
    document.getElementById('kpiTodayKwh').textContent = `${todayKwh.toFixed(2)} kWh`;
    document.getElementById('kpiDailyTarget').textContent = `Target: ${bill.dailyTargetKwh.toFixed(1)} kWh/day`;
    document.getElementById('kpiTodayCost').textContent = `≈ ${formatINR(todayKwh * state.settings.tariff, 2)} today`;

    // KPI 3: Estimated Monthly Bill
    document.getElementById('kpiEstBill').textContent = formatINR(bill.projectedBill);
    document.getElementById('kpiProjKwh').textContent = `Projected: ${Math.round(bill.projectedKwh)} kWh/mo`;
    document.getElementById('kpiTariffTag').textContent = `@ ${formatINR(state.settings.tariff, 2)}/kWh`;

    // KPI 4: Monthly Budget
    document.getElementById('kpiBudgetVal').textContent = formatINR(state.settings.budget);
    const bar = document.getElementById('kpiBudgetBar');
    const barWrap = document.getElementById('kpiBudgetBarWrap');
    const clampedPct = Math.min(100, Math.max(0, bill.budgetPct));
    bar.style.width = `${clampedPct.toFixed(1)}%`;
    bar.className = 'progress-fill' + (bill.budgetPct > 100 ? ' danger' : bill.budgetPct >= 80 ? ' warn' : '');
    barWrap.setAttribute('aria-valuenow', String(Math.round(clampedPct)));
    document.getElementById('kpiBudgetPct').textContent = `${Math.round(bill.budgetPct)}% projected`;
    document.getElementById('kpiBudgetRemain').textContent =
      bill.remainingBudget >= 0
        ? `${formatINR(bill.remainingBudget)} left`
        : `${formatINR(Math.abs(bill.remainingBudget))} over`;

    // Room-wise Quick List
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
          <div class="progress-track">
            <div class="progress-fill" style="width:${share}%; background:${room.color};"></div>
          </div>
          <div class="dash-room-meta">
            <span class="tabular">${room.todayKwh.toFixed(2)} kWh today</span>
            <span class="tabular">${share}% of household</span>
          </div>
        </button>
      `;
    }).join('');

    listEl.querySelectorAll('[data-jump-room]').forEach((btn) => {
      btn.addEventListener('click', () => navigateTo('rooms', { roomId: btn.dataset.jumpRoom }));
    });

    // Mini recommendations (top 2 unapplied or top 2 overall)
    const activeRecs = recs.filter((r) => !state.settings.appliedRecs.includes(r.id));
    const displayRecs = (activeRecs.length ? activeRecs : recs).slice(0, 2);
    document.getElementById('dashMiniRecs').innerHTML = displayRecs.map((rec) => `
      <div class="mini-rec-item">
        <div>
          <h3>${rec.title}</h3>
          <p>${rec.roomLabel} · Est. ${rec.saveKwh} kWh/mo saved</p>
        </div>
        <span class="mini-rec-save tabular">Save ~${formatINR(rec.saveInr)}/mo</span>
      </div>
    `).join('');

    renderDashChart();
  }

  function renderDashChart() {
    const canvas = document.getElementById('dashHistoryChart');
    if (!canvas || typeof Chart === 'undefined') return;

    const subtitle = document.getElementById('dashChartSubtitle');
    const isLive = state.dashChartMode === 'live';
    subtitle.textContent = isLive
      ? 'Simulated rolling household power readings (Watts)'
      : 'Simulated hourly total energy consumption today (kWh)';

    const labels = isLive ? state.timeLabels : ANALYTICS_DATA.daily.labels;
    const values = isLive
      ? state.totalHistoryWatts
      : ANALYTICS_DATA.daily.labels.map((_, i) =>
          Number((ANALYTICS_DATA.daily.bedroom[i] + ANALYTICS_DATA.daily.kitchen[i] + ANALYTICS_DATA.daily.living[i]).toFixed(2))
        );

    const chartType = isLive ? 'line' : 'bar';
    const needsRebuild = !charts.dash || charts.dash.config.type !== chartType;

    if (needsRebuild) {
      if (charts.dash) charts.dash.destroy();
      const ctx = canvas.getContext('2d');
      charts.dash = new Chart(ctx, {
        type: chartType,
        data: {
          labels,
          datasets: [{
            label: isLive ? 'Total Power (W)' : 'Hourly Usage (kWh)',
            data: values,
            borderColor: '#059669',
            backgroundColor: isLive ? 'rgba(16, 185, 129, 0.14)' : 'rgba(5, 150, 105, 0.82)',
            borderWidth: isLive ? 2.4 : 0,
            borderRadius: isLive ? 0 : 6,
            fill: isLive,
            tension: 0.35,
            pointRadius: isLive ? 2.5 : 0,
            pointHoverRadius: 5,
            pointBackgroundColor: '#059669',
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: isLive ? 250 : 400 },
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#0f172a',
              padding: 10,
              cornerRadius: 8,
              callbacks: {
                label: (ctxItem) => isLive
                  ? ` Power: ${Math.round(ctxItem.parsed.y).toLocaleString('en-IN')} W`
                  : ` Usage: ${ctxItem.parsed.y.toFixed(2)} kWh`,
              },
            },
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: '#64748b', font: { size: 11 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 8 },
            },
            y: {
              beginAtZero: true,
              grid: { color: '#edf2ef' },
              ticks: {
                color: '#64748b',
                font: { size: 11 },
                callback: (v) => isLive ? `${v} W` : `${v} kWh`,
              },
            },
          },
        },
      });
    } else {
      charts.dash.data.labels = labels;
      charts.dash.data.datasets[0].data = values;
      charts.dash.update('none');
    }
  }

  function renderRooms() {
    const totalW = Math.max(1, getTotalWatts());
    const topRoom = getTopRoomByLiveWatts();
    const grid = document.getElementById('roomSelectorGrid');

    grid.innerHTML = state.rooms.map((room) => {
      const share = Math.round((room.currentWatts / totalW) * 100);
      const isSelected = room.id === state.selectedRoomId;
      const isTop = room.id === topRoom.id;
      const estMo = (getRoomMtdKwh(room) / state.settings.cycleDay) * 30 * state.settings.tariff;
      const activeApps = room.appliances.filter((a) => a.on).length;

      return `
        <button type="button" class="room-select-card ${isSelected ? 'active' : ''}" data-select-room="${room.id}">
          <div class="room-card-head">
            <div class="room-card-id">
              <span class="room-icon-box">${ROOM_ICONS[room.id]}</span>
              <div>
                <h3 class="room-card-name">${room.name}</h3>
                <span class="room-card-sub">${room.circuitLabel} · ${activeApps} active</span>
              </div>
            </div>
            ${isTop ? '<span class="status-pill status-peak">Highest Load</span>' : `<span class="subtle-tag tabular">${share}% share</span>`}
          </div>
          <div class="room-card-power tabular">${formatWatts(room.currentWatts)}</div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${share}%; background:${room.color};"></div>
          </div>
          <div class="room-card-stats">
            <div class="room-stat-mini">
              <span>Today</span>
              <strong class="tabular">${room.todayKwh.toFixed(2)} kWh</strong>
            </div>
            <div class="room-stat-mini">
              <span>Share</span>
              <strong class="tabular">${share}%</strong>
            </div>
            <div class="room-stat-mini">
              <span>Est. / Mo</span>
              <strong class="tabular">${formatINR(estMo)}</strong>
            </div>
          </div>
        </button>
      `;
    }).join('');

    grid.querySelectorAll('[data-select-room]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedRoomId = btn.dataset.selectRoom;
        renderRooms();
      });
    });

    // Selected room detail panel
    const room = state.rooms.find((r) => r.id === state.selectedRoomId) || state.rooms[0];
    const share = Math.round((room.currentWatts / totalW) * 100);
    const estMoCost = (getRoomMtdKwh(room) / state.settings.cycleDay) * 30 * state.settings.tariff;

    document.getElementById('selectedRoomTitle').textContent = room.name;
    document.getElementById('selectedRoomCircuit').textContent = room.circuitLabel;
    document.getElementById('selectedRoomPeakBadge').hidden = room.id !== topRoom.id;
    document.getElementById('detailPower').textContent = formatWatts(room.currentWatts);
    document.getElementById('detailTodayKwh').textContent = `${room.todayKwh.toFixed(2)} kWh`;
    document.getElementById('detailShare').textContent = `${share}%`;
    document.getElementById('detailEstCost').textContent = formatINR(estMoCost);
    document.getElementById('detailPeakW').textContent = formatWatts(room.peakWatts);

    // Interactive appliance toggles
    const appList = document.getElementById('applianceList');
    appList.innerHTML = room.appliances.map((app) => `
      <div class="appliance-row ${app.on ? 'on' : ''}">
        <div class="appliance-info">
          <strong>${app.name}</strong>
          <span class="tabular">${app.on ? `Simulated load: ~${app.ratedW} W` : 'Off (standby ~1.5 W)'}</span>
        </div>
        <label class="switch" aria-label="Toggle ${app.name}">
          <input type="checkbox" data-toggle-app="${app.id}" ${app.on ? 'checked' : ''}>
          <span class="slider"></span>
        </label>
      </div>
    `).join('');

    appList.querySelectorAll('[data-toggle-app]').forEach((chk) => {
      chk.addEventListener('change', () => {
        const app = room.appliances.find((a) => a.id === chk.dataset.toggleApp);
        if (!app) return;
        app.on = chk.checked;
        state.prevTotalWatts = getTotalWatts();
        room.currentWatts = computeRoomTargetWatts(room, false);
        if (room.currentWatts > room.peakWatts) room.peakWatts = room.currentWatts;
        room.historyWatts[room.historyWatts.length - 1] = room.currentWatts;
        state.totalHistoryWatts[state.totalHistoryWatts.length - 1] = getTotalWatts();
        showToast(`${app.name} turned ${app.on ? 'ON' : 'OFF'} (simulated)`);
        renderAll();
      });
    });

    // Stacked comparison bar
    document.getElementById('roomCompareSummary').textContent = `${formatWatts(totalW)} total`;
    document.getElementById('roomShareStackedBar').innerHTML = state.rooms.map((r) => {
      const pct = (r.currentWatts / totalW) * 100;
      return `<div class="stacked-seg" style="width:${pct.toFixed(1)}%; background:${r.color};" title="${r.name}: ${Math.round(pct)}%"></div>`;
    }).join('');
    document.getElementById('roomShareLegend').innerHTML = state.rooms.map((r) => {
      const pct = Math.round((r.currentWatts / totalW) * 100);
      return `<span class="legend-item"><span class="room-dot" style="background:${r.color};"></span>${r.name} ${pct}%</span>`;
    }).join('');

    renderRoomDetailChart(room);
  }

  function renderRoomDetailChart(room) {
    const canvas = document.getElementById('roomDetailChart');
    if (!canvas || typeof Chart === 'undefined') return;

    const range = state.roomChartRange;
    const isLive = range === 'live';
    const is7d = range === '7d';

    const labels = isLive
      ? state.timeLabels
      : is7d
        ? ANALYTICS_DATA.weekly.labels
        : ANALYTICS_DATA.daily.labels;

    const data = isLive
      ? room.historyWatts
      : is7d
        ? ANALYTICS_DATA.weekly[room.id]
        : ANALYTICS_DATA.daily[room.id];

    const sub = isLive
      ? `Simulated live wattage stream for ${room.name}`
      : is7d
        ? `Simulated daily totals for ${room.name} over 7 days (kWh)`
        : `Simulated hourly consumption for ${room.name} (kWh)`;
    document.getElementById('selectedRoomSubtitle').textContent = sub;

    const chartType = is7d ? 'bar' : 'line';
    const color = room.color;

    if (charts.room && charts.room.config.type !== chartType) {
      charts.room.destroy();
      charts.room = null;
    }

    if (!charts.room) {
      const ctx = canvas.getContext('2d');
      charts.room = new Chart(ctx, {
        type: chartType,
        data: {
          labels,
          datasets: [{
            label: isLive ? `${room.name} (W)` : `${room.name} (kWh)`,
            data,
            borderColor: color,
            backgroundColor: is7d ? color : `${color}22`,
            borderWidth: is7d ? 0 : 2.5,
            borderRadius: is7d ? 7 : 0,
            fill: !is7d,
            tension: 0.35,
            pointRadius: is7d ? 0 : 2.5,
            pointHoverRadius: 5,
            pointBackgroundColor: color,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: isLive ? 220 : 350 },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#0f172a',
              padding: 10,
              cornerRadius: 8,
              callbacks: {
                label: (item) => isLive
                  ? ` ${Math.round(item.parsed.y)} W`
                  : ` ${item.parsed.y.toFixed(2)} kWh`,
              },
            },
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: '#64748b', font: { size: 11 }, maxTicksLimit: 8 },
            },
            y: {
              beginAtZero: true,
              grid: { color: '#edf2ef' },
              ticks: {
                color: '#64748b',
                font: { size: 11 },
                callback: (v) => isLive ? `${v} W` : `${v} kWh`,
              },
            },
          },
        },
      });
    } else {
      charts.room.data.labels = labels;
      const ds = charts.room.data.datasets[0];
      ds.label = isLive ? `${room.name} (W)` : `${room.name} (kWh)`;
      ds.data = data;
      ds.borderColor = color;
      ds.backgroundColor = is7d ? color : `${color}22`;
      ds.pointBackgroundColor = color;
      charts.room.options.scales.y.ticks.callback = (v) => isLive ? `${v} W` : `${v} kWh`;
      charts.room.options.plugins.tooltip.callbacks.label = (item) =>
        isLive ? ` ${Math.round(item.parsed.y)} W` : ` ${item.parsed.y.toFixed(2)} kWh`;
      charts.room.update(isLive ? 'none' : undefined);
    }
  }

  function renderAnalytics(forceChartRebuild = false) {
    const period = state.analyticsPeriod;
    const ds = ANALYTICS_DATA[period];
    const tariff = state.settings.tariff;

    const sumArr = (arr) => arr.reduce((a, b) => a + b, 0);
    const totalsByRoom = {
      bedroom: sumArr(ds.bedroom),
      kitchen: sumArr(ds.kitchen),
      living: sumArr(ds.living),
    };
    const combinedSeries = ds.labels.map((_, i) =>
      Number((ds.bedroom[i] + ds.kitchen[i] + ds.living[i]).toFixed(2))
    );
    const grandTotal = sumArr(combinedSeries);
    const avg = grandTotal / ds.labels.length;

    let peakVal = -1;
    let peakIdx = 0;
    combinedSeries.forEach((v, i) => {
      if (v > peakVal) { peakVal = v; peakIdx = i; }
    });

    document.getElementById('anTotalLabel').textContent = ds.totalLabel;
    document.getElementById('anTotalKwh').textContent = `${grandTotal.toFixed(1)} kWh`;
    document.getElementById('anAvgLabel').textContent = ds.avgLabel;
    document.getElementById('anAvgKwh').textContent = `${avg.toFixed(2)} kWh`;
    document.getElementById('anPeakKwh').textContent = `${peakVal.toFixed(2)} kWh`;
    document.getElementById('anPeakTime').textContent = `Occurred at ${ds.labels[peakIdx]}`;
    document.getElementById('anEstCost').textContent = formatINR(grandTotal * tariff);
    document.getElementById('anTariffNote').textContent = `@ ${formatINR(tariff, 2)}/kWh`;
    document.getElementById('analyticsChartTitle').textContent = ds.title;
    document.getElementById('analyticsChartSubtitle').textContent = ds.subtitle;

    // Room comparison table
    document.getElementById('analyticsRoomTable').innerHTML = state.rooms.map((room) => {
      const kwh = totalsByRoom[room.id];
      const pct = grandTotal > 0 ? Math.round((kwh / grandTotal) * 100) : 0;
      return `
        <div class="breakdown-row">
          <div class="room-title-row">
            <span class="room-dot" style="background:${room.color};"></span>
            <strong>${room.name}</strong>
          </div>
          <div class="breakdown-right">
            <strong>${kwh.toFixed(1)} kWh (${pct}%)</strong>
            <span>${formatINR(kwh * tariff)} est.</span>
          </div>
        </div>
      `;
    }).join('');

    // Clear highlight button visibility
    const activeAnomaly = SAMPLE_ANOMALIES.find(
      (a) => a.id === state.highlightedAnomalyId && a.period === period
    );
    document.getElementById('clearAnomalyBtn').hidden = !activeAnomaly;

    // Render sample anomaly cards
    const anomalyGrid = document.getElementById('anomalyGrid');
    anomalyGrid.innerHTML = SAMPLE_ANOMALIES.map((a) => {
      const isSelected = a.id === state.highlightedAnomalyId;
      const sevClass = a.severity === 'High' ? 'status-danger' : 'status-warn';
      return `
        <article class="anomaly-card ${isSelected ? 'selected' : ''}">
          <div class="anomaly-head">
            <span class="subtle-tag">${a.roomLabel} · ${a.windowLabel}</span>
            <span class="status-pill ${sevClass}">${a.severity}</span>
          </div>
          <h3 class="anomaly-title">${a.title}</h3>
          <p class="anomaly-desc">${a.desc}</p>
          <div class="anomaly-meta">
            <span class="tabular">+${a.extraKwh.toFixed(2)} kWh (≈ ${formatINR(a.extraKwh * tariff)})</span>
            <button type="button" class="link-btn" data-highlight-anomaly="${a.id}">
              ${isSelected ? 'Highlighted' : 'Highlight →'}
            </button>
          </div>
        </article>
      `;
    }).join('');

    anomalyGrid.querySelectorAll('[data-highlight-anomaly]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = SAMPLE_ANOMALIES.find((a) => a.id === btn.dataset.highlightAnomaly);
        if (!target) return;
        state.highlightedAnomalyId = target.id;
        if (state.analyticsPeriod !== target.period) {
          state.analyticsPeriod = target.period;
          document.querySelectorAll('[data-analytics-period]').forEach((pBtn) => {
            const act = pBtn.dataset.analyticsPeriod === target.period;
            pBtn.classList.toggle('active', act);
            pBtn.setAttribute('aria-selected', String(act));
          });
        }
        renderAnalytics();
        document.getElementById('analyticsMainChart').scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });

    renderAnalyticsCharts(ds, combinedSeries, totalsByRoom, activeAnomaly, forceChartRebuild);
  }

  function renderAnalyticsCharts(ds, combinedSeries, totalsByRoom, activeAnomaly, forceRebuild = false) {
    if (typeof Chart === 'undefined') return;

    // 1. Main Analytics Chart (rebuild only when period/mode/anomaly changes)
    const mainCanvas = document.getElementById('analyticsMainChart');
    const nextSig = `${state.analyticsPeriod}|${state.analyticsMode}|${activeAnomaly ? activeAnomaly.id : 'none'}`;
    if (mainCanvas && (forceRebuild || !charts.analyticsMain || analyticsChartSig !== nextSig)) {
      if (charts.analyticsMain) charts.analyticsMain.destroy();
      analyticsChartSig = nextSig;

      const mode = state.analyticsMode;
      const highlightSet = new Set(activeAnomaly ? activeAnomaly.indices : []);

      let datasets = [];
      let type = 'bar';

      if (mode === 'stacked') {
        type = 'bar';
        datasets = state.rooms.map((r) => ({
          label: r.name,
          data: ds[r.id],
          backgroundColor: ds.labels.map((_, idx) => {
            if (!activeAnomaly) return r.color;
            if (highlightSet.has(idx) && r.id === activeAnomaly.roomId) return '#d97706';
            if (highlightSet.has(idx)) return r.color;
            return `${r.color}44`;
          }),
          borderRadius: 4,
          stack: 'total',
        }));
      } else if (mode === 'compare') {
        type = 'line';
        datasets = state.rooms.map((r) => ({
          label: r.name,
          data: ds[r.id],
          borderColor: r.color,
          backgroundColor: `${r.color}18`,
          borderWidth: 2.3,
          tension: 0.35,
          pointRadius: ds.labels.map((_, idx) =>
            activeAnomaly && highlightSet.has(idx) && r.id === activeAnomaly.roomId ? 7 : 2.5
          ),
          pointBackgroundColor: ds.labels.map((_, idx) =>
            activeAnomaly && highlightSet.has(idx) && r.id === activeAnomaly.roomId ? '#d97706' : r.color
          ),
          fill: false,
        }));
      } else {
        type = 'line';
        datasets = [{
          label: 'Total Household (kWh)',
          data: combinedSeries,
          borderColor: '#059669',
          backgroundColor: 'rgba(16, 185, 129, 0.14)',
          borderWidth: 2.5,
          tension: 0.35,
          fill: true,
          pointRadius: ds.labels.map((_, idx) => (activeAnomaly && highlightSet.has(idx) ? 7 : 3)),
          pointBackgroundColor: ds.labels.map((_, idx) =>
            activeAnomaly && highlightSet.has(idx) ? '#d97706' : '#059669'
          ),
        }];
      }

      charts.analyticsMain = new Chart(mainCanvas.getContext('2d'), {
        type,
        data: { labels: ds.labels, datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: {
              position: 'top',
              align: 'end',
              labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true, color: '#475569', font: { size: 12 } },
            },
            tooltip: {
              backgroundColor: '#0f172a',
              padding: 10,
              cornerRadius: 8,
              callbacks: {
                label: (ctx) => ` ${ctx.dataset.label}: ${ctx.parsed.y.toFixed(2)} kWh`,
              },
            },
          },
          scales: {
            x: {
              stacked: mode === 'stacked',
              grid: { display: false },
              ticks: { color: '#64748b', font: { size: 11 }, maxTicksLimit: 12 },
            },
            y: {
              stacked: mode === 'stacked',
              beginAtZero: true,
              grid: { color: '#edf2ef' },
              ticks: { color: '#64748b', font: { size: 11 }, callback: (v) => `${v} kWh` },
            },
          },
        },
      });
    }

    // 2. Doughnut Room Comparison Chart
    const donutCanvas = document.getElementById('analyticsDonutChart');
    if (donutCanvas) {
      const vals = state.rooms.map((r) => Number(totalsByRoom[r.id].toFixed(2)));
      if (!charts.analyticsDonut) {
        charts.analyticsDonut = new Chart(donutCanvas.getContext('2d'), {
          type: 'doughnut',
          data: {
            labels: state.rooms.map((r) => r.name),
            datasets: [{
              data: vals,
              backgroundColor: state.rooms.map((r) => r.color),
              borderWidth: 2,
              borderColor: '#ffffff',
              hoverOffset: 6,
            }],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '66%',
            plugins: {
              legend: { display: false },
              tooltip: {
                backgroundColor: '#0f172a',
                padding: 10,
                cornerRadius: 8,
                callbacks: {
                  label: (item) => ` ${item.label}: ${item.parsed.toFixed(1)} kWh`,
                },
              },
            },
          },
        });
      } else {
        charts.analyticsDonut.data.datasets[0].data = vals;
        charts.analyticsDonut.update();
      }
    }
  }

  function renderBillEstimator() {
    const s = state.settings;
    const b = getBillMetrics();

    // Sync controls
    const budgetInput = document.getElementById('budgetInput');
    const budgetSlider = document.getElementById('budgetSlider');
    if (document.activeElement !== budgetInput) budgetInput.value = s.budget;
    budgetSlider.value = Math.min(15000, Math.max(500, s.budget));
    document.getElementById('budgetSliderLabel').textContent = formatINR(s.budget);

    const tariffInput = document.getElementById('tariffInput');
    if (document.activeElement !== tariffInput) tariffInput.value = s.tariff;
    document.getElementById('tariffSliderLabel').textContent = `${formatINR(s.tariff, 2)} / kWh`;

    document.getElementById('cycleDaySlider').value = s.cycleDay;
    document.getElementById('cycleDayInput').value = s.cycleDay;
    document.getElementById('cycleDayLabel').textContent = `Day ${s.cycleDay} of 30`;
    document.getElementById('fixedChargeToggle').checked = s.includeFixedCharge;

    // Highlight active preset chips
    document.querySelectorAll('[data-budget-preset]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.budgetPreset) === s.budget);
    });
    document.querySelectorAll('[data-tariff-preset]').forEach((btn) => {
      btn.classList.toggle('active', Math.abs(Number(btn.dataset.tariffPreset) - s.tariff) < 0.01);
    });

    // Summary KPIs
    document.getElementById('billProjectedValue').textContent = formatINR(b.projectedBill);
    document.getElementById('billProjectedSub').textContent =
      `${Math.round(b.projectedKwh)} kWh projected across 30 days` + (s.includeFixedCharge ? ` (incl. ₹${FIXED_CHARGE_INR} fixed fee)` : '');

    const badge = document.getElementById('billBudgetBadge');
    const fill = document.getElementById('billProgressFill');
    const wrap = document.getElementById('billProgressWrap');
    const guidance = document.getElementById('billGuidanceBox');

    const clamped = Math.min(100, Math.max(0, b.budgetPct));
    fill.style.width = `${clamped.toFixed(1)}%`;
    wrap.setAttribute('aria-valuenow', String(Math.round(clamped)));

    if (b.budgetPct > 100) {
      badge.textContent = 'Over Budget';
      badge.className = 'status-pill status-danger';
      fill.className = 'progress-fill danger';
      guidance.className = 'guidance-callout danger';
      guidance.innerHTML = `Projected spend exceeds your <strong>${formatINR(s.budget)}</strong> budget by <strong>${formatINR(Math.abs(b.remainingBudget))}</strong>. To recover, try keeping usage near <strong>${b.remainingAllowedKwhPerDay.toFixed(1)} kWh/day</strong> for the remaining ${b.remainingDays} days.`;
    } else if (b.budgetPct >= 80) {
      badge.textContent = 'Approaching Budget';
      badge.className = 'status-pill status-warn';
      fill.className = 'progress-fill warn';
      guidance.className = 'guidance-callout warn';
      guidance.innerHTML = `You are tracking close to your budget (${Math.round(b.budgetPct)}% projected). Keeping daily consumption under <strong>${b.remainingAllowedKwhPerDay.toFixed(1)} kWh/day</strong> over the next ${b.remainingDays} days keeps you safely within <strong>${formatINR(s.budget)}</strong>.`;
    } else {
      badge.textContent = 'Within Budget';
      badge.className = 'status-pill status-good';
      fill.className = 'progress-fill';
      guidance.className = 'guidance-callout';
      guidance.innerHTML = `Great pacing! Projected spending leaves <strong>${formatINR(b.remainingBudget)}</strong> in headroom below your budget. Your daily allowance is <strong>${b.dailyTargetKwh.toFixed(1)} kWh/day</strong> across the 30-day cycle.`;
    }

    document.getElementById('billPctText').textContent = `${Math.round(b.budgetPct)}% of ${formatINR(s.budget)} budget`;
    document.getElementById('billDeltaText').textContent =
      b.remainingBudget >= 0
        ? `${formatINR(b.remainingBudget)} remaining`
        : `${formatINR(Math.abs(b.remainingBudget))} over budget`;

    document.getElementById('billMtdCost').textContent = formatINR(b.mtdCost);
    document.getElementById('billAvgDailyCost').textContent = `${formatINR(b.avgDailyCost, 0)}/day`;
    document.getElementById('billAllowedKwh').textContent = `${b.dailyTargetKwh.toFixed(1)} kWh/day`;

    // Room-wise projected bill table
    const roomRows = state.rooms.map((room) => {
      const mtd = getRoomMtdKwh(room);
      const proj = (mtd / s.cycleDay) * 30;
      const share = b.projectedKwh > 0 ? Math.round((proj / b.projectedKwh) * 100) : 0;
      const cost = proj * s.tariff;
      return `
        <tr>
          <td>
            <div class="room-title-row">
              <span class="room-dot" style="background:${room.color};"></span>
              <strong>${room.name}</strong>
            </div>
          </td>
          <td class="num">${mtd.toFixed(1)} kWh</td>
          <td class="num">${proj.toFixed(1)} kWh</td>
          <td class="num">${share}%</td>
          <td class="num"><strong>${formatINR(cost)}</strong></td>
        </tr>
      `;
    }).join('');
    document.getElementById('billRoomTableBody').innerHTML = roomRows;

    // Tariff sensitivity table
    const sampleRates = [5.0, 6.0, 7.0, 8.5, 10.0];
    document.getElementById('tariffSensitivityBody').innerHTML = sampleRates.map((rate) => {
      const est = b.projectedKwh * rate + b.fixedFee;
      const diff = s.budget - est;
      const isClosest = Math.abs(rate - s.tariff) < 0.35;
      return `
        <tr class="${isClosest ? 'active-row' : ''}">
          <td>${formatINR(rate, 2)} / kWh ${isClosest ? '(current)' : ''}</td>
          <td class="num">${formatINR(est)}</td>
          <td class="num">${diff >= 0 ? `+${formatINR(diff)} left` : `${formatINR(Math.abs(diff))} over`}</td>
        </tr>
      `;
    }).join('');

    renderBillChart(b);
  }

  function renderBillChart(b) {
    const canvas = document.getElementById('billComparisonChart');
    if (!canvas || typeof Chart === 'undefined') return;

    const data = [Math.round(b.mtdCost), Math.round(b.projectedBill), Math.round(state.settings.budget)];
    const colors = [
      '#0284c7',
      b.budgetPct > 100 ? '#dc2626' : b.budgetPct >= 80 ? '#d97706' : '#059669',
      '#94a3b8',
    ];

    if (!charts.bill) {
      charts.bill = new Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
          labels: ['Accrued MTD', 'Projected Month', 'Monthly Budget'],
          datasets: [{
            data,
            backgroundColor: colors,
            borderRadius: 7,
            barThickness: 26,
          }],
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#0f172a',
              padding: 10,
              cornerRadius: 8,
              callbacks: {
                label: (item) => ` ${formatINR(item.parsed.x)}`,
              },
            },
          },
          scales: {
            x: {
              beginAtZero: true,
              grid: { color: '#edf2ef' },
              ticks: {
                color: '#64748b',
                font: { size: 11 },
                callback: (v) => `₹${Number(v).toLocaleString('en-IN')}`,
              },
            },
            y: {
              grid: { display: false },
              ticks: { color: '#0f172a', font: { size: 12, weight: '600' } },
            },
          },
        },
      });
    } else {
      charts.bill.data.datasets[0].data = data;
      charts.bill.data.datasets[0].backgroundColor = colors;
      charts.bill.update();
    }
  }

  function renderRecommendations(recs) {
    const topRoom = getTopRoomByLiveWatts();
    const totalW = Math.max(1, getTotalWatts());
    const topShare = Math.round((topRoom.currentWatts / totalW) * 100);
    const topEstMo = (getRoomMtdKwh(topRoom) / state.settings.cycleDay) * 30 * state.settings.tariff;

    document.getElementById('recTopRoomName').textContent = topRoom.name;
    document.getElementById('recTopRoomDesc').textContent =
      `Accounts for ${topShare}% of current simulated household demand. Addressing loads here yields the fastest bill reduction.`;
    document.getElementById('recTopRoomWatts').textContent = formatWatts(topRoom.currentWatts);
    document.getElementById('recTopRoomKwh').textContent = `${topRoom.todayKwh.toFixed(2)} kWh`;
    document.getElementById('recTopRoomBill').textContent = formatINR(topEstMo);

    // Savings tracker
    const totalPotInr = recs.reduce((sum, r) => sum + r.saveInr, 0);
    const totalPotKwh = recs.reduce((sum, r) => sum + r.saveKwh, 0);
    const appliedList = recs.filter((r) => state.settings.appliedRecs.includes(r.id));
    const appliedInr = appliedList.reduce((sum, r) => sum + r.saveInr, 0);
    const appliedPct = totalPotInr > 0 ? Math.min(100, (appliedInr / totalPotInr) * 100) : 0;

    document.getElementById('recPotentialTotal').textContent = `${formatINR(totalPotInr)} / mo`;
    document.getElementById('recPotentialKwh').textContent =
      `Up to ${totalPotKwh} kWh/month in estimated prototype savings`;
    document.getElementById('recAppliedBar').style.width = `${appliedPct.toFixed(1)}%`;
    document.getElementById('recAppliedSummary').textContent = `${appliedList.length} of ${recs.length} applied`;
    document.getElementById('recAppliedSavings').textContent = `${formatINR(appliedInr)}/mo tracked`;

    // Filter cards
    const filter = state.recFilter;
    const filtered = recs.filter((r) => {
      if (filter === 'all') return true;
      if (filter === 'high') return r.impact === 'high';
      if (filter === 'applied') return state.settings.appliedRecs.includes(r.id);
      return r.roomId === filter;
    });

    const grid = document.getElementById('recCardsGrid');
    if (!filtered.length) {
      grid.innerHTML = `<div class="rec-empty">No recommendations match the selected filter. Try switching to <strong>All</strong>.</div>`;
      return;
    }

    grid.innerHTML = filtered.map((rec) => {
      const isApplied = state.settings.appliedRecs.includes(rec.id);
      const impactCls = rec.impact === 'high' ? 'status-danger' : rec.impact === 'medium' ? 'status-warn' : 'status-good';
      const impactText = rec.impact.charAt(0).toUpperCase() + rec.impact.slice(1) + ' Impact';

      return `
        <article class="card rec-card ${isApplied ? 'applied' : ''}">
          <div class="rec-card-top">
            <div class="rec-tags">
              <span class="status-pill ${impactCls}">${impactText}</span>
              <span class="subtle-tag">${rec.roomLabel}</span>
            </div>
            <span class="rec-saving-pill tabular">Save ~${formatINR(rec.saveInr)}/mo</span>
          </div>
          <h3 class="rec-card-title">${rec.title}</h3>
          <p class="rec-card-body">${rec.body}</p>
          <div class="rec-card-foot">
            <span class="rec-kwh-note">Est. ${rec.saveKwh} kWh/mo saved</span>
            <button type="button" class="btn btn-sm ${isApplied ? 'btn-secondary' : 'btn-primary'}" data-toggle-rec="${rec.id}">
              ${isApplied ? '✓ Applied (Undo)' : 'Mark as Applied'}
            </button>
          </div>
        </article>
      `;
    }).join('');

    grid.querySelectorAll('[data-toggle-rec]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.toggleRec;
        const idx = state.settings.appliedRecs.indexOf(id);
        if (idx >= 0) {
          state.settings.appliedRecs.splice(idx, 1);
          showToast('Recommendation marked active again');
        } else {
          state.settings.appliedRecs.push(id);
          showToast('Tracked as applied (simulated savings)');
        }
        saveSettings();
        renderAll();
      });
    });
  }

  // =========================================================================
  // Event Binding
  // =========================================================================
  function bindEvents() {
    // Navigation buttons
    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        navigateTo(el.dataset.nav);
      });
    });

    // Mobile drawer
    document.getElementById('mobileMenuBtn').addEventListener('click', openMobileMenu);
    document.getElementById('sidebarBackdrop').addEventListener('click', closeMobileMenu);

    // Inspect top room buttons
    document.getElementById('dashInspectTopRoom').addEventListener('click', () => {
      navigateTo('rooms', { roomId: getTopRoomByLiveWatts().id });
    });
    document.getElementById('recInspectTopBtn').addEventListener('click', () => {
      navigateTo('rooms', { roomId: getTopRoomByLiveWatts().id });
    });

    // Pause / Resume simulation
    document.getElementById('toggleSimBtn').addEventListener('click', () => {
      state.simRunning = !state.simRunning;
      if (state.simRunning) {
        startSimulationLoop();
        showToast('Live simulated updates resumed');
      } else {
        stopSimulationLoop();
        showToast('Live simulated updates paused');
      }
      updateSidebarMeta();
    });

    // Manual single tick refresh
    document.getElementById('manualRefreshBtn').addEventListener('click', () => {
      stepSimulation();
      showToast('Generated next simulated reading');
    });

    // Dashboard chart metric switch
    document.querySelectorAll('[data-dash-chart]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.dashChartMode = btn.dataset.dashChart;
        document.querySelectorAll('[data-dash-chart]').forEach((b) => {
          const act = b === btn;
          b.classList.toggle('active', act);
          b.setAttribute('aria-selected', String(act));
        });
        renderDashChart();
      });
    });

    // Room chart range switch
    document.querySelectorAll('[data-room-range]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.roomChartRange = btn.dataset.roomRange;
        document.querySelectorAll('[data-room-range]').forEach((b) => {
          const act = b === btn;
          b.classList.toggle('active', act);
          b.setAttribute('aria-selected', String(act));
        });
        const room = state.rooms.find((r) => r.id === state.selectedRoomId) || state.rooms[0];
        renderRoomDetailChart(room);
      });
    });

    // Analytics period switch
    document.querySelectorAll('[data-analytics-period]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.analyticsPeriod = btn.dataset.analyticsPeriod;
        document.querySelectorAll('[data-analytics-period]').forEach((b) => {
          const act = b === btn;
          b.classList.toggle('active', act);
          b.setAttribute('aria-selected', String(act));
        });
        renderAnalytics();
      });
    });

    // Analytics chart style switch
    document.querySelectorAll('[data-analytics-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.analyticsMode = btn.dataset.analyticsMode;
        document.querySelectorAll('[data-analytics-mode]').forEach((b) => {
          const act = b === btn;
          b.classList.toggle('active', act);
          b.setAttribute('aria-selected', String(act));
        });
        renderAnalytics();
      });
    });

    // Clear anomaly highlight
    document.getElementById('clearAnomalyBtn').addEventListener('click', () => {
      state.highlightedAnomalyId = null;
      renderAnalytics(true);
    });

    // Bill Estimator controls
    const budgetInput = document.getElementById('budgetInput');
    const budgetSlider = document.getElementById('budgetSlider');
    const updateBudget = (val, clampLow = true) => {
      const n = Number(val);
      if (!Number.isFinite(n) || (!clampLow && n < 500)) return;
      const next = clampNum(n, 500, 50000, state.settings.budget);
      state.settings.budget = Math.round(next);
      saveSettings();
      renderAll();
    };
    budgetInput.addEventListener('input', () => updateBudget(budgetInput.value, false));
    budgetInput.addEventListener('change', () => updateBudget(budgetInput.value, true));
    budgetSlider.addEventListener('input', () => updateBudget(budgetSlider.value, true));
    document.querySelectorAll('[data-budget-preset]').forEach((btn) => {
      btn.addEventListener('click', () => updateBudget(btn.dataset.budgetPreset, true));
    });

    const tariffInput = document.getElementById('tariffInput');
    const updateTariff = (val, clampLow = true) => {
      const n = Number(val);
      if (!Number.isFinite(n) || (!clampLow && n < 1)) return;
      const next = clampNum(n, 1, 25, state.settings.tariff);
      state.settings.tariff = Math.round(next * 100) / 100;
      saveSettings();
      renderAll();
    };
    tariffInput.addEventListener('input', () => updateTariff(tariffInput.value, false));
    tariffInput.addEventListener('change', () => updateTariff(tariffInput.value, true));
    document.querySelectorAll('[data-tariff-preset]').forEach((btn) => {
      btn.addEventListener('click', () => updateTariff(btn.dataset.tariffPreset, true));
    });

    const cycleSlider = document.getElementById('cycleDaySlider');
    const cycleInput = document.getElementById('cycleDayInput');
    const updateCycle = (val) => {
      state.settings.cycleDay = Math.round(clampNum(val, 1, 30, state.settings.cycleDay));
      saveSettings();
      renderAll();
    };
    cycleSlider.addEventListener('input', () => updateCycle(cycleSlider.value));
    cycleInput.addEventListener('input', () => updateCycle(cycleInput.value));

    document.getElementById('fixedChargeToggle').addEventListener('change', (e) => {
      state.settings.includeFixedCharge = e.target.checked;
      saveSettings();
      renderAll();
    });

    document.getElementById('resetSettingsBtn').addEventListener('click', () => {
      state.settings = {
        ...DEFAULT_SETTINGS,
        appliedRecs: [...state.settings.appliedRecs],
      };
      saveSettings();
      renderAll();
      showToast('Budget and tariff reset to defaults');
    });

    // Recommendation filters
    document.querySelectorAll('[data-rec-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.recFilter = btn.dataset.recFilter;
        document.querySelectorAll('[data-rec-filter]').forEach((b) => {
          const act = b === btn;
          b.classList.toggle('active', act);
          b.setAttribute('aria-selected', String(act));
        });
        renderRecommendations(buildRecommendations());
      });
    });

    document.getElementById('resetRecsBtn').addEventListener('click', () => {
      state.settings.appliedRecs = [];
      saveSettings();
      renderAll();
      showToast('Cleared applied recommendation tracking');
    });

    // Keyboard escape closes mobile drawer
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeMobileMenu();
    });

    // Hash change sync
    window.addEventListener('hashchange', () => {
      const target = window.location.hash.replace('#', '');
      if (VIEW_META[target] && target !== state.activeView) {
        navigateTo(target);
      }
    });
  }

  function startSimulationLoop() {
    stopSimulationLoop();
    state.simTimer = setInterval(stepSimulation, SIM_INTERVAL_MS);
  }

  function stopSimulationLoop() {
    if (state.simTimer) {
      clearInterval(state.simTimer);
      state.simTimer = null;
    }
  }

  // =========================================================================
  // Initialize
  // =========================================================================
  function init() {
    seedInitialHistory();
    bindEvents();

    const initialHash = window.location.hash.replace('#', '');
    navigateTo(VIEW_META[initialHash] ? initialHash : 'dashboard');

    if (state.simRunning) {
      startSimulationLoop();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
