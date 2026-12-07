// MAIN APPLICATION CONTROLLER FOR 3115: UNDERGROUND INTELLIGENCE (EXPANDED EDITION)
(function () {
  'use strict';

  const LORE = window.LORE3115;
  const AUDIO = window.Audio3115;
  const TURBINE = window.Turbine3115;
  const ORACLE = window.Oracle3115;
  const TACTICS = window.Tactics3115;
  const META = window.MetaLogic3115;
  const ULTRA = window.UltraHard3115;

  const STORAGE_KEY = 'parade3115_cognitive_save_v2';

  function getTodayKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}${m}${d}`;
  }

  const defaultSave = () => ({
    gur: 0,
    turbineDone: {},
    oracleDone: {},
    tacticsDone: {},
    metaDone: {},
    ultraDone: {},
    procClears: { turbine: 0, oracle: 0, tactics: 0 },
    unlockedInsights: [],
    achievements: [],
    daily: { date: getTodayKey(), turbine: false, oracle: false, tactics: false, trioRewarded: false },
    dailyStreak: 0,
    lastDailyCompleteDate: null,
    ownedShop: ['theme_neon', 'beat_base'],
    activeTheme: 'theme_neon',
    activeBeat: 'beat_base',
    minerLevel: 0,
    consumables: { extra_probe: 0, extra_slot: 0 },
    shopBought: false
  });

  function loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('parade3115_cognitive_save_v1');
      if (!raw) return defaultSave();
      const parsed = { ...defaultSave(), ...JSON.parse(raw) };
      const today = getTodayKey();
      if (!parsed.daily || parsed.daily.date !== today) {
        parsed.daily = { date: today, turbine: false, oracle: false, tactics: false, trioRewarded: false };
      }
      return parsed;
    } catch {
      return defaultSave();
    }
  }

  function persistSave() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(app.save));
    } catch {}
  }

  const app = {
    tab: 'hub',
    save: loadSave(),
    codexTab: 'radar', // radar | insights | chars | artifacts

    // Turbine session
    tAct: 1,
    tIdx: 0,
    tCustom: null,
    tDailyMode: false,
    tPlaced: {},
    tTool: 'MIRROR',
    tWinShown: false,
    tProcTier: 2,

    // Oracle session
    oAct: 1,
    oIdx: 0,
    oCustom: null,
    oDailyMode: false,
    oHyp: [1, 1, 1, 1],
    oSelectedOracles: [],
    oHistory: [],
    oNoteMode: false,
    oNotes: {},
    oCrossedLaws: {},
    oAttemptsLeft: 2,
    oLost: false,
    oWon: false,
    oProcTier: 2,
    oBonusRounds: 0,

    // Tactics session
    xAct: 1,
    xIdx: 0,
    xCustom: null,
    xDailyMode: false,
    xState: null,
    xUndo: [],
    xSelAllyId: null,
    xMode: 'move',
    xSwapFirstId: null,
    xLog: [],

    // Meta-Logic Axioms session
    mAct: 1,
    mIdx: 0,
    mState: null,
    mUndo: [],
    mWinShown: false,

    // Ultra-Hardcore Separate Game session
    uIdx: 0,
    uMain: [],
    uF1: [],
    uRep: 1,
    uTargetBuf: 'MAIN',
    uTimeline: null,
    uTick: 0,
    uPlayTimer: null,
    uBonusMain: 0
  };

  // ---------- SCORE, PROFILE & ACHIEVEMENTS ----------
  function computeProfile() {
    const tCount = Object.keys(app.save.turbineDone).length;
    const oCount = Object.keys(app.save.oracleDone).length;
    const xCount = Object.keys(app.save.tacticsDone).length;
    const mCount = Object.keys(app.save.metaDone).length;
    const uCount = Object.keys(app.save.ultraDone || {}).length;

    const tStars = Object.values(app.save.turbineDone).reduce((a, b) => a + (b.stars || 1), 0);
    const oStars = Object.values(app.save.oracleDone).reduce((a, b) => a + (b.stars || 1), 0);
    const xStars = Object.values(app.save.tacticsDone).reduce((a, b) => a + (b.stars || 1), 0);
    const mStars = Object.values(app.save.metaDone).reduce((a, b) => a + (b.stars || 1), 0);

    const systems = Math.min(100, Math.round(tCount * 4.5 + app.save.procClears.turbine * 5 + tStars * 1.2));
    const deduction = Math.min(100, Math.round(oCount * 4.5 + app.save.procClears.oracle * 5 + oStars * 1.2));
    const strategy = Math.min(100, Math.round(xCount * 4.5 + app.save.procClears.tactics * 5 + xStars * 1.2 + uCount * 5));
    const metalogic = Math.min(100, Math.round(mCount * 7.5 + mStars * 1.2));

    const totalStars = tStars + oStars + xStars + mStars;
    const maxStars = (tCount + oCount + xCount + mCount) * 2;
    const efficiency = maxStars > 0 ? Math.round((totalStars / maxStars) * 100) : 0;

    const iqScore =
      (tCount + oCount + xCount + mCount) * 95 +
      uCount * 220 +
      (app.save.procClears.turbine + app.save.procClears.oracle + app.save.procClears.tactics) * 85 +
      totalStars * 35 +
      app.save.achievements.length * 40;

    return {
      tCount, oCount, xCount, mCount, uCount,
      totalDone: tCount + oCount + xCount + mCount,
      systems, deduction, strategy, metalogic, efficiency,
      iqScore,
      rank: LORE.getRank(iqScore)
    };
  }

  function checkAchievements() {
    const prof = computeProfile();
    const totalProc = app.save.procClears.turbine + app.save.procClears.oracle + app.save.procClears.tactics;
    const conditions = {
      first_blood: prof.totalDone >= 1 || totalProc >= 1,
      daily_1: app.save.daily.turbine || app.save.daily.oracle || app.save.daily.tactics,
      daily_trio: app.save.daily.turbine && app.save.daily.oracle && app.save.daily.tactics,
      t_act1: [1, 2, 3, 4, 5, 6].every(n => !!app.save.turbineDone[`t${n}`]),
      t_all: prof.tCount >= 18,
      o_act1: [1, 2, 3, 4, 5, 6].every(n => !!app.save.oracleDone[`o${n}`]),
      o_all: prof.oCount >= 18,
      x_act1: [1, 2, 3, 4, 5, 6].every(n => !!app.save.tacticsDone[`tac${n}`]),
      x_all: prof.xCount >= 18,
      m_act1: prof.mCount >= 4,
      m_all: prof.mCount >= 12,
      proc_5: totalProc >= 5,
      gur_1000: app.save.gur >= 1000,
      iq_3115: prof.iqScore >= 3115,
      uh_1: prof.uCount >= 1,
      uh_all: prof.uCount >= 8,
      shop_buyer: !!app.save.shopBought
    };

    const newlyUnlocked = [];
    for (const ach of LORE.ACHIEVEMENTS) {
      if (conditions[ach.id] && !app.save.achievements.includes(ach.id)) {
        app.save.achievements.push(ach.id);
        app.save.gur += ach.reward;
        newlyUnlocked.push(ach);
      }
    }
    return newlyUnlocked;
  }

  function applyShopPrefs() {
    document.body.dataset.theme = app.save.activeTheme || 'theme_neon';
    AUDIO.setRaveTrack(app.save.activeBeat || 'beat_base');
  }

  function rewardWin(pillar, id, isProcedural, isDaily, stars, insightId) {
    let gurGain = (isProcedural ? 45 : 60) + (stars === 2 ? 25 : 0);
    if (isDaily) {
      const today = getTodayKey();
      if (app.save.daily.date !== today) {
        app.save.daily = { date: today, turbine: false, oracle: false, tactics: false, trioRewarded: false };
      }
      if (!app.save.daily[pillar]) {
        app.save.daily[pillar] = true;
        gurGain += 80;
      }
      if (app.save.daily.turbine && app.save.daily.oracle && app.save.daily.tactics && !app.save.daily.trioRewarded) {
        app.save.daily.trioRewarded = true;
        app.save.dailyStreak++;
        app.save.lastDailyCompleteDate = today;
        gurGain += 150;
      }
    }

    const mult = 1 + (app.save.minerLevel || 0) * 0.25;

    if (!isProcedural && !isDaily) {
      const mapKey = pillar === 'turbine' ? 'turbineDone' : pillar === 'oracle' ? 'oracleDone' : pillar === 'tactics' ? 'tacticsDone' : pillar === 'ultra' ? 'ultraDone' : 'metaDone';
      if (!app.save[mapKey]) app.save[mapKey] = {};
      if (pillar === 'ultra') gurGain = 200;
      const prev = app.save[mapKey][id];
      if (!prev) {
        gurGain = Math.round(gurGain * mult);
        app.save.gur += gurGain;
      } else if (stars > (prev.stars || 1)) {
        gurGain = Math.round(25 * mult);
        app.save.gur += gurGain;
      } else {
        gurGain = Math.round(10 * mult);
        app.save.gur += gurGain;
      }
      app.save[mapKey][id] = { stars: Math.max(stars, prev ? prev.stars : 0) };
    } else {
      gurGain = Math.round(gurGain * mult);
      app.save.procClears[pillar] = (app.save.procClears[pillar] || 0) + 1;
      app.save.gur += gurGain;
    }

    if (insightId && !app.save.unlockedInsights.includes(insightId)) {
      app.save.unlockedInsights.push(insightId);
    }

    const newAchs = checkAchievements();
    persistSave();
    updateHeader();
    return { gurGain, newAchs };
  }

  function updateHeader() {
    const prof = computeProfile();
    document.getElementById('hdrGur').textContent = app.save.gur;
    document.getElementById('hdrRank').textContent = `${prof.rank.badge} ${prof.rank.title} • IQ ${prof.iqScore}`;
  }

  function showModal(html) {
    const ov = document.getElementById('modalOverlay');
    document.getElementById('modalCard').innerHTML = html;
    ov.classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('modalOverlay').classList.add('hidden');
  }

  function setTab(tab) {
    AUDIO.click();
    app.tab = tab;
    document.querySelectorAll('.nav-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    render();
  }

  function renderAchBanner(newAchs) {
    if (!newAchs || newAchs.length === 0) return '';
    return newAchs.map(a => `<div class="tag green" style="margin:3px;">🏆 ${a.icon} ${a.title} (+${a.reward} GUR)</div>`).join('');
  }

  // ---------- DAILY LAUNCHERS (FIXED & DETERMINISTIC) ----------
  function startDailyChallenge(pillar) {
    const todayNum = Number(getTodayKey());
    AUDIO.click();
    if (pillar === 'turbine') {
      const lvl = TURBINE.generateProceduralLevel(3, todayNum + 11);
      loadTurbineLevel(0, lvl, true);
      setTab('turbine');
    } else if (pillar === 'oracle') {
      const c = ORACLE.generateOracleCase(todayNum + 22, 3);
      loadOracleCase(0, c, true);
      setTab('oracle');
    } else if (pillar === 'tactics') {
      const lvl = TACTICS.generateProceduralTactics(3, todayNum + 33);
      loadTacticsLevel(0, lvl, true);
      setTab('tactics');
    }
  }

  // ---------- HUB VIEW ----------
  function renderHub(root) {
    const prof = computeProfile();
    const gurych = prof.iqScore >= 1800 ? LORE.CHARACTERS.dj_gurych : LORE.CHARACTERS.gurych;
    const todayKey = getTodayKey();
    const d = app.save.daily;
    const dailyDoneCount = (d.turbine ? 1 : 0) + (d.oracle ? 1 : 0) + (d.tactics ? 1 : 0);

    root.innerHTML = `
      <div class="card hero-banner">
        <img class="avatar avatar-lg" src="${gurych.img}" alt="${gurych.name}" />
        <div>
          <span class="tag">${prof.rank.badge} ${prof.rank.title}</span>
          <h1 class="h1" style="margin-top:6px;">Штаб Подвала №59</h1>
          <div class="muted">${gurych.quote}</div>
          <div class="small" style="margin-top:6px; color:var(--cyan); font-weight:700;">
            Сюжет: ${prof.totalDone}/66 миссий • Серия дней: 🔥 ${app.save.dailyStreak} • IQ ${prof.iqScore}
          </div>
        </div>
      </div>

      <div class="card card-glow">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <div>
            <span class="tag gold">⚡ Тройной Вызов Дня #${todayKey}</span>
            <div class="h2" style="margin-top:4px;">Задачи дня (${dailyDoneCount}/3)</div>
          </div>
          <span class="tag ${dailyDoneCount === 3 ? 'green' : 'pink'}">${dailyDoneCount === 3 ? '✓ +150 GUR получено' : 'Бонус 3/3: +150 GUR'}</span>
        </div>
        <div class="daily-grid">
          <button class="daily-tile ${d.turbine ? 'done' : ''}" data-daily="turbine">
            <span style="font-size:1.3rem;">🌀</span>
            <strong class="small">Турбина Дня</strong>
            <span class="small ${d.turbine ? 'tag green' : 'muted'}">${d.turbine ? '✓ Готово' : 'Играть →'}</span>
          </button>
          <button class="daily-tile ${d.oracle ? 'done' : ''}" data-daily="oracle">
            <span style="font-size:1.3rem;">🔮</span>
            <strong class="small">Оракул Дня</strong>
            <span class="small ${d.oracle ? 'tag green' : 'muted'}">${d.oracle ? '✓ Готово' : 'Играть →'}</span>
          </button>
          <button class="daily-tile ${d.tactics ? 'done' : ''}" data-daily="tactics">
            <span style="font-size:1.3rem;">♟️</span>
            <strong class="small">Тактика Дня</strong>
            <span class="small ${d.tactics ? 'tag green' : 'muted'}">${d.tactics ? '✓ Готово' : 'Играть →'}</span>
          </button>
        </div>
      </div>

      <div class="card uh-banner">
        <div style="display:flex; gap:12px; align-items:center;">
          <img class="avatar" src="${LORE.CHARACTERS.bigmuk.img}" alt="Бигмук" />
          <div style="flex:1;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span class="tag red">💀 ОТДЕЛЬНАЯ ИГРА • УЛЬТРАХАРДКОР</span>
              <span class="tag gold">${prof.uCount}/8</span>
            </div>
            <div class="h2" style="margin-top:4px;">Сингулярность 3115: Перехват</div>
            <div class="muted small">Автономное программирование бота с циклами и F1 против вращающихся лазеров Рамм. Без права на ошибку!</div>
          </div>
          <button class="btn btn-pink" data-go="ultra">Играть 💀</button>
        </div>
      </div>

      <div class="card">
        <div class="h2">Четыре крыла интеллекта 3115 (66 глав)</div>
        <div class="wing-grid">
          <button class="wing-card" data-go="turbine">
            <img class="avatar" src="${LORE.CHARACTERS.dj_gurych.img}" alt="DJ Гурыч" />
            <div style="flex:1;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong>🌀 Архитектор Дыма</strong>
                <span class="tag">${prof.tCount}/18</span>
              </div>
              <div class="muted small">Волновая логика, порталы Голубя, клапаны Пыхтыча, усилители и парадокс 0/0.</div>
              <div class="wing-progress"><div style="width:${(prof.tCount / 18) * 100}%"></div></div>
            </div>
          </button>

          <button class="wing-card" data-go="oracle">
            <img class="avatar" src="${LORE.CHARACTERS.zhizh.img}" alt="Жиж" />
            <div style="flex:1;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong>🔮 Оракул 3115</strong>
                <span class="tag pink">${prof.oCount}/18</span>
              </div>
              <div class="muted small">24 типа законов, до 625 миров, инверсия Хмурыча и Шеннон-анализ энтропии.</div>
              <div class="wing-progress"><div style="width:${(prof.oCount / 18) * 100}%"></div></div>
            </div>
          </button>

          <button class="wing-card" data-go="tactics">
            <img class="avatar" src="${LORE.CHARACTERS.britven.img}" alt="Бритвень" />
            <div style="flex:1;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong>♟️ Тактика Джихада</strong>
                <span class="tag gold">${prof.xCount}/18</span>
              </div>
              <div class="muted small">7 героев (DJ Гурыч, Сидоров, Епып...), скольжение Жижа, Костюк и Трясцина.</div>
              <div class="wing-progress"><div style="width:${(prof.xCount / 18) * 100}%"></div></div>
            </div>
          </button>

          <button class="wing-card" data-go="meta">
            <img class="avatar" src="${LORE.CHARACTERS.yepyp.img}" alt="Епып" />
            <div style="flex:1;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong>🧬 Аксиомы 3115 (NEW)</strong>
                <span class="tag green">${prof.mCount}/12</span>
              </div>
              <div class="muted small">Переписывание законов реальности: толкай слова, меняй «ТЫ» и плавь стены!</div>
              <div class="wing-progress"><div style="width:${(prof.mCount / 12) * 100}%"></div></div>
            </div>
          </button>
        </div>
      </div>

      <div class="card">
        <div style="display:flex; gap:12px; align-items:center;">
          <img class="avatar" src="${LORE.CHARACTERS.max.img}" alt="Макс" />
          <div style="flex:1;">
            <span class="tag gold">🛒 ЧЁРНЫЙ РЫНОК GUR</span>
            <div class="h2" style="margin-top:4px;">Лавка Макса (баланс: ${app.save.gur} ₿)</div>
            <div class="muted small">Асик-фермы (+% к доходу), сенсоры анализа, козыри, синт-биты и темы подвала!</div>
          </div>
          <button class="btn btn-gold" id="btnHubMarket">Открыть</button>
        </div>
      </div>
    `;

    root.querySelector('#btnHubMarket').addEventListener('click', () => {
      app.codexTab = 'market';
      setTab('codex');
    });

    root.querySelectorAll('[data-go]').forEach(el => {
      el.addEventListener('click', () => setTab(el.dataset.go));
    });
    root.querySelectorAll('[data-daily]').forEach(el => {
      el.addEventListener('click', () => startDailyChallenge(el.dataset.daily));
    });
  }

  // ---------- PILLAR 1: TURBINE UI ----------
  function currentTurbineLevel() {
    return app.tCustom || TURBINE.CAMPAIGN[app.tIdx];
  }

  function loadTurbineLevel(idx, custom = null, isDaily = false) {
    app.tIdx = idx;
    app.tCustom = custom;
    app.tDailyMode = isDaily;
    if (!custom && TURBINE.CAMPAIGN[idx]) app.tAct = TURBINE.CAMPAIGN[idx].act;
    app.tPlaced = {};
    app.tWinShown = false;
    const lvl = currentTurbineLevel();
    app.tTool = Object.keys(lvl.inventory).find(k => lvl.inventory[k] > 0) || 'MIRROR';
  }

  function renderTurbine(root) {
    const lvl = currentTurbineLevel();
    const sim = TURBINE.simulate(lvl, app.tPlaced);
    const char = LORE.CHARACTERS[lvl.character] || LORE.CHARACTERS.gurych;
    const isProc = !!app.tCustom;

    const usedByType = {};
    for (const m of Object.values(app.tPlaced)) usedByType[m.type] = (usedByType[m.type] || 0) + 1;

    const fixedMap = new Map();
    for (const f of lvl.fixed) fixedMap.set(`${f.r},${f.c}`, f);

    const actTabs = [1, 2, 3].map(a => `
      <button class="btn btn-sm ${!isProc && app.tAct === a ? 'btn-primary' : ''}" data-tact="${a}">
        Акт ${a === 1 ? 'I' : a === 2 ? 'II' : 'III'}
      </button>
    `).join('');

    const levelChips = TURBINE.CAMPAIGN
      .map((c, i) => ({ c, i }))
      .filter(x => x.c.act === app.tAct)
      .map(({ c, i }) => {
        const done = !!app.save.turbineDone[c.id];
        const active = !isProc && i === app.tIdx;
        return `<button class="lvl-chip ${active ? 'active' : ''} ${done ? 'done' : ''}" data-tlvl="${i}">${i + 1}${done ? '✓' : ''}</button>`;
      }).join('');

    const glyphMap = { MIRROR: '╱', SPLITTER: '⫰', INVERTER: 'Φ', BOOSTER: '🔋', VALVE: '▷', MERGER: '▶', WHEEL: '□' };
    const moduleButtons = Object.keys(lvl.inventory).map(type => {
      const total = lvl.inventory[type];
      const left = total - (usedByType[type] || 0);
      const info = TURBINE.MODULES[type];
      return `
        <button class="tray-item ${app.tTool === type ? 'active' : ''} ${left <= 0 ? 'empty' : ''}" data-ttool="${type}">
          <span style="font-size:1.1rem; font-weight:900; color:var(--cyan);">${glyphMap[type] || '?'}</span>
          <span class="small" style="font-weight:700;">${info.short}</span>
          <span class="small muted">ост. ${left}</span>
        </button>
      `;
    }).join('');

    let cellsHtml = '';
    for (let r = 0; r < lvl.rows; r++) {
      for (let c = 0; c < lvl.cols; c++) {
        const k = `${r},${c}`;
        const fix = fixedMap.get(k);
        const mod = app.tPlaced[k];
        const cell = sim.cells[r][c];
        let cls = 'cell';
        if (fix && fix.type === 'WALL') cls += ' wall';
        else if (cell.paradox) cls += ' paradox-hit';
        else if (cell.netSum > 0) cls += ' smoke';

        let inner = '';
        if (fix) {
          if (fix.type === 'SOURCE') {
            const p = fix.enemy ? LORE.CHARACTERS[fix.enemy] : LORE.CHARACTERS.gurych;
            const arrow = TURBINE.DIRS[fix.dir].arrow;
            const badgeCls = fix.val > 0 ? 'color:var(--cyan)' : 'color:var(--pink)';
            inner = `<img class="cell-portrait ${fix.val < 0 ? 'enemy' : 'ally'}" src="${p.img}" alt="${p.name}" /><span class="cell-top-badge" style="${badgeCls}">${arrow}${fix.val > 0 ? '+' + fix.val : fix.val}</span>`;
          } else if (fix.type === 'PORTAL') {
            inner = `<span class="module-glyph" style="color:var(--cyan);">🕊️${fix.pair || 'A'}</span>`;
          } else if (fix.type === 'ZAVUCH') {
            const ok = cell.netSum >= 1 || cell.paradox;
            inner = `<img class="cell-portrait ${ok ? 'satisfied' : 'enemy'}" src="${LORE.CHARACTERS.zavuch.img}" alt="Завуч" /><span class="cell-badge" style="color:${ok ? 'var(--green)' : 'var(--muted)'}">${ok ? '✓ДЫМ' : '💨≥1'}</span>`;
          } else if (fix.type === 'RAMM') {
            const ok = fix.req === 'PARADOX' ? (cell.paradox || (cell.hasPos && cell.hasNeg)) : cell.netSum >= fix.req;
            const img = ok ? LORE.CHARACTERS.ramm2.img : LORE.CHARACTERS.ramm.img;
            const lbl = fix.req === 'PARADOX' ? '0/0' : `≥+${fix.req}`;
            inner = `<img class="cell-portrait ${ok ? 'satisfied' : 'enemy'}" src="${img}" alt="Рамм" /><span class="cell-badge" style="color:${ok ? 'var(--green)' : 'var(--red)'}">${ok ? '💥' : '⚡' + lbl}</span>`;
          } else if (fix.type === 'SENSOR') {
            const ok = cell.netSum === 0 && !cell.paradox;
            inner = `<img class="cell-portrait ${ok ? 'satisfied' : 'enemy'}" src="${LORE.CHARACTERS.kostyuk.img}" alt="Датчик" /><span class="cell-badge" style="color:${ok ? 'var(--green)' : 'var(--red)'}">${ok ? '🔇0' : cell.netSum}</span>`;
          }
        } else if (mod) {
          let glyph = '';
          if (mod.type === 'MIRROR') glyph = mod.rot === 0 ? '╱' : '╲';
          else if (mod.type === 'SPLITTER') glyph = '⫰';
          else if (mod.type === 'INVERTER') glyph = 'Φ';
          else if (mod.type === 'BOOSTER') glyph = '⚡+1';
          else if (mod.type === 'VALVE') glyph = '▷' + TURBINE.DIRS[mod.rot || 0].arrow;
          else if (mod.type === 'MERGER') glyph = '⊕' + TURBINE.DIRS[mod.rot || 0].arrow;
          else if (mod.type === 'WHEEL') glyph = '□';
          inner = `<span class="module-glyph" style="color:var(--gold); font-size:${lvl.rows >= 7 ? '1rem' : '1.25rem'};">${glyph}</span>`;
        } else if (cell.netSum !== 0 || cell.paradox) {
          const txt = cell.paradox ? '0/0' : (cell.netSum > 0 ? `+${cell.netSum}` : `${cell.netSum}`);
          const col = cell.paradox ? 'var(--gold)' : (cell.netSum > 0 ? 'var(--cyan)' : 'var(--pink)');
          inner = `<span class="small" style="font-weight:800; opacity:0.85; color:${col}; z-index:4;">${txt}</span>`;
        }

        cellsHtml += `<div class="${cls}" data-tcell="${r},${c}">${inner}</div>`;
      }
    }

    const step = 100 / lvl.cols;
    const stepY = 100 / lvl.rows;
    let svgLines = '';
    for (let r = 0; r < lvl.rows; r++) {
      for (let c = 0; c < lvl.cols; c++) {
        const cell = sim.cells[r][c];
        const cx = (c + 0.5) * step;
        const cy = (r + 0.5) * stepY;
        for (const b of cell.beams) {
          const col = b.paradox ? '#fbbf24' : (b.val > 0 ? '#38bdf8' : '#f43f8e');
          const w = b.paradox ? 2.4 : Math.min(2.6, 1.1 + Math.abs(b.val) * 0.4);
          if (b.fromDir !== null) {
            const enterDir = (b.fromDir + 2) % 4;
            svgLines += `<line x1="${cx + TURBINE.DIRS[enterDir].dc * step * 0.5}" y1="${cy + TURBINE.DIRS[enterDir].dr * stepY * 0.5}" x2="${cx}" y2="${cy}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" class="beam-anim" />`;
          }
          if (b.toDir !== null) {
            svgLines += `<line x1="${cx}" y1="${cy}" x2="${cx + TURBINE.DIRS[b.toDir].dc * step * 0.5}" y2="${cy + TURBINE.DIRS[b.toDir].dr * stepY * 0.5}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" class="beam-anim" />`;
          }
        }
      }
    }

    const toolDesc = app.tTool === 'ERASE'
      ? 'Режим удаления: нажми на модуль, чтобы забрать его.'
      : `${TURBINE.MODULES[app.tTool].name}: ${TURBINE.MODULES[app.tTool].desc}`;

    const targetsChecklist = sim.targetResults.map(tr => {
      const name = tr.item.type === 'ZAVUCH' ? 'Завуч (дым ≥+1)' : tr.item.type === 'SENSOR' ? 'Датчик (=0)' : `Рамм (${tr.item.req === 'PARADOX' ? '0/0' : '≥+' + tr.item.req})`;
      return `<span class="tag ${tr.ok ? 'green' : 'red'}">${tr.ok ? '✓' : '○'} ${name}</span>`;
    }).join(' ');

    root.innerHTML = `
      <div class="act-tabs">${actTabs}</div>
      <div class="level-strip">
        ${levelChips}
        <button class="lvl-chip ${isProc ? 'active' : ''}" id="btnProcTurbine">∞ Генератор (Т${app.tProcTier})</button>
      </div>

      <div class="desktop-split">
        <div class="card">
          <div class="board-wrap">
            <div class="board-grid" style="grid-template-columns:repeat(${lvl.cols},1fr); grid-template-rows:repeat(${lvl.rows},1fr);">${cellsHtml}</div>
            <svg class="board-svg" viewBox="0 0 100 100" preserveAspectRatio="none">${svgLines}</svg>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-top:10px; gap:8px; flex-wrap:wrap;">
            <span class="small muted">Модулей: <strong>${sim.usedCount}</strong> (Оптимум ≤${lvl.par})</span>
            <div class="btn-row">
              <button class="btn btn-sm" id="btnTurbineTier">Т${app.tProcTier}</button>
              <button class="btn btn-sm" id="btnTurbineHelp">❓</button>
              <button class="btn btn-sm" id="btnTurbineReset">↺ Сброс</button>
            </div>
          </div>
        </div>

        <div style="display:flex; flex-direction:column; gap:10px;">
          <div class="card">
            <div style="display:flex; gap:10px; align-items:center;">
              <img class="avatar" src="${char.img}" alt="${char.name}" />
              <div>
                <span class="tag">${app.tDailyMode ? '📅 ЗАДАЧА ДНЯ' : lvl.concept}</span>
                <div class="h2" style="margin-top:4px;">${lvl.title}</div>
              </div>
            </div>
            <p class="muted" style="margin:8px 0 8px;">${lvl.brief}</p>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">${targetsChecklist}</div>
          </div>

          <div class="card">
            <div class="small" style="font-weight:800; margin-bottom:6px;">МОДУЛИ (тап по модулю на поле — поворот)</div>
            <div class="tray">
              ${moduleButtons}
              <button class="tray-item ${app.tTool === 'ERASE' ? 'active' : ''}" data-ttool="ERASE">
                <span style="font-size:1.1rem;">🧹</span>
                <span class="small" style="font-weight:700;">Снять</span>
              </button>
            </div>
            <div class="small muted" style="margin-top:8px;">${toolDesc}</div>
          </div>
        </div>
      </div>
    `;

    root.querySelectorAll('[data-tact]').forEach(b => {
      b.addEventListener('click', () => {
        AUDIO.click();
        app.tAct = Number(b.dataset.tact);
        const firstIdx = TURBINE.CAMPAIGN.findIndex(x => x.act === app.tAct);
        if (firstIdx >= 0) loadTurbineLevel(firstIdx);
        render();
      });
    });

    root.querySelectorAll('[data-tlvl]').forEach(b => {
      b.addEventListener('click', () => {
        AUDIO.click();
        loadTurbineLevel(Number(b.dataset.tlvl));
        render();
      });
    });

    root.querySelector('#btnTurbineTier').addEventListener('click', () => {
      AUDIO.click();
      app.tProcTier = (app.tProcTier % 4) + 1;
      render();
    });

    root.querySelector('#btnProcTurbine').addEventListener('click', () => {
      AUDIO.click();
      loadTurbineLevel(app.tIdx, TURBINE.generateProceduralLevel(app.tProcTier));
      render();
    });

    root.querySelector('#btnTurbineReset').addEventListener('click', () => {
      AUDIO.remove();
      app.tPlaced = {};
      app.tWinShown = false;
      render();
    });

    root.querySelector('#btnTurbineHelp').addEventListener('click', () => {
      showModal(`
        <div class="h1">🌀 Механики Турбины 3115</div>
        <ul class="muted" style="padding-left:18px; display:grid; gap:6px;">
          <li><strong>Голубой (+)</strong> — дым/бас; <strong>Розовый (−)</strong> — ультразвук Костюк.</li>
          <li><strong>Сплиттер (⫰)</strong> делит |силу ≥ 2| пополам в перпендикулярах. <strong>Усилитель (🔋)</strong> добавляет ±1.</li>
          <li><strong>Клапан Пыхтыча (▷)</strong> пропускает волну только по стрелке.</li>
          <li><strong>Гуринголубь (🕊️A ↔ 🕊️A)</strong> телепортирует луч сквозь стены!</li>
          <li><strong>Колесо Епыпа (□)</strong>: столкновение + и − даёт <strong>Парадокс 0/0</strong> в 4 стороны.</li>
        </ul>
        <button class="btn btn-primary" style="width:100%;" id="mClose">Понятно!</button>
      `);
      document.getElementById('mClose').addEventListener('click', closeModal);
    });

    root.querySelectorAll('[data-ttool]').forEach(b => {
      b.addEventListener('click', () => { AUDIO.click(); app.tTool = b.dataset.ttool; render(); });
    });

    root.querySelectorAll('[data-tcell]').forEach(el => {
      const k = el.dataset.tcell;
      el.addEventListener('click', () => {
        if (fixedMap.has(k)) return;
        const existing = app.tPlaced[k];
        if (app.tTool === 'ERASE') {
          if (existing) { delete app.tPlaced[k]; AUDIO.remove(); render(); }
          return;
        }
        if (existing) {
          const modInfo = TURBINE.MODULES[existing.type];
          if (modInfo.rotatable) { existing.rot = ((existing.rot || 0) + 1) % modInfo.rots; AUDIO.rotate(); }
          else { delete app.tPlaced[k]; AUDIO.remove(); }
          checkTurbineWinAndRender();
          return;
        }
        const total = lvl.inventory[app.tTool] || 0;
        if ((usedByType[app.tTool] || 0) >= total) { AUDIO.deny(); return; }
        app.tPlaced[k] = { type: app.tTool, rot: 0 };
        AUDIO.place();
        checkTurbineWinAndRender();
      });

      el.addEventListener('contextmenu', e => {
        e.preventDefault();
        if (app.tPlaced[k]) { delete app.tPlaced[k]; AUDIO.remove(); render(); }
      });
    });
  }

  function checkTurbineWinAndRender() {
    const lvl = currentTurbineLevel();
    const sim = TURBINE.simulate(lvl, app.tPlaced);
    render();
    if (sim.solved && !app.tWinShown) {
      app.tWinShown = true;
      const isProc = !!app.tCustom && !app.tDailyMode;
      const stars = sim.usedCount <= lvl.par ? 2 : 1;
      const insight = lvl.fixed.some(f => f.type === 'PORTAL') ? 'teleport_flow' : (lvl.id === 't3' || lvl.id === 't4' ? 'interference' : (lvl.id === 't5' || lvl.id === 't6' ? 'paradox' : 'conservation'));
      const { gurGain, newAchs } = rewardWin('turbine', lvl.id, isProc, app.tDailyMode, stars, insight);
      AUDIO.paradox();
      setTimeout(() => AUDIO.win(), 180);
      showModal(`
        <div style="text-align:center;">
          <img class="avatar avatar-lg" src="${LORE.CHARACTERS.dj_gurych.img}" alt="DJ Гурыч" />
          <div class="h1" style="margin-top:8px;">ПЫЩ! Турбина стабильна!</div>
          <p class="muted">${stars === 2 ? '⚡ ОПТИМУМ: ' + sim.usedCount + '/' + lvl.par + ' мод.' : 'Решено за ' + sim.usedCount + ' мод. (оптимум ≤' + lvl.par + ').'}</p>
          <div class="tag gold" style="margin-bottom:8px;">+${gurGain} GUR • ${stars === 2 ? '★★ Оптимум' : '★ Пройдено'}</div>
          <div style="margin-bottom:10px;">${renderAchBanner(newAchs)}</div>
          <div class="btn-row" style="justify-content:center;">
            <button class="btn" id="mStay">Поле</button>
            <button class="btn btn-primary" id="mNextTurbine">${!app.tCustom && app.tIdx < TURBINE.CAMPAIGN.length - 1 ? 'Следующий →' : 'Новый узел ∞'}</button>
          </div>
        </div>
      `);
      document.getElementById('mStay').addEventListener('click', closeModal);
      document.getElementById('mNextTurbine').addEventListener('click', () => {
        closeModal();
        if (!app.tCustom && app.tIdx < TURBINE.CAMPAIGN.length - 1) loadTurbineLevel(app.tIdx + 1);
        else loadTurbineLevel(app.tIdx, TURBINE.generateProceduralLevel(app.tProcTier));
        render();
      });
    }
  }

  // ---------- PILLAR 2: ORACLE UI ----------
  function currentOracleCase() {
    return app.oCustom || ORACLE.CAMPAIGN[app.oIdx];
  }

  function loadOracleCase(idx, custom = null, isDaily = false) {
    app.oIdx = idx;
    app.oCustom = custom;
    app.oDailyMode = isDaily;
    if (!custom && ORACLE.CAMPAIGN[idx]) app.oAct = ORACLE.CAMPAIGN[idx].act;
    app.oHyp = [1, 1, 1, 1];
    app.oSelectedOracles = [];
    app.oHistory = [];
    app.oNoteMode = false;
    app.oNotes = {};
    app.oCrossedLaws = {};
    app.oAttemptsLeft = 2;
    app.oLost = false;
    app.oWon = false;
    app.oBonusRounds = 0;
  }

  function renderOracle(root) {
    const c = currentOracleCase();
    const isProc = !!app.oCustom;
    const totalWorlds = Math.pow(c.N, 4);
    const char = LORE.CHARACTERS[c.character || 'zhizh'];

    const actTabs = [1, 2, 3].map(a => `
      <button class="btn btn-sm ${!isProc && app.oAct === a ? 'btn-primary' : ''}" data-oact="${a}">
        Акт ${a === 1 ? 'I (81)' : a === 2 ? 'II (256)' : 'III (625)'}
      </button>
    `).join('');

    const caseChips = ORACLE.CAMPAIGN
      .map((item, i) => ({ item, i }))
      .filter(x => x.item.act === app.oAct)
      .map(({ item, i }) => {
        const done = !!app.save.oracleDone[item.id];
        const active = !isProc && i === app.oIdx;
        return `<button class="lvl-chip ${active ? 'active' : ''} ${done ? 'done' : ''}" data-olvl="${i}">${i + 1}${done ? '✓' : ''}</button>`;
      }).join('');

    const matrixRows = ORACLE.DIMENSIONS.map((dim, dIdx) => {
      const btns = [];
      for (let v = 1; v <= c.N; v++) {
        const note = app.oNotes[`${dIdx},${v}`] || 0;
        const picked = app.oHyp[dIdx] === v;
        const lbl = dim.values[v - 1].split(': ')[1];
        btns.push(`
          <button class="cand-btn ${picked ? 'picked' : ''} ${note === 1 ? 'eliminated' : ''} ${note === 2 ? 'marked-sure' : ''}" data-ocand="${dIdx},${v}">
            <span style="font-size:0.84rem; font-weight:900;">${v}</span>
            <span style="font-size:0.62rem; opacity:0.85;">${lbl}</span>
          </button>
        `);
      }
      return `
        <div class="matrix-row">
          <div class="matrix-label">${dim.name}</div>
          <div class="matrix-btns" style="grid-template-columns:repeat(${c.N},1fr);">${btns.join('')}</div>
        </div>
      `;
    }).join('');

    const oracleCards = c.oracles.map((o, oIdx) => {
      const p = LORE.CHARACTERS[o.character] || LORE.CHARACTERS.britven;
      const fam = ORACLE.FAMILIES[o.familyId];
      const sel = app.oSelectedOracles.includes(oIdx);
      const pills = fam.laws.map((l, li) => {
        const crossed = !!app.oCrossedLaws[`${oIdx},${li}`];
        return `<span class="law-pill ${crossed ? 'crossed' : ''}" data-olaw="${oIdx},${li}">${l.label}</span>`;
      }).join('');
      return `
        <div class="oracle-card ${sel ? 'selected' : ''}" data-ocard="${oIdx}">
          <img class="avatar avatar-sm" src="${p.img}" alt="${p.name}" />
          <div style="flex:1;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
              <strong class="small">${p.name} — ${fam.title}</strong>
              ${o.inverted ? `<span class="tag red">${sel ? '✓ ' : ''}⚡ ИНВЕРСИЯ</span>` : `<span class="tag ${sel ? 'gold' : ''}">${sel ? '✓ Выбран' : 'Выбрать'}</span>`}
            </div>
            <div class="law-pills">${pills}</div>
          </div>
        </div>
      `;
    }).join('');

    const logHtml = app.oHistory.length === 0
      ? `<div class="muted small">Выбери гипотезу [A,B,C,D], отметь до ${c.maxAsk} Оракулов и нажми «Опросить».</div>`
      : app.oHistory.slice().reverse().map((h, revIdx) => {
          const roundNum = app.oHistory.length - revIdx;
          const ansBadges = h.answers.map(a => {
            const p = LORE.CHARACTERS[a.character];
            return `<span class="tag ${a.shown ? 'green' : 'red'}">${p.name}${a.inverted ? '⚡' : ''}: ${a.shown ? 'ДА ✓' : 'НЕТ ✕'}</span>`;
          }).join(' ');
          return `
            <div class="probe-item">
              <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
                <strong>Ход ${roundNum}: [${h.hypothesis.join(' · ')}]</strong>
                <span class="small" style="color:var(--cyan);">+${h.bitsGained} бит • осталось ${h.afterCount}/${totalWorlds}</span>
              </div>
              <div style="display:flex; gap:4px; flex-wrap:wrap;">${ansBadges}</div>
            </div>
          `;
        }).join('');

    const roundsLeft = (c.maxRounds + app.oBonusRounds) - app.oHistory.length;
    const hasSensor = (app.save.ownedShop || []).includes('max_sensor');
    const sensorCount = hasSensor
      ? (app.oHistory.length > 0 ? app.oHistory[app.oHistory.length - 1].afterCount : totalWorlds)
      : null;
    const extraProbes = (app.save.consumables && app.save.consumables.extra_probe) || 0;

    root.innerHTML = `
      <div class="act-tabs">${actTabs}</div>
      <div class="level-strip">
        ${caseChips}
        <button class="lvl-chip ${isProc ? 'active' : ''}" id="btnProcOracle">∞ Генератор (Т${app.oProcTier})</button>
      </div>

      <div class="desktop-split">
        <div style="display:flex; flex-direction:column; gap:10px;">
          <div class="card">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; gap:8px;">
              <div>
                <span class="tag pink">${app.oDailyMode ? '📅 ЗАДАЧА ДНЯ' : (c.concept || 'Энтропия')}</span>
                <div class="h2" style="margin-top:4px;">${c.title || `Шифр 3115 (${totalWorlds} миров)`}</div>
              </div>
              <div class="btn-row">
                <button class="btn btn-sm" id="btnOracleTier">Т${app.oProcTier}</button>
                <button class="btn btn-sm" id="btnOracleHelp">❓</button>
              </div>
            </div>
            <p class="muted small" style="margin:0 0 10px;">${c.brief || 'У каждого Оракула активен ровно один закон из его карточки. Найди единственный код!'}</p>

            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <strong class="small">МАТРИЦА (${totalWorlds} миров): [${app.oHyp.join('-')}]</strong>
              <button class="btn btn-sm ${app.oNoteMode ? 'btn-gold' : ''}" id="btnNoteMode">
                ${app.oNoteMode ? '✏️ Заметки (✕/✓)' : '🎯 Гипотеза'}
              </button>
            </div>
            <div class="matrix-grid">${matrixRows}</div>

            <div class="btn-row" style="margin-top:12px;">
              <button class="btn btn-primary" style="flex:1;" id="btnProbe" ${(roundsLeft <= 0 || app.oWon || app.oLost) ? 'disabled' : ''}>
                🔮 Опросить (${app.oSelectedOracles.length}/${c.maxAsk}) • ходов: ${roundsLeft}
              </button>
              <button class="btn btn-gold" id="btnSubmitCode" ${(app.oWon || app.oLost) ? 'disabled' : ''}>
                🔓 Взломать [${app.oHyp.join('')}]
              </button>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px; gap:6px; flex-wrap:wrap;">
              <span class="small muted">Попыток взлома: ${app.oAttemptsLeft} • Тап по закону зачёркивает его</span>
              <div class="btn-row">
                ${hasSensor ? `<span class="tag">📡 Осталось миров: ${sensorCount}/${totalWorlds}</span>` : ''}
                ${extraProbes > 0 && !app.oWon && !app.oLost ? `<button class="btn btn-sm" id="btnUseProbe">🍫 +1 Ход (${extraProbes})</button>` : ''}
              </div>
            </div>
          </div>

          <div class="card">
            <div class="small" style="font-weight:800; margin-bottom:6px;">ШЕННОН-ТРЕКЕР ЭНТРОПИИ</div>
            <div class="probe-log">${logHtml}</div>
          </div>
        </div>

        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <strong class="small">ОРАКУЛЫ (выбери до ${c.maxAsk})</strong>
            <button class="btn btn-sm" id="btnOracleReset">↺ Заново</button>
          </div>
          <div class="oracle-cards">${oracleCards}</div>
        </div>
      </div>
    `;

    root.querySelectorAll('[data-oact]').forEach(b => {
      b.addEventListener('click', () => {
        AUDIO.click();
        app.oAct = Number(b.dataset.oact);
        const firstIdx = ORACLE.CAMPAIGN.findIndex(x => x.act === app.oAct);
        if (firstIdx >= 0) loadOracleCase(firstIdx);
        render();
      });
    });

    root.querySelectorAll('[data-olvl]').forEach(b => {
      b.addEventListener('click', () => { AUDIO.click(); loadOracleCase(Number(b.dataset.olvl)); render(); });
    });

    root.querySelector('#btnOracleTier').addEventListener('click', () => {
      AUDIO.click();
      app.oProcTier = (app.oProcTier % 4) + 1;
      render();
    });

    root.querySelector('#btnProcOracle').addEventListener('click', () => {
      AUDIO.click();
      const seed = Math.floor(Math.random() * 100000);
      loadOracleCase(app.oIdx, ORACLE.generateOracleCase(seed, app.oProcTier));
      render();
    });

    root.querySelector('#btnOracleReset').addEventListener('click', () => {
      AUDIO.remove();
      loadOracleCase(app.oIdx, app.oCustom, app.oDailyMode);
      render();
    });

    root.querySelector('#btnNoteMode').addEventListener('click', () => { AUDIO.click(); app.oNoteMode = !app.oNoteMode; render(); });

    root.querySelector('#btnOracleHelp').addEventListener('click', () => {
      showModal(`
        <div class="h1">🔮 Как мыслить в Оракуле 3115</div>
        <ul class="muted" style="padding-left:18px; display:grid; gap:6px;">
          <li>У каждого Оракула активен <strong>ровно один закон</strong> с его карточки.</li>
          <li>Выставляй комбинацию <strong>[A, B, C, D]</strong> и опрашивай до <strong>${c.maxAsk}</strong> Оракулов за ход.</li>
          <li><strong>⚡ Хмурыч</strong> всегда инвертирует ответ (ДА ↔ НЕТ).</li>
          <li>Переключай <strong>✏️ Заметки</strong> (или ПКМ на ПК), чтобы вычёркивать невозможные значения.</li>
        </ul>
        <button class="btn btn-primary" style="width:100%;" id="mClose">Понятно!</button>
      `);
      document.getElementById('mClose').addEventListener('click', closeModal);
    });

    root.querySelectorAll('[data-ocand]').forEach(btn => {
      const [d, v] = btn.dataset.ocand.split(',').map(Number);
      btn.addEventListener('click', () => {
        if (app.oNoteMode) { app.oNotes[`${d},${v}`] = ((app.oNotes[`${d},${v}`] || 0) + 1) % 3; AUDIO.click(); }
        else { app.oHyp[d] = v; AUDIO.place(); }
        render();
      });
      btn.addEventListener('contextmenu', e => {
        e.preventDefault();
        app.oNotes[`${d},${v}`] = ((app.oNotes[`${d},${v}`] || 0) + 1) % 3;
        AUDIO.click();
        render();
      });
    });

    root.querySelectorAll('[data-olaw]').forEach(pill => {
      pill.addEventListener('click', e => {
        e.stopPropagation();
        const k = pill.dataset.olaw;
        app.oCrossedLaws[k] = !app.oCrossedLaws[k];
        AUDIO.click();
        render();
      });
    });

    root.querySelectorAll('[data-ocard]').forEach(card => {
      card.addEventListener('click', () => {
        const idx = Number(card.dataset.ocard);
        const pos = app.oSelectedOracles.indexOf(idx);
        if (pos >= 0) { app.oSelectedOracles.splice(pos, 1); AUDIO.click(); }
        else {
          if (app.oSelectedOracles.length >= c.maxAsk) app.oSelectedOracles.shift();
          app.oSelectedOracles.push(idx);
          AUDIO.place();
        }
        render();
      });
    });

    const useProbeBtn = root.querySelector('#btnUseProbe');
    if (useProbeBtn) {
      useProbeBtn.addEventListener('click', () => {
        if ((app.save.consumables?.extra_probe || 0) <= 0) return;
        app.save.consumables.extra_probe--;
        app.oBonusRounds++;
        persistSave();
        AUDIO.place();
        render();
      });
    }

    root.querySelector('#btnProbe').addEventListener('click', () => {
      if (app.oSelectedOracles.length === 0) { AUDIO.deny(); return; }
      const res = ORACLE.evaluateProbe(c, app.oHistory, app.oHyp, app.oSelectedOracles);
      app.oHistory.push({ ...res.entry, bitsGained: res.bitsGained, afterCount: res.afterCount });
      AUDIO.nod();
      render();
    });

    root.querySelector('#btnSubmitCode').addEventListener('click', () => {
      if (c.secret.every((val, i) => val === app.oHyp[i])) {
        app.oWon = true;
        const stars = app.oHistory.length <= c.maxRounds - 1 ? 2 : 1;
        const insight = c.N >= 5 ? 'hyper_matrix' : (c.oracles.some(o => o.inverted) ? 'inversion' : (app.oHistory.length <= 2 ? 'entropy' : 'falsification'));
        const { gurGain, newAchs } = rewardWin('oracle', c.id, !!app.oCustom && !app.oDailyMode, app.oDailyMode, stars, insight);
        AUDIO.win();
        const lawsReveal = c.oracles.map(o => {
          const p = LORE.CHARACTERS[o.character];
          return `<div class="small">• <strong>${p.name}</strong>: ${ORACLE.FAMILIES[o.familyId].laws[o.activeLawIdx].label}${o.inverted ? ' (инверсия)' : ''}</div>`;
        }).join('');
        showModal(`
          <div style="text-align:center;">
            <img class="avatar avatar-lg" src="${char.img}" alt="${char.name}" />
            <div class="h1" style="margin-top:8px;">КОД [${c.secret.join('·')}] ВЗЛОМАН!</div>
            <p class="muted">Запросов: ${app.oHistory.length} из ${c.maxRounds}</p>
            <div class="tag gold" style="margin-bottom:8px;">+${gurGain} GUR • ${stars === 2 ? '★★ Мастер энтропии' : '★ Взлом'}</div>
            <div style="margin-bottom:8px;">${renderAchBanner(newAchs)}</div>
            <div class="card" style="text-align:left; margin-bottom:12px;">${lawsReveal}</div>
            <div class="btn-row" style="justify-content:center;">
              <button class="btn" id="mStayO">Остаться</button>
              <button class="btn btn-primary" id="mNextO">${!app.oCustom && app.oIdx < ORACLE.CAMPAIGN.length - 1 ? 'Следующее дело →' : 'Новое дело ∞'}</button>
            </div>
          </div>
        `);
        document.getElementById('mStayO').addEventListener('click', closeModal);
        document.getElementById('mNextO').addEventListener('click', () => {
          closeModal();
          if (!app.oCustom && app.oIdx < ORACLE.CAMPAIGN.length - 1) loadOracleCase(app.oIdx + 1);
          else loadOracleCase(app.oIdx, ORACLE.generateOracleCase(Math.floor(Math.random() * 100000), app.oProcTier));
          render();
        });
      } else {
        app.oAttemptsLeft--;
        AUDIO.fail();
        if (app.oAttemptsLeft <= 0) {
          app.oLost = true;
          showModal(`
            <div style="text-align:center;">
              <img class="avatar avatar-lg" src="${LORE.CHARACTERS.ramm.img}" alt="Рамм" />
              <div class="h1" style="margin-top:8px;">РАММ ЗАКРЫЛА ДОСТУП!</div>
              <p class="muted">Неверный код. Терминал сброшен — проверь законы Оракулов и попробуй заново без угадывания!</p>
              <button class="btn btn-primary" style="width:100%;" id="mRetryO">Попробовать заново</button>
            </div>
          `);
          document.getElementById('mRetryO').addEventListener('click', () => {
            closeModal();
            loadOracleCase(app.oIdx, app.oCustom, app.oDailyMode);
            render();
          });
        } else render();
      }
    });
  }

  // ---------- PILLAR 3: TACTICS UI ----------
  function currentTacticsLevel() {
    return app.xCustom || TACTICS.CAMPAIGN[app.xIdx];
  }

  function loadTacticsLevel(idx, custom = null, isDaily = false) {
    app.xIdx = idx;
    app.xCustom = custom;
    app.xDailyMode = isDaily;
    if (!custom && TACTICS.CAMPAIGN[idx]) app.xAct = TACTICS.CAMPAIGN[idx].act;
    const lvl = currentTacticsLevel();
    app.xState = TACTICS.createInitialState(lvl);
    app.xUndo = [];
    const firstAlly = app.xState.entities.find(e => e.team === 'ally');
    app.xSelAllyId = firstAlly ? firstAlly.id : null;
    app.xMode = 'move';
    app.xSwapFirstId = null;
    app.xLog = ['Изучи красные лучи Рамм и путь Завуч перед первым шагом!'];
  }

  function renderTactics(root) {
    const lvl = currentTacticsLevel();
    const s = app.xState;
    const isProc = !!app.xCustom;
    const char = LORE.CHARACTERS[lvl.character || 'gurych'];

    const actTabs = [1, 2, 3].map(a => `
      <button class="btn btn-sm ${!isProc && app.xAct === a ? 'btn-primary' : ''}" data-xact="${a}">
        Акт ${a === 1 ? 'I' : a === 2 ? 'II' : 'III (6×6)'}
      </button>
    `).join('');

    const missionChips = TACTICS.CAMPAIGN
      .map((m, i) => ({ m, i }))
      .filter(x => x.m.act === app.xAct)
      .map(({ m, i }) => {
        const done = !!app.save.tacticsDone[m.id];
        const active = !isProc && i === app.xIdx;
        return `<button class="lvl-chip ${active ? 'active' : ''} ${done ? 'done' : ''}" data-xlvl="${i}">${i + 1}${done ? '✓' : ''}</button>`;
      }).join('');

    const selAlly = s.entities.find(e => e.id === app.xSelAllyId && e.hp > 0);
    const moveTargets = selAlly && app.xMode === 'move' ? TACTICS.getMoveTargets(s, selAlly) : [];
    const actTargets = selAlly && app.xMode !== 'move' ? TACTICS.getActionTargets(s, selAlly, app.xMode) : [];

    let cellsHtml = '';
    for (let r = 0; r < s.rows; r++) {
      for (let c = 0; c < s.cols; c++) {
        const isW = s.walls.some(w => w.r === r && w.c === c);
        const isWh = s.wheels.some(w => w.r === r && w.c === c);
        const isSl = (s.slippery || []).some(w => w.r === r && w.c === c);
        const smk = s.smoke[`${r},${c}`] || 0;
        const ent = s.entities.find(e => e.hp > 0 && e.r === r && e.c === c);

        const isMoveHl = moveTargets.some(t => t.r === r && t.c === c);
        const actMatch = actTargets.find(t => t.r === r && t.c === c);
        const isSel = selAlly && selAlly.r === r && selAlly.c === c;
        const isSwapFirst = app.xSwapFirstId && ent && ent.id === app.xSwapFirstId;

        let cls = 'cell';
        if (isW) cls += ' wall';
        else if (isSl) cls += ' slippery';
        else if (smk > 0) cls += ' smoke';
        if (isMoveHl) cls += ' hl-move';
        if (actMatch) cls += ' hl-act';
        if (isSel || isSwapFirst) cls += ' selected';

        let inner = '';
        if (isWh && !ent) inner += `<span class="module-glyph" style="color:var(--gold); font-size:1.15rem;">□↻</span>`;
        if (isSl && !ent) inner += `<span class="cell-top-badge" style="color:#84cc16;">🟢</span>`;
        if (ent) {
          if (ent.kind === 'torch') {
            inner = `<span style="font-size:1.35rem; z-index:4;">🧨</span><span class="cell-badge" style="color:var(--gold)">3115</span>`;
          } else if (ent.kind === 'vacuum') {
            inner = `<span style="font-size:1.35rem; z-index:4;">🌪️</span><span class="cell-badge" style="color:var(--red)">HP:${ent.hp}</span>`;
          } else if (ent.kind === 'tryastsina') {
            inner = `<span style="font-size:1.35rem; z-index:4;">🧪</span><span class="cell-badge" style="color:#a855f7">✕HP:${ent.hp}</span>`;
          } else {
            const p = LORE.CHARACTERS[ent.kind];
            const aimArrow = typeof ent.aim === 'number' ? TACTICS.DIRS[ent.aim].arrow : '';
            const badge = ent.kind === 'zavuch'
              ? (smk > 0 ? '😵ДЫМ' : '👁️ИДЁТ')
              : ent.kind === 'kostyuk'
                ? `+HP:${ent.hp}`
                : (ent.team === 'enemy' ? `${aimArrow}HP:${ent.hp}` : (ent.moved && ent.acted ? '✓' : '⚡'));
            inner = `<img class="cell-portrait ${ent.team === 'ally' ? 'ally' : 'enemy'}" src="${p.img}" alt="${p.name}" /><span class="cell-badge" style="color:${ent.team === 'ally' ? 'var(--cyan)' : 'var(--red)'}">${badge}</span>`;
          }
        }
        if (smk > 0 && !ent) inner += `<span class="cell-top-badge" style="color:var(--cyan);">💨${smk}</span>`;

        cellsHtml += `<div class="${cls}" data-xcell="${r},${c}">${inner}</div>`;
      }
    }

    const sx = 100 / s.cols;
    const sy = 100 / s.rows;
    let svgIntent = '';
    for (const e of s.entities) {
      if (e.hp <= 0) continue;
      if (e.kind === 'ramm') {
        const trace = TACTICS.traceLaser(s, e);
        let pts = `${(e.c + 0.5) * sx},${(e.r + 0.5) * sy}`;
        for (const step of trace.path) pts += ` ${(step.c + 0.5) * sx},${(step.r + 0.5) * sy}`;
        svgIntent += `<polyline points="${pts}" fill="none" stroke="#ef4444" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="beam-anim" />`;
      } else if (e.kind === 'zavuch' && e.intentPath && e.intentPath.length > 0 && !(s.smoke[`${e.r},${e.c}`] > 0)) {
        let pts = `${(e.c + 0.5) * sx},${(e.r + 0.5) * sy}`;
        for (const st of e.intentPath) pts += ` ${(st.c + 0.5) * sx},${(st.r + 0.5) * sy}`;
        svgIntent += `<polyline points="${pts}" fill="none" stroke="#fbbf24" stroke-width="1.6" stroke-dasharray="3 3" />`;
      }
    }

    const allyBtns = s.entities.filter(e => e.team === 'ally' && e.hp > 0).map(a => {
      const info = TACTICS.ALLY_INFO[a.kind];
      const p = LORE.CHARACTERS[a.kind];
      return `
        <button class="btn btn-sm ${selAlly && selAlly.id === a.id ? 'btn-primary' : ''}" data-xally="${a.id}">
          <img src="${p.img}" style="width:20px;height:20px;border-radius:4px;object-fit:cover;" alt="" />
          ${info.name}
        </button>
      `;
    }).join('');

    let actionPanel = '';
    if (selAlly) {
      const info = TACTICS.ALLY_INFO[selAlly.kind];
      const actsHtml = info.actions.map(act => `
        <button class="btn btn-sm ${app.xMode === act.id ? 'btn-gold' : ''}" data-xmode="${act.id}" ${selAlly.acted ? 'disabled' : ''}>
          ${act.name}
        </button>
      `).join('');
      const activeDesc = app.xMode === 'move'
        ? `Движение (до ${info.moveRange} кл.). Нажми на голубую подсвеченную клетку.`
        : (info.actions.find(a => a.id === app.xMode)?.desc || '') + (app.xMode === 'phase_swap' && app.xSwapFirstId ? ' (Выбери 2-ю фигуру!)' : '');

      actionPanel = `
        <div class="btn-row" style="margin-top:8px;">
          <button class="btn btn-sm ${app.xMode === 'move' ? 'btn-primary' : ''}" data-xmode="move" ${selAlly.moved ? 'disabled' : ''}>
            🏃 Ход (${selAlly.moved ? '✓' : info.moveRange})
          </button>
          ${actsHtml}
        </div>
        <div class="small muted" style="margin-top:6px;">${activeDesc}</div>
      `;
    }

    root.innerHTML = `
      <div class="act-tabs">${actTabs}</div>
      <div class="level-strip">
        ${missionChips}
        <button class="lvl-chip ${isProc ? 'active' : ''}" id="btnProcTactics">∞ Генератор</button>
      </div>

      <div class="desktop-split">
        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <span class="tag gold">Ход ${Math.min(s.turn, s.maxTurns)} / ${s.maxTurns}</span>
            <div class="btn-row">
              <button class="btn btn-sm" id="btnTacticsUndo" ${app.xUndo.length === 0 ? 'disabled' : ''}>↩ Отменить</button>
              <button class="btn btn-sm" id="btnTacticsReset">↺</button>
              <button class="btn btn-sm" id="btnTacticsHelp">❓</button>
            </div>
          </div>

          <div class="board-wrap">
            <div class="board-grid" style="grid-template-columns:repeat(${s.cols},1fr); grid-template-rows:repeat(${s.rows},1fr);">${cellsHtml}</div>
            <svg class="board-svg" viewBox="0 0 100 100" preserveAspectRatio="none">${svgIntent}</svg>
          </div>

          <div style="margin-top:10px;">
            <div class="btn-row">${allyBtns}</div>
            ${actionPanel}
            <button class="btn btn-pink" style="width:100%; margin-top:10px;" id="btnEndTurn" ${(s.won || s.lost) ? 'disabled' : ''}>
              ⚡ Завершить ход (фаза врагов)
            </button>
          </div>
        </div>

        <div style="display:flex; flex-direction:column; gap:10px;">
          <div class="card">
            <div style="display:flex; gap:10px; align-items:center;">
              <img class="avatar" src="${char.img}" alt="${char.name}" />
              <div>
                <span class="tag gold">${app.xDailyMode ? '📅 ЗАДАЧА ДНЯ' : lvl.concept}</span>
                <div class="h2" style="margin-top:4px;">${lvl.title}</div>
              </div>
            </div>
            <p class="muted" style="margin:8px 0 0;">${lvl.brief}</p>
          </div>

          <div class="card">
            <div class="small" style="font-weight:800; margin-bottom:6px;">ХРОНИКА ОПЕРАЦИИ</div>
            <div class="probe-log">${app.xLog.slice().reverse().map(msg => `<div class="probe-item">${msg}</div>`).join('')}</div>
          </div>
        </div>
      </div>
    `;

    root.querySelectorAll('[data-xact]').forEach(b => {
      b.addEventListener('click', () => {
        AUDIO.click();
        app.xAct = Number(b.dataset.xact);
        const firstIdx = TACTICS.CAMPAIGN.findIndex(x => x.act === app.xAct);
        if (firstIdx >= 0) loadTacticsLevel(firstIdx);
        render();
      });
    });

    root.querySelectorAll('[data-xlvl]').forEach(b => {
      b.addEventListener('click', () => { AUDIO.click(); loadTacticsLevel(Number(b.dataset.xlvl)); render(); });
    });

    root.querySelector('#btnProcTactics').addEventListener('click', () => {
      AUDIO.click();
      loadTacticsLevel(app.xIdx, TACTICS.generateProceduralTactics(1 + app.save.procClears.tactics));
      render();
    });

    root.querySelector('#btnTacticsUndo').addEventListener('click', () => {
      if (app.xUndo.length === 0) return;
      AUDIO.click();
      app.xState = app.xUndo.pop();
      app.xSwapFirstId = null;
      app.xMode = 'move';
      render();
    });

    root.querySelector('#btnTacticsReset').addEventListener('click', () => {
      AUDIO.remove();
      loadTacticsLevel(app.xIdx, app.xCustom, app.xDailyMode);
      render();
    });

    root.querySelector('#btnTacticsHelp').addEventListener('click', () => {
      showModal(`
        <div class="h1">♟️ Законы Тактики Джихада</div>
        <ul class="muted" style="padding-left:18px; display:grid; gap:6px;">
          <li><strong>Рамм</strong> стреляет лазером. <strong>Бритвень</strong> отражает его на 180°, <strong>Колесо (□)</strong> — на 90°.</li>
          <li><strong>Костюк</strong> бьёт крестом (+), <strong>Трясцина 🧪</strong> — по диагоналям (даже своих!).</li>
          <li><strong>Лужа Жижа 🟢</strong> заставляет толкнутую фигуру скользить дальше на 1 клетку!</li>
          <li><strong>Завуч в дыму</strong> не видит и замирает на месте.</li>
        </ul>
        <button class="btn btn-primary" style="width:100%;" id="mClose">Понятно!</button>
      `);
      document.getElementById('mClose').addEventListener('click', closeModal);
    });

    root.querySelectorAll('[data-xally]').forEach(b => {
      b.addEventListener('click', () => {
        AUDIO.click();
        app.xSelAllyId = b.dataset.xally;
        const a = app.xState.entities.find(e => e.id === app.xSelAllyId);
        app.xMode = (a && a.moved && !a.acted) ? TACTICS.ALLY_INFO[a.kind].actions[0].id : 'move';
        app.xSwapFirstId = null;
        render();
      });
    });

    root.querySelectorAll('[data-xmode]').forEach(b => {
      b.addEventListener('click', () => { AUDIO.click(); app.xMode = b.dataset.xmode; app.xSwapFirstId = null; render(); });
    });

    root.querySelectorAll('[data-xcell]').forEach(el => {
      el.addEventListener('click', () => {
        if (s.won || s.lost) return;
        const [r, c] = el.dataset.xcell.split(',').map(Number);

        const actTgt = actTargets.find(t => t.r === r && t.c === c);
        if (selAlly && app.xMode !== 'move' && actTgt) {
          if (app.xMode === 'phase_swap') {
            if (!app.xSwapFirstId) { app.xSwapFirstId = actTgt.entityId; AUDIO.place(); render(); return; }
            if (app.xSwapFirstId === actTgt.entityId) { app.xSwapFirstId = null; render(); return; }
            app.xUndo.push(JSON.parse(JSON.stringify(s)));
            const res = TACTICS.applyAction(s, selAlly.id, 'phase_swap', { entity1Id: app.xSwapFirstId, entity2Id: actTgt.entityId });
            app.xState = res.state;
            app.xSwapFirstId = null;
            app.xMode = 'move';
            app.xLog.push(...res.events);
            AUDIO.paradox();
            checkTacticsOutcome();
            return;
          }

          const usedAction = app.xMode;
          app.xUndo.push(JSON.parse(JSON.stringify(s)));
          const res = TACTICS.applyAction(s, selAlly.id, usedAction, actTgt);
          app.xState = res.state;
          app.xMode = 'move';
          app.xLog.push(...res.events);
          if (usedAction === 'smoke_cross' || usedAction === 'bass_wave') AUDIO.smoke();
          else AUDIO.push();
          checkTacticsOutcome();
          return;
        }

        const mvTgt = moveTargets.find(t => t.r === r && t.c === c);
        if (selAlly && app.xMode === 'move' && mvTgt) {
          app.xUndo.push(JSON.parse(JSON.stringify(s)));
          const res = TACTICS.applyMove(s, selAlly.id, r, c);
          app.xState = res.state;
          app.xLog.push(...res.events);
          AUDIO.place();
          const updatedAlly = app.xState.entities.find(e => e.id === selAlly.id);
          if (updatedAlly && !updatedAlly.acted) app.xMode = TACTICS.ALLY_INFO[updatedAlly.kind].actions[0].id;
          checkTacticsOutcome();
          return;
        }

        const ent = s.entities.find(e => e.hp > 0 && e.r === r && e.c === c && e.team === 'ally');
        if (ent) {
          AUDIO.click();
          app.xSelAllyId = ent.id;
          app.xMode = (ent.moved && !ent.acted) ? TACTICS.ALLY_INFO[ent.kind].actions[0].id : 'move';
          app.xSwapFirstId = null;
          render();
        }
      });
    });

    root.querySelector('#btnEndTurn').addEventListener('click', () => {
      if (s.won || s.lost) return;
      app.xUndo.push(JSON.parse(JSON.stringify(s)));
      const res = TACTICS.endPlayerTurn(s);
      app.xState = res.state;
      app.xSwapFirstId = null;
      app.xMode = 'move';
      app.xLog.push(...res.events);
      AUDIO.nod();
      checkTacticsOutcome();
    });
  }

  function checkTacticsOutcome() {
    const s = app.xState;
    const lvl = currentTacticsLevel();
    render();

    if (s.won) {
      const stars = s.turn <= lvl.maxTurns ? 2 : 1;
      const insight = (lvl.slippery && lvl.slippery.length > 0) ? 'slippery_chain' : (lvl.id === 'tac1' || lvl.id === 'tac6' ? 'zugzwang' : (lvl.id === 'tac4' ? 'fog_control' : 'causal_chain'));
      const { gurGain, newAchs } = rewardWin('tactics', lvl.id, !!app.xCustom && !app.xDailyMode, app.xDailyMode, stars, insight);
      AUDIO.win();
      showModal(`
        <div style="text-align:center;">
          <img class="avatar avatar-lg" src="${LORE.CHARACTERS.britven.img}" alt="Бритвень" />
          <div class="h1" style="margin-top:8px;">ПОБЕДА ДЖИХАДА!</div>
          <p class="muted">Операция завершена за ${s.turn} из ${lvl.maxTurns} ходов.</p>
          <div class="tag gold" style="margin-bottom:8px;">+${gurGain} GUR • ★★ Идеальный расчёт</div>
          <div style="margin-bottom:10px;">${renderAchBanner(newAchs)}</div>
          <div class="btn-row" style="justify-content:center;">
            <button class="btn" id="mStayX">Поле</button>
            <button class="btn btn-primary" id="mNextX">${!app.xCustom && app.xIdx < TACTICS.CAMPAIGN.length - 1 ? 'Следующая →' : 'Новый рейд ∞'}</button>
          </div>
        </div>
      `);
      document.getElementById('mStayX').addEventListener('click', closeModal);
      document.getElementById('mNextX').addEventListener('click', () => {
        closeModal();
        if (!app.xCustom && app.xIdx < TACTICS.CAMPAIGN.length - 1) loadTacticsLevel(app.xIdx + 1);
        else loadTacticsLevel(app.xIdx, TACTICS.generateProceduralTactics(2 + app.save.procClears.tactics));
        render();
      });
    } else if (s.lost) {
      AUDIO.fail();
      showModal(`
        <div style="text-align:center;">
          <img class="avatar avatar-lg" src="${LORE.CHARACTERS.ramm.img}" alt="Рамм" />
          <div class="h1" style="margin-top:8px;">ОПЕРАЦИЯ СОРВАНА</div>
          <p class="muted">«Я ВСЁ ПОСЧИТАЛА!» — отмени последний шаг или переиграй каскад.</p>
          <div class="btn-row" style="justify-content:center;">
            <button class="btn" id="mUndoX">↩ Отменить</button>
            <button class="btn btn-primary" id="mRetryX">↺ Заново</button>
          </div>
        </div>
      `);
      document.getElementById('mUndoX').addEventListener('click', () => {
        closeModal();
        if (app.xUndo.length > 0) app.xState = app.xUndo.pop();
        render();
      });
      document.getElementById('mRetryX').addEventListener('click', () => {
        closeModal();
        loadTacticsLevel(app.xIdx, app.xCustom, app.xDailyMode);
        render();
      });
    }
  }

  // ---------- PILLAR 4: META-LOGIC AXIOMS 3115 UI ----------
  function loadMetaLevel(idx) {
    app.mIdx = idx;
    const lvl = META.CAMPAIGN[idx];
    app.mAct = lvl.act;
    app.mState = META.createInitialState(lvl);
    app.mUndo = [];
    app.mWinShown = false;
  }

  function stepMeta(dirIdx) {
    if (!app.mState || app.mState.won || app.mState.lost) return;
    app.mUndo.push(JSON.parse(JSON.stringify(app.mState)));
    app.mState = META.step(app.mState, dirIdx);
    AUDIO.click();
    render();

    if (app.mState.won && !app.mWinShown) {
      app.mWinShown = true;
      const lvl = META.CAMPAIGN[app.mIdx];
      const insight = lvl.id === 'm4' ? 'subject_shift' : (lvl.id === 'm8' ? 'syntax_cross' : (lvl.id === 'm9' || lvl.id === 'm5' ? 'double_bind' : 'meta_rules'));
      const { gurGain, newAchs } = rewardWin('meta', lvl.id, false, false, 2, insight);
      AUDIO.win();
      showModal(`
        <div style="text-align:center;">
          <img class="avatar avatar-lg" src="${LORE.CHARACTERS.yepyp.img}" alt="Епып" />
          <div class="h1" style="margin-top:8px;">АКСИОМА ПЕРЕПИСАНА!</div>
          <p class="muted">Пройдено за ${app.mState.moves} шагов. Законы реальности подчинены.</p>
          <div class="tag gold" style="margin-bottom:8px;">+${gurGain} GUR • ★★ Мета-мыслитель</div>
          <div style="margin-bottom:10px;">${renderAchBanner(newAchs)}</div>
          <div class="btn-row" style="justify-content:center;">
            <button class="btn" id="mStayM">Поле</button>
            <button class="btn btn-primary" id="mNextM">${app.mIdx < META.CAMPAIGN.length - 1 ? 'Следующая аксиома →' : 'К Штабу'}</button>
          </div>
        </div>
      `);
      document.getElementById('mStayM').addEventListener('click', closeModal);
      document.getElementById('mNextM').addEventListener('click', () => {
        closeModal();
        if (app.mIdx < META.CAMPAIGN.length - 1) loadMetaLevel(app.mIdx + 1);
        render();
      });
    } else if (app.mState.lost) {
      AUDIO.fail();
    }
  }

  function renderMeta(root) {
    const lvl = META.CAMPAIGN[app.mIdx];
    const s = app.mState;
    const char = LORE.CHARACTERS[lvl.character || 'yepyp'];

    const actTabs = [1, 2, 3].map(a => `
      <button class="btn btn-sm ${app.mAct === a ? 'btn-primary' : ''}" data-mact="${a}">
        Акт ${a === 1 ? 'I' : a === 2 ? 'II' : 'III'}
      </button>
    `).join('');

    const chips = META.CAMPAIGN
      .map((m, i) => ({ m, i }))
      .filter(x => x.m.act === app.mAct)
      .map(({ m, i }) => {
        const done = !!app.save.metaDone[m.id];
        return `<button class="lvl-chip ${i === app.mIdx ? 'active' : ''} ${done ? 'done' : ''}" data-mlvl="${i}">${i + 1}${done ? '✓' : ''}</button>`;
      }).join('');

    const objIcons = {
      GURYCH: `<img class="cell-portrait ally" src="${LORE.CHARACTERS.gurych.img}" alt="Гурыч" />`,
      RAMM: `<img class="cell-portrait enemy" src="${LORE.CHARACTERS.ramm.img}" alt="Рамм" />`,
      WALL: `<span style="font-size:1.25rem; z-index:4;">🧱</span>`,
      SMOKE: `<span style="font-size:1.3rem; z-index:4;">💨</span>`,
      ATLANTIS: `<span style="font-size:1.35rem; z-index:4;">🌊</span>`,
      VALENOK: `<span style="font-size:1.3rem; z-index:4;">🥾</span>`,
      TORCH: `<span style="font-size:1.3rem; z-index:4;">🧨</span>`,
      SNICKERS: `<span style="font-size:1.3rem; z-index:4;">🍫</span>`
    };

    let cellsHtml = '';
    for (let r = 0; r < s.rows; r++) {
      for (let c = 0; c < s.cols; c++) {
        const here = s.items.filter(it => it.r === r && it.c === c);
        // Prefer drawing word on top, else obj
        const word = here.find(it => it.kind === 'word');
        const obj = here.find(it => it.kind === 'obj');
        let inner = '';
        if (word) {
          const cls = word.word === 'IS' ? 'word-is' : (META.NOUNS.has(word.word) ? 'word-noun' : 'word-prop');
          inner = `<div class="word-block ${cls}">${META.WORD_LABELS[word.word] || word.word}</div>`;
        } else if (obj) {
          inner = objIcons[obj.noun] || obj.noun;
        }
        cellsHtml += `<div class="cell">${inner}</div>`;
      }
    }

    const activeRulesHtml = (s.activeRules || []).map(r =>
      `<span class="tag ${r.isTransform ? 'gold' : 'green'}">${META.WORD_LABELS[r.subj]} ЕСТЬ ${META.WORD_LABELS[r.target]}</span>`
    ).join(' ');

    root.innerHTML = `
      <div class="act-tabs">${actTabs}</div>
      <div class="level-strip">${chips}</div>

      <div class="desktop-split">
        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <span class="tag green">Шаги: ${s.moves} ${s.lost ? '• 💀 ПОТЕРЯН ТЫ' : ''}</span>
            <div class="btn-row">
              <button class="btn btn-sm" id="btnMetaUndo" ${app.mUndo.length === 0 ? 'disabled' : ''}>↩ Отменить</button>
              <button class="btn btn-sm" id="btnMetaReset">↺ Заново</button>
            </div>
          </div>

          <div class="board-wrap" id="metaBoardSwipe">
            <div class="board-grid" style="grid-template-columns:repeat(${s.cols},1fr); grid-template-rows:repeat(${s.rows},1fr);">${cellsHtml}</div>
          </div>

          <div class="dpad">
            <div></div>
            <button class="dpad-btn" data-mdir="0" aria-label="Вверх">↑</button>
            <div></div>
            <button class="dpad-btn" data-mdir="3" aria-label="Влево">←</button>
            <button class="dpad-btn" data-mdir="2" aria-label="Вниз">↓</button>
            <button class="dpad-btn" data-mdir="1" aria-label="Вправо">→</button>
          </div>
          <div class="small muted" style="text-align:center;">Свайп по полю / D-Pad / Стрелки или WASD на ПК</div>
        </div>

        <div style="display:flex; flex-direction:column; gap:10px;">
          <div class="card">
            <div style="display:flex; gap:10px; align-items:center;">
              <img class="avatar" src="${char.img}" alt="${char.name}" />
              <div>
                <span class="tag green">${lvl.concept}</span>
                <div class="h2" style="margin-top:4px;">${lvl.title}</div>
              </div>
            </div>
            <p class="muted" style="margin:8px 0 0;">${lvl.brief}</p>
          </div>

          <div class="card">
            <div class="small" style="font-weight:800; margin-bottom:6px;">АКТИВНЫЕ ЗАКОНЫ РЕАЛЬНОСТИ</div>
            <div style="display:flex; gap:5px; flex-wrap:wrap;">${activeRulesHtml || '<span class="muted small">Нет активных правил!</span>'}</div>
          </div>
        </div>
      </div>
    `;

    root.querySelectorAll('[data-mact]').forEach(b => {
      b.addEventListener('click', () => {
        AUDIO.click();
        app.mAct = Number(b.dataset.mact);
        const firstIdx = META.CAMPAIGN.findIndex(x => x.act === app.mAct);
        if (firstIdx >= 0) loadMetaLevel(firstIdx);
        render();
      });
    });

    root.querySelectorAll('[data-mlvl]').forEach(b => {
      b.addEventListener('click', () => { AUDIO.click(); loadMetaLevel(Number(b.dataset.mlvl)); render(); });
    });

    root.querySelector('#btnMetaUndo').addEventListener('click', () => {
      if (app.mUndo.length === 0) return;
      AUDIO.click();
      app.mState = app.mUndo.pop();
      render();
    });

    root.querySelector('#btnMetaReset').addEventListener('click', () => {
      AUDIO.remove();
      loadMetaLevel(app.mIdx);
      render();
    });

    root.querySelectorAll('[data-mdir]').forEach(b => {
      b.addEventListener('click', () => stepMeta(Number(b.dataset.mdir)));
    });

    // Mobile touch swipe on Meta board
    const swipeArea = root.querySelector('#metaBoardSwipe');
    let tx = 0, ty = 0;
    swipeArea.addEventListener('touchstart', e => {
      tx = e.touches[0].clientX;
      ty = e.touches[0].clientY;
    }, { passive: true });
    swipeArea.addEventListener('touchend', e => {
      const dx = e.changedTouches[0].clientX - tx;
      const dy = e.changedTouches[0].clientY - ty;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      if (Math.abs(dx) > Math.abs(dy)) stepMeta(dx > 0 ? 1 : 3);
      else stepMeta(dy > 0 ? 2 : 0);
    }, { passive: true });
  }

  // ---------- CODEX & COGNITIVE PROFILE UI ----------
  function renderCodex(root) {
    const prof = computeProfile();
    // 5-axis SVG pentagon radar
    const cx = 120, cy = 115, rMax = 72;
    const vals = [prof.systems, prof.deduction, prof.efficiency, prof.metalogic, prof.strategy];
    const labels = ['Системы', 'Дедукция', 'Оптимум', 'Аксиомы', 'Тактика'];
    const angles = vals.map((_, i) => -Math.PI / 2 + (i * 2 * Math.PI) / 5);

    const polyPts = vals.map((v, i) => {
      const r = Math.max(10, (v / 100) * rMax);
      return `${cx + Math.cos(angles[i]) * r},${cy + Math.sin(angles[i]) * r}`;
    }).join(' ');

    const rings = [0.33, 0.66, 1].map(f => {
      const pts = angles.map(a => `${cx + Math.cos(a) * rMax * f},${cy + Math.sin(a) * rMax * f}`).join(' ');
      return `<polygon points="${pts}" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="1" />`;
    }).join('');

    const lblSvg = labels.map((l, i) => {
      const lx = cx + Math.cos(angles[i]) * (rMax + 24);
      const ly = cy + Math.sin(angles[i]) * (rMax + 18);
      return `<text x="${lx}" y="${ly}" fill="#94a3b8" font-size="9.5" font-weight="700" text-anchor="middle" dominant-baseline="middle">${l} (${vals[i]})</text>`;
    }).join('');

    const subTabs = [
      { id: 'radar', lbl: `📊 Профиль & Ачивки (${app.save.achievements.length}/${LORE.ACHIEVEMENTS.length})` },
      { id: 'market', lbl: `🛒 Рынок GUR (${app.save.gur} ₿)` },
      { id: 'insights', lbl: `💡 Принципы (${app.save.unlockedInsights.length}/${LORE.INSIGHTS.length})` },
      { id: 'chars', lbl: '👥 Персонажи (16)' },
      { id: 'artifacts', lbl: '🧨 Артефакты (10)' }
    ].map(t => `<button class="lvl-chip ${app.codexTab === t.id ? 'active' : ''}" data-ctab="${t.id}">${t.lbl}</button>`).join('');

    let bodyHtml = '';
    if (app.codexTab === 'market') {
      const minerLv = app.save.minerLevel || 0;
      const owned = app.save.ownedShop || [];
      const cardsHtml = LORE.SHOP_ITEMS.map(it => {
        let statusBtn = '';
        let badge = `<span class="tag gold">${it.price} GUR</span>`;
        if (it.kind === 'miner') {
          const nextCost = it.price * (minerLv + 1);
          badge = `<span class="tag gold">Ур. ${minerLv}/${it.maxLevel}</span>`;
          if (minerLv >= it.maxLevel) {
            statusBtn = `<button class="btn btn-sm" disabled>МАКС. УР.</button>`;
          } else {
            statusBtn = `<button class="btn btn-sm btn-gold" data-buy="${it.id}" ${app.save.gur < nextCost ? 'disabled' : ''}>Улучшить (${nextCost} ₿)</button>`;
          }
        } else if (it.kind === 'consumable') {
          const cnt = (app.save.consumables && app.save.consumables[it.id]) || 0;
          badge = `<span class="tag">В запасе: ${cnt}</span>`;
          statusBtn = `<button class="btn btn-sm btn-gold" data-buy="${it.id}" ${app.save.gur < it.price ? 'disabled' : ''}>Купить (${it.price} ₿)</button>`;
        } else if (it.kind === 'theme') {
          const isOwned = owned.includes(it.id);
          const isActive = app.save.activeTheme === it.id;
          if (isOwned) {
            statusBtn = `<button class="btn btn-sm ${isActive ? 'btn-primary' : ''}" data-equip-theme="${it.id}">${isActive ? '✓ Активна' : 'Включить'}</button>`;
          } else {
            statusBtn = `<button class="btn btn-sm btn-gold" data-buy="${it.id}" ${app.save.gur < it.price ? 'disabled' : ''}>Купить (${it.price} ₿)</button>`;
          }
        } else if (it.kind === 'beat') {
          const isOwned = owned.includes(it.id);
          const isActive = app.save.activeBeat === it.id;
          if (isOwned) {
            statusBtn = `<button class="btn btn-sm ${isActive ? 'btn-pink' : ''}" data-equip-beat="${it.id}">${isActive ? '🎧 Играет' : 'Выбрать'}</button>`;
          } else {
            statusBtn = `<button class="btn btn-sm btn-gold" data-buy="${it.id}" ${app.save.gur < it.price ? 'disabled' : ''}>Купить (${it.price} ₿)</button>`;
          }
        } else {
          const isOwned = owned.includes(it.id);
          statusBtn = isOwned
            ? `<span class="tag green">✓ Активно</span>`
            : `<button class="btn btn-sm btn-gold" data-buy="${it.id}" ${app.save.gur < it.price ? 'disabled' : ''}>Купить (${it.price} ₿)</button>`;
        }

        return `
          <div class="oracle-card">
            <div style="font-size:1.6rem;">${it.icon}</div>
            <div style="flex:1;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
                <strong class="small">${it.name}</strong>
                ${badge}
              </div>
              <div class="muted small" style="margin:4px 0 8px;">${it.desc}</div>
              <div class="btn-row">${statusBtn}</div>
            </div>
          </div>
        `;
      }).join('');

      const baseThemeBtn = `<button class="btn btn-sm ${(app.save.activeTheme || 'theme_neon') === 'theme_neon' ? 'btn-primary' : ''}" data-equip-theme="theme_neon">🌀 Базовая тема</button>`;
      const baseBeatBtn = `<button class="btn btn-sm ${(app.save.activeBeat || 'beat_base') === 'beat_base' ? 'btn-pink' : ''}" data-equip-beat="beat_base">🎧 Базовый бит</button>`;

      bodyHtml = `
        <div class="card">
          <div style="display:flex; gap:10px; align-items:center; margin-bottom:10px;">
            <img class="avatar" src="${LORE.CHARACTERS.max.img}" alt="Макс" />
            <div>
              <span class="tag gold">Даркнет Подвала 3115 • Баланс: ${app.save.gur} GUR</span>
              <div class="h2" style="margin-top:4px;">Чёрный Рынок Макса</div>
              <div class="muted small">${LORE.CHARACTERS.max.quote}</div>
            </div>
          </div>
          <div class="btn-row" style="margin-bottom:10px;">${baseThemeBtn}${baseBeatBtn}</div>
          <div class="oracle-cards">${cardsHtml}</div>
        </div>
      `;
    } else if (app.codexTab === 'radar') {
      const achsHtml = LORE.ACHIEVEMENTS.map(a => {
        const has = app.save.achievements.includes(a.id);
        return `
          <div class="oracle-card" style="opacity:${has ? 1 : 0.48}; border-color:${has ? 'rgba(34,197,94,0.45)' : 'var(--border)'};">
            <div style="font-size:1.5rem;">${a.icon}</div>
            <div style="flex:1;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong class="small">${a.title}</strong>
                <span class="tag ${has ? 'green' : 'gold'}">${has ? '✓ Открыто' : `+${a.reward} GUR`}</span>
              </div>
              <div class="muted small">${a.desc}</div>
            </div>
          </div>
        `;
      }).join('');

      bodyHtml = `
        <div class="desktop-split">
          <div class="card" style="text-align:center;">
            <div class="h2">Когнитивный профиль 3115</div>
            <div class="muted small">${prof.rank.badge} ${prof.rank.title} • IQ ${prof.iqScore} • Пройдено ${prof.totalDone}/66</div>
            <svg width="260" height="235" viewBox="0 0 240 230" style="max-width:100%; margin:6px auto; display:block;">
              ${rings}
              <polygon points="${polyPts}" fill="rgba(56,189,248,0.28)" stroke="#38bdf8" stroke-width="2" />
              ${lblSvg}
            </svg>
            <div class="small muted">Клавиши ПК: R — сброс, Z — отмена, WASD/Стрелки — Аксиомы, Space — ход/опрос</div>
            <button class="btn btn-sm" style="margin-top:10px;" id="btnResetSave">🗑️ Сбросить прогресс</button>
          </div>
          <div class="card">
            <div class="h2">Достижения Джихада</div>
            <div class="oracle-cards">${achsHtml}</div>
          </div>
        </div>
      `;
    } else if (app.codexTab === 'insights') {
      bodyHtml = `
        <div class="card">
          <div class="h2">Принципы мышления (${app.save.unlockedInsights.length}/${LORE.INSIGHTS.length})</div>
          <div class="oracle-cards">
            ${LORE.INSIGHTS.map(ins => {
              const unlocked = app.save.unlockedInsights.includes(ins.id);
              const sp = LORE.CHARACTERS[ins.speaker];
              return `
                <div class="oracle-card" style="opacity:${unlocked ? 1 : 0.48};">
                  <img class="avatar avatar-sm" src="${sp.img}" alt="${sp.name}" />
                  <div>
                    <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                      <strong class="small">${unlocked ? ins.title : '🔒 Засекреченный инсайт'}</strong>
                      <span class="tag">${ins.principle}</span>
                    </div>
                    <div class="muted small" style="margin-top:4px;">${unlocked ? ins.text : 'Пройди миссии в соответствующем крыле, чтобы разблокировать.'}</div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    } else if (app.codexTab === 'chars') {
      bodyHtml = `
        <div class="card">
          <div class="h2">Досье участников 3115 (16 персонажей)</div>
          <div class="oracle-cards">
            ${Object.values(LORE.CHARACTERS).map(ch => `
              <div class="oracle-card">
                <img class="avatar avatar-sm" src="${ch.img}" alt="${ch.name}" />
                <div>
                  <strong class="small">${ch.name}</strong> <span class="muted small">— ${ch.fullName} (${ch.role})</span>
                  <div class="small" style="color:var(--cyan); margin-top:2px;">${ch.quote}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="card">
          <div class="h2">Артефакты и Места Силы 3115</div>
          <div class="oracle-cards">
            ${LORE.ARTIFACTS.map(ar => `
              <div class="oracle-card">
                <div style="font-size:1.6rem;">${ar.icon}</div>
                <div>
                  <div style="display:flex; gap:6px; align-items:center;">
                    <strong class="small">${ar.name}</strong>
                    <span class="tag gold">${ar.tag}</span>
                  </div>
                  <div class="muted small" style="margin-top:3px;">${ar.desc}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    root.innerHTML = `
      <div class="level-strip">${subTabs}</div>
      ${bodyHtml}
    `;

    root.querySelectorAll('[data-ctab]').forEach(b => {
      b.addEventListener('click', () => { AUDIO.click(); app.codexTab = b.dataset.ctab; render(); });
    });

    root.querySelectorAll('[data-buy]').forEach(b => {
      b.addEventListener('click', () => {
        const id = b.dataset.buy;
        const item = LORE.SHOP_ITEMS.find(x => x.id === id);
        if (!item) return;
        if (item.kind === 'miner') {
          const lv = app.save.minerLevel || 0;
          const cost = item.price * (lv + 1);
          if (lv >= item.maxLevel || app.save.gur < cost) { AUDIO.deny(); return; }
          app.save.gur -= cost;
          app.save.minerLevel = lv + 1;
        } else if (item.kind === 'consumable') {
          if (app.save.gur < item.price) { AUDIO.deny(); return; }
          app.save.gur -= item.price;
          if (!app.save.consumables) app.save.consumables = { extra_probe: 0, extra_slot: 0 };
          app.save.consumables[id] = (app.save.consumables[id] || 0) + 1;
        } else {
          if (app.save.gur < item.price || (app.save.ownedShop || []).includes(id)) { AUDIO.deny(); return; }
          app.save.gur -= item.price;
          if (!app.save.ownedShop) app.save.ownedShop = ['theme_neon', 'beat_base'];
          app.save.ownedShop.push(id);
          if (item.kind === 'theme') app.save.activeTheme = id;
          if (item.kind === 'beat') app.save.activeBeat = id;
        }
        app.save.shopBought = true;
        checkAchievements();
        applyShopPrefs();
        persistSave();
        updateHeader();
        AUDIO.win();
        render();
      });
    });

    root.querySelectorAll('[data-equip-theme]').forEach(b => {
      b.addEventListener('click', () => {
        app.save.activeTheme = b.dataset.equipTheme;
        applyShopPrefs();
        persistSave();
        AUDIO.click();
        render();
      });
    });

    root.querySelectorAll('[data-equip-beat]').forEach(b => {
      b.addEventListener('click', () => {
        app.save.activeBeat = b.dataset.equipBeat;
        applyShopPrefs();
        persistSave();
        AUDIO.click();
        render();
      });
    });

    const resetBtn = root.querySelector('#btnResetSave');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (confirm('Сбросить весь прогресс и GUR?')) {
          app.save = defaultSave();
          persistSave();
          updateHeader();
          render();
        }
      });
    }
  }

  // ---------- SEPARATE GAME: ULTRA-HARDCORE SINGULARITY 3115 ----------
  function stopUltraPlayback() {
    if (app.uPlayTimer) {
      clearInterval(app.uPlayTimer);
      app.uPlayTimer = null;
    }
  }

  function loadUltraChamber(idx) {
    stopUltraPlayback();
    app.uIdx = idx;
    app.uMain = [];
    app.uF1 = [];
    app.uRep = 1;
    app.uTargetBuf = 'MAIN';
    const ch = ULTRA.CAMPAIGN[idx];
    app.uTimeline = ULTRA.runSimulation(ch, [], [], 1).timeline;
    app.uTick = 0;
    app.uBonusMain = 0;
  }

  function renderUltra(root) {
    const ch = ULTRA.CAMPAIGN[app.uIdx];
    const maxMainEff = ch.maxMain + (app.uBonusMain || 0);
    const s = app.uTimeline[Math.min(app.uTick, app.uTimeline.length - 1)];
    const char = LORE.CHARACTERS[ch.character || 'bigmuk'];
    const hasUhRadar = (app.save.ownedShop || []).includes('uh_radar');
    const extraSlots = (app.save.consumables && app.save.consumables.extra_slot) || 0;

    const chips = ULTRA.CAMPAIGN.map((c, i) => {
      const done = !!(app.save.ultraDone && app.save.ultraDone[c.id]);
      return `<button class="lvl-chip ${i === app.uIdx ? 'active' : ''} ${done ? 'done' : ''}" data-ulvl="${i}">${i + 1}${done ? '✓' : ''}</button>`;
    }).join('');

    let cellsHtml = '';
    for (let r = 0; r < s.rows; r++) {
      for (let c = 0; c < s.cols; c++) {
        const isW = s.walls.some(w => w.r === r && w.c === c);
        const isGoal = ch.goal.r === r && ch.goal.c === c;
        const smk = s.smoke[`${r},${c}`] || 0;
        const isBot = s.bot.r === r && s.bot.c === c;
        const ent = s.entities.find(e => e.hp > 0 && e.r === r && e.c === c);

        let cls = 'cell';
        if (isW) cls += ' wall';
        else if (smk > 0) cls += ' smoke';
        if (isGoal) cls += ' hl-act';

        let inner = '';
        if (isGoal && !isBot) inner += `<span style="font-size:1.35rem; z-index:3;">🌊</span>`;
        if (isBot) {
          const faceArrow = ULTRA.DIRS[s.bot.facing].arrow;
          inner = `<img class="cell-portrait ally" src="${LORE.CHARACTERS.gurych.img}" alt="Бот" /><span class="cell-badge" style="color:var(--cyan)">${faceArrow}</span>`;
        } else if (ent) {
          if (ent.kind === 'torch') {
            inner = `<span style="font-size:1.3rem; z-index:4;">🧨</span>`;
          } else if (ent.kind === 'kostyuk') {
            inner = `<img class="cell-portrait enemy" src="${LORE.CHARACTERS.kostyuk.img}" alt="Костюк" /><span class="cell-badge" style="color:var(--pink)">2T+</span>`;
          } else if (ent.kind === 'zavuch') {
            inner = `<img class="cell-portrait enemy" src="${LORE.CHARACTERS.zavuch.img}" alt="Завуч" /><span class="cell-badge" style="color:${smk > 0 ? 'var(--cyan)' : 'var(--muted)'}">${smk > 0 ? '😵' : '👁️'}</span>`;
          } else if (ent.kind === 'ramm') {
            const rotSym = ent.rotDir > 0 ? '↻' : (ent.rotDir < 0 ? '↺' : '•');
            const aimArrow = ULTRA.DIRS[ent.aim].arrow;
            inner = `<img class="cell-portrait enemy" src="${LORE.CHARACTERS.ramm.img}" alt="Рамм" /><span class="cell-badge" style="color:var(--red)">${aimArrow}${rotSym}</span>`;
          }
        }
        if (smk > 0 && !isBot && !ent) inner += `<span class="cell-top-badge" style="color:var(--cyan);">💨${smk}</span>`;
        if (hasUhRadar && s.tick % 2 === 1) {
          const nextKostyuk = s.entities.some(kEnt => kEnt.hp > 0 && kEnt.kind === 'kostyuk' && (Math.abs(kEnt.r - r) + Math.abs(kEnt.c - c) === 1));
          if (nextKostyuk) inner += `<span class="cell-top-badge" style="color:var(--pink);">⚡ЧЁТ</span>`;
        }
        cellsHtml += `<div class="${cls}">${inner}</div>`;
      }
    }

    // Laser SVG
    const sx = 100 / s.cols;
    const sy = 100 / s.rows;
    let svgLines = '';
    for (const e of s.entities) {
      if (e.hp <= 0 || e.kind !== 'ramm') continue;
      const tr = ULTRA.traceLaser(s, e);
      let pts = `${(e.c + 0.5) * sx},${(e.r + 0.5) * sy}`;
      for (const p of tr.path) pts += ` ${(p.c + 0.5) * sx},${(p.r + 0.5) * sy}`;
      svgLines += `<polyline points="${pts}" fill="none" stroke="#ef4444" stroke-width="2.2" class="beam-anim" />`;
    }

    const renderSlotRow = (buf, maxLen, bufName) => {
      const slots = [];
      for (let i = 0; i < maxLen; i++) {
        const op = buf[i];
        if (op) {
          slots.push(`<button class="prog-slot ${op === 'F1' ? 'f1-call' : ''}" data-udel="${bufName}:${i}">${ULTRA.OPS[op].label}</button>`);
        } else {
          slots.push(`<div class="prog-slot empty-slot">${i + 1}</div>`);
        }
      }
      return slots.join('');
    };

    const opButtons = ch.allowOps.map(op => `
      <button class="btn btn-sm ${op === 'F1' ? 'btn-gold' : ''}" data-uadd="${op}" title="${ULTRA.OPS[op].desc}">
        ${ULTRA.OPS[op].label}
      </button>
    `).join('');

    const repBtns = [1, 2, 3, 4].filter(n => n <= ch.maxRepeat).map(n => `
      <button class="btn btn-sm ${app.uRep === n ? 'btn-primary' : ''}" data-urep="${n}">×${n}</button>
    `).join('');

    root.innerHTML = `
      <div class="level-strip">${chips}</div>

      <div class="desktop-split">
        <div class="card" style="border-color:rgba(239,68,68,0.45);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <span class="tag red">💀 ТИК ${s.tick} / ${app.uTimeline.length - 1}</span>
            <div class="btn-row">
              <button class="btn btn-sm" id="btnUhPrev" ${app.uTick <= 0 ? 'disabled' : ''}>⏮</button>
              <button class="btn btn-sm" id="btnUhNext" ${app.uTick >= app.uTimeline.length - 1 ? 'disabled' : ''}>⏭</button>
              <button class="btn btn-sm" id="btnUhClear">🗑️</button>
            </div>
          </div>

          <div class="board-wrap">
            <div class="board-grid" style="grid-template-columns:repeat(${s.cols},1fr); grid-template-rows:repeat(${s.rows},1fr);">${cellsHtml}</div>
            <svg class="board-svg" viewBox="0 0 100 100" preserveAspectRatio="none">${svgLines}</svg>
          </div>

          <div class="small" style="margin-top:8px; color:${s.won ? 'var(--green)' : (s.lost ? 'var(--red)' : 'var(--cyan)')}; font-weight:700;">
            ${s.won ? '🌊 УСПЕХ! Программа прошла камеру!' : (s.lost ? '💀 СБОЙ: ' + s.failReason : (s.events[s.events.length - 1] || 'Запрограммируй маршрут'))}
          </div>
        </div>

        <div style="display:flex; flex-direction:column; gap:10px;">
          <div class="card uh-banner">
            <div style="display:flex; gap:10px; align-items:center;">
              <img class="avatar" src="${char.img}" alt="${char.name}" />
              <div>
                <span class="tag red">${ch.concept}</span>
                <div class="h2" style="margin-top:4px;">${ch.title}</div>
              </div>
            </div>
            <p class="muted small" style="margin:6px 0 0;">${ch.brief}</p>
            ${ch.requireKillAllRamm ? '<div class="tag gold" style="margin-top:6px;">⚡ Обязательно уничтожить все Рамм!</div>' : ''}
          </div>

          <div class="card">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; gap:6px; flex-wrap:wrap;">
              <button class="btn btn-sm ${app.uTargetBuf === 'MAIN' ? 'btn-primary' : ''}" data-ubuf="MAIN">MAIN (${app.uMain.length}/${maxMainEff})</button>
              <div class="btn-row">Повтор: ${repBtns}</div>
            </div>
            <div class="prog-slots">${renderSlotRow(app.uMain, maxMainEff, 'MAIN')}</div>

            ${ch.maxF1 > 0 ? `
              <div style="display:flex; justify-content:space-between; align-items:center; margin:8px 0 6px;">
                <button class="btn btn-sm ${app.uTargetBuf === 'F1' ? 'btn-gold' : ''}" data-ubuf="F1">Подпрограмма F1 (${app.uF1.length}/${ch.maxF1})</button>
              </div>
              <div class="prog-slots">${renderSlotRow(app.uF1, ch.maxF1, 'F1')}</div>
            ` : ''}

            <div class="btn-row" style="margin-top:10px;">${opButtons}</div>
            ${extraSlots > 0 && app.uBonusMain === 0 ? `<button class="btn btn-sm" style="margin-top:8px;" id="btnUseSlot">🩹 +1 Слот MAIN (${extraSlots})</button>` : ''}
            <button class="btn btn-pink" style="width:100%; margin-top:10px;" id="btnUhRun" ${app.uMain.length === 0 ? 'disabled' : ''}>
              ▶ ЗАПУСТИТЬ АЛГОРИТМ
            </button>
          </div>
        </div>
      </div>
    `;

    root.querySelectorAll('[data-ulvl]').forEach(b => {
      b.addEventListener('click', () => { AUDIO.click(); loadUltraChamber(Number(b.dataset.ulvl)); render(); });
    });
    root.querySelectorAll('[data-ubuf]').forEach(b => {
      b.addEventListener('click', () => { AUDIO.click(); app.uTargetBuf = b.dataset.ubuf; render(); });
    });
    root.querySelectorAll('[data-urep]').forEach(b => {
      b.addEventListener('click', () => { AUDIO.click(); app.uRep = Number(b.dataset.urep); render(); });
    });
    root.querySelectorAll('[data-uadd]').forEach(b => {
      b.addEventListener('click', () => {
        const op = b.dataset.uadd;
        if (app.uTargetBuf === 'F1') {
          if (op === 'F1' || app.uF1.length >= ch.maxF1) { AUDIO.deny(); return; }
          app.uF1.push(op);
        } else {
          if (app.uMain.length >= maxMainEff) { AUDIO.deny(); return; }
          app.uMain.push(op);
        }
        AUDIO.place();
        render();
      });
    });
    root.querySelectorAll('[data-udel]').forEach(b => {
      b.addEventListener('click', () => {
        const [buf, idx] = b.dataset.udel.split(':');
        if (buf === 'MAIN') app.uMain.splice(Number(idx), 1);
        else app.uF1.splice(Number(idx), 1);
        AUDIO.remove();
        render();
      });
    });
    const useSlotBtn = root.querySelector('#btnUseSlot');
    if (useSlotBtn) {
      useSlotBtn.addEventListener('click', () => {
        if ((app.save.consumables?.extra_slot || 0) <= 0 || app.uBonusMain > 0) return;
        app.save.consumables.extra_slot--;
        app.uBonusMain = 1;
        persistSave();
        AUDIO.place();
        render();
      });
    }

    root.querySelector('#btnUhClear').addEventListener('click', () => {
      stopUltraPlayback();
      app.uMain = [];
      app.uF1 = [];
      app.uTimeline = ULTRA.runSimulation(ch, [], [], 1).timeline;
      app.uTick = 0;
      AUDIO.remove();
      render();
    });
    root.querySelector('#btnUhPrev').addEventListener('click', () => {
      stopUltraPlayback();
      app.uTick = Math.max(0, app.uTick - 1);
      AUDIO.click();
      render();
    });
    root.querySelector('#btnUhNext').addEventListener('click', () => {
      stopUltraPlayback();
      app.uTick = Math.min(app.uTimeline.length - 1, app.uTick + 1);
      AUDIO.click();
      render();
    });
    root.querySelector('#btnUhRun').addEventListener('click', () => {
      stopUltraPlayback();
      const sim = ULTRA.runSimulation(ch, app.uMain, app.uF1, app.uRep);
      app.uTimeline = sim.timeline;
      app.uTick = 0;
      AUDIO.nod();
      render();
      app.uPlayTimer = setInterval(() => {
        if (app.uTick < app.uTimeline.length - 1) {
          app.uTick++;
          AUDIO.click();
          render();
        } else {
          stopUltraPlayback();
          const final = app.uTimeline[app.uTimeline.length - 1];
          if (final.won) {
            const insight = ch.maxF1 > 0 ? 'algo_loops' : 'phase_timing';
            const { gurGain, newAchs } = rewardWin('ultra', ch.id, false, false, 2, insight);
            AUDIO.win();
            showModal(`
              <div style="text-align:center;">
                <img class="avatar avatar-lg" src="${LORE.CHARACTERS.bigmuk.img}" alt="Бигмук" />
                <div class="h1" style="margin-top:8px;">СИНГУЛЯРНОСТЬ ПРОЙДЕНА!</div>
                <p class="muted">${ch.title} взломана за ${final.tick} тиков.</p>
                <div class="tag gold" style="margin-bottom:8px;">+${gurGain} GUR • 💀 Элита 3115</div>
                <div style="margin-bottom:10px;">${renderAchBanner(newAchs)}</div>
                <div class="btn-row" style="justify-content:center;">
                  <button class="btn" id="mStayU">Остаться</button>
                  <button class="btn btn-primary" id="mNextU">${app.uIdx < ULTRA.CAMPAIGN.length - 1 ? 'Следующая камера →' : 'К Штабу'}</button>
                </div>
              </div>
            `);
            document.getElementById('mStayU').addEventListener('click', closeModal);
            document.getElementById('mNextU').addEventListener('click', () => {
              closeModal();
              if (app.uIdx < ULTRA.CAMPAIGN.length - 1) loadUltraChamber(app.uIdx + 1);
              render();
            });
          } else {
            AUDIO.fail();
          }
        }
      }, 240);
    });
  }

  function render() {
    const main = document.getElementById('mainView');
    if (app.tab !== 'ultra') stopUltraPlayback();
    if (app.tab === 'hub') renderHub(main);
    else if (app.tab === 'turbine') renderTurbine(main);
    else if (app.tab === 'oracle') renderOracle(main);
    else if (app.tab === 'tactics') renderTactics(main);
    else if (app.tab === 'meta') renderMeta(main);
    else if (app.tab === 'ultra') renderUltra(main);
    else if (app.tab === 'codex') renderCodex(main);
  }

  function init() {
    loadTurbineLevel(0);
    loadOracleCase(0);
    loadTacticsLevel(0);
    loadMetaLevel(0);
    loadUltraChamber(0);
    applyShopPrefs();
    updateHeader();

    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => setTab(btn.dataset.tab));
    });

    document.getElementById('btnHomeLogo').addEventListener('click', () => setTab('hub'));
    document.getElementById('btnUltraTop').addEventListener('click', () => setTab('ultra'));
    document.getElementById('btnMarketTop').addEventListener('click', () => {
      app.codexTab = 'market';
      setTab('codex');
    });

    document.getElementById('btnMute').addEventListener('click', () => {
      const m = AUDIO.toggleMute();
      document.getElementById('btnMute').textContent = m ? '🔇' : '🔊';
      document.getElementById('btnRave').classList.toggle('active', AUDIO.raveOn);
    });

    document.getElementById('btnRave').addEventListener('click', () => {
      const on = AUDIO.toggleRave();
      document.getElementById('btnRave').classList.toggle('active', on);
      document.getElementById('btnMute').textContent = AUDIO.muted ? '🔇' : '🔊';
    });

    document.getElementById('modalOverlay').addEventListener('click', e => {
      if (e.target.id === 'modalOverlay') closeModal();
    });

    window.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'Escape') closeModal();

      if (app.tab === 'turbine' && (e.key === 'r' || e.key === 'R')) {
        app.tPlaced = {}; app.tWinShown = false; render();
      } else if (app.tab === 'tactics') {
        if ((e.key === 'z' || e.key === 'Z') && app.xUndo.length > 0) {
          app.xState = app.xUndo.pop(); render();
        } else if (e.key === ' ') {
          e.preventDefault();
          const btn = document.getElementById('btnEndTurn');
          if (btn && !btn.disabled) btn.click();
        }
      } else if (app.tab === 'oracle' && e.key === ' ') {
        e.preventDefault();
        const btn = document.getElementById('btnProbe');
        if (btn && !btn.disabled) btn.click();
      } else if (app.tab === 'meta') {
        if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { e.preventDefault(); stepMeta(0); }
        else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); stepMeta(1); }
        else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); stepMeta(2); }
        else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); stepMeta(3); }
        else if ((e.key === 'z' || e.key === 'Z') && app.mUndo.length > 0) { app.mState = app.mUndo.pop(); render(); }
        else if (e.key === 'r' || e.key === 'R') { loadMetaLevel(app.mIdx); render(); }
      }
    });

    render();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
