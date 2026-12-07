// PILLAR 3: JIHAD TACTICS 3115 — DETERMINISTIC CAUSAL-CHAIN GAME THEORY ENGINE (EXPANDED EDITION)
(function (global) {
  'use strict';

  const DIRS = [
    { dr: -1, dc: 0, name: 'N', arrow: '↑' },
    { dr: 0, dc: 1, name: 'E', arrow: '→' },
    { dr: 1, dc: 0, name: 'S', arrow: '↓' },
    { dr: 0, dc: -1, name: 'W', arrow: '←' }
  ];

  const ALLY_INFO = {
    gurych: {
      name: 'Гурыч',
      moveRange: 2,
      actions: [
        { id: 'smoke_cross', name: '💨 Косяк', desc: 'Дым (+) на клетку и соседей в радиусе 2 (ослепляет Завуч).' },
        { id: 'valenok', name: '🥾 Валенок', desc: 'Бросок по линии: толкает первую цель на 1 клетку + ставит дым.' }
      ]
    },
    dj_gurych: {
      name: 'DJ Гурыч',
      moveRange: 2,
      actions: [
        { id: 'bass_wave', name: '🎧 Суб-Бас', desc: 'Волна вокруг себя (крест): отталкивает всех соседей на 1 кл. и накрывает дымом!' }
      ]
    },
    britven: {
      name: 'Бритвень',
      moveRange: 1,
      immovable: true,
      actions: [
        { id: 'nod_push', name: '🦔 Кивок', desc: 'Толкает соседа на 1 кл. Пассив: отражает луч Рамм на 180°!' }
      ]
    },
    egor: {
      name: 'Егор (Нива)',
      moveRange: 1,
      actions: [
        { id: 'niva_ram', name: '🚙 Таран', desc: 'Мчит по линии до цели и толкает её на 1 кл. (Удар о стену = −1 HP).' }
      ]
    },
    mark: {
      name: 'Марк',
      moveRange: 2,
      actions: [
        { id: 'phase_swap', name: '🔀 Свап', desc: 'Меняет местами две любые фигуры в радиусе 3 от Марка.' }
      ]
    },
    yepyp: {
      name: 'Епып',
      moveRange: 2,
      actions: [
        { id: 'square_wheel', name: '□ Колесо', desc: 'Ставит на пустую клетку (радиус 2) Квадратное колесо (поворот луча на 90°).' }
      ]
    },
    sidorov: {
      name: 'Сидоров',
      moveRange: 2,
      actions: [
        { id: 'fall_decoy', name: '🛹 Падение', desc: 'Толкает соседа на 1 кл. и разворачивает его прицел на 90° по часовой!' }
      ]
    }
  };

  function cloneState(s) {
    return JSON.parse(JSON.stringify(s));
  }

  function k(r, c) {
    return `${r},${c}`;
  }

  function inBounds(s, r, c) {
    return r >= 0 && r < s.rows && c >= 0 && c < s.cols;
  }

  function getEntityAt(s, r, c) {
    return s.entities.find(e => e.hp > 0 && e.r === r && e.c === c) || null;
  }

  function isWall(s, r, c) {
    return s.walls.some(w => w.r === r && w.c === c);
  }

  function hasWheel(s, r, c) {
    return s.wheels.some(w => w.r === r && w.c === c);
  }

  function isSlippery(s, r, c) {
    return (s.slippery || []).some(w => w.r === r && w.c === c);
  }

  function hasSmoke(s, r, c) {
    return (s.smoke[k(r, c)] || 0) > 0;
  }

  function addSmoke(s, r, c, turns = 2) {
    if (!inBounds(s, r, c) || isWall(s, r, c)) return;
    s.smoke[k(r, c)] = Math.max(s.smoke[k(r, c)] || 0, turns);
  }

  function getMoveTargets(s, entity) {
    if (entity.moved) return [];
    const range = ALLY_INFO[entity.kind].moveRange;
    const dist = new Map();
    const q = [{ r: entity.r, c: entity.c, d: 0 }];
    dist.set(k(entity.r, entity.c), 0);
    const results = [];

    while (q.length > 0) {
      const cur = q.shift();
      if (cur.d > 0) results.push({ r: cur.r, c: cur.c });
      if (cur.d >= range) continue;
      for (const dir of DIRS) {
        const nr = cur.r + dir.dr;
        const nc = cur.c + dir.dc;
        const keyStr = k(nr, nc);
        if (!inBounds(s, nr, nc) || isWall(s, nr, nc) || dist.has(keyStr)) continue;
        if (getEntityAt(s, nr, nc)) continue;
        dist.set(keyStr, cur.d + 1);
        q.push({ r: nr, c: nc, d: cur.d + 1 });
      }
    }
    return results;
  }

  function pushEntity(s, target, dirIdx, events, maxSlides = 3) {
    if (!target || target.hp <= 0) return;
    if (target.kind === 'britven') {
      events.push('Бритвень неподвижен!');
      return;
    }

    for (let step = 0; step < maxSlides; step++) {
      const nr = target.r + DIRS[dirIdx].dr;
      const nc = target.c + DIRS[dirIdx].dc;

      if (!inBounds(s, nr, nc) || isWall(s, nr, nc)) {
        damageEntity(s, target, 1, events, 'удар о стену');
        return;
      }

      const blocker = getEntityAt(s, nr, nc);
      if (blocker) {
        damageEntity(s, target, 1, events, `столкновение с ${blocker.kind}`);
        damageEntity(s, blocker, 1, events, 'столкновение');
        return;
      }

      target.r = nr;
      target.c = nc;

      if (isSlippery(s, nr, nc)) {
        events.push(`🟢 ${target.kind} проскользнул по Склизкому Жижу!`);
        continue; // Slide one extra tile!
      }
      break;
    }
  }

  function damageEntity(s, target, dmg, events, reason = '') {
    if (!target || target.hp <= 0) return;
    if (target.kind === 'zavuch') return;
    target.hp -= dmg;
    if (target.kind === 'torch' && target.hp <= 0) {
      detonateTorch(s, target.r, target.c, events);
    } else if (target.hp <= 0) {
      events.push(`${target.kind} выведен из строя (${reason})!`);
      if (target.team === 'ally') s.lost = true;
    } else {
      events.push(`${target.kind} получил урон (${reason}), HP=${target.hp}`);
    }
  }

  function detonateTorch(s, r, c, events) {
    events.push(`💥 Торч-патрон детонировал на (${r},${c})!`);
    const pts = [[r, c], [r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]];
    for (const [pr, pc] of pts) {
      if (!inBounds(s, pr, pc) || isWall(s, pr, pc)) continue;
      addSmoke(s, pr, pc, 2);
      const ent = getEntityAt(s, pr, pc);
      if (ent && ent.team === 'enemy' && ent.kind !== 'zavuch') {
        damageEntity(s, ent, 1, events, 'взрыв Торч-патрона');
      }
    }
  }

  function traceLaser(s, ramm) {
    const path = [];
    let dir = ramm.aim;
    let cr = ramm.r;
    let cc = ramm.c;
    const visited = new Set();
    let hitEntity = null;

    for (let step = 0; step < 36; step++) {
      cr += DIRS[dir].dr;
      cc += DIRS[dir].dc;
      if (!inBounds(s, cr, cc) || isWall(s, cr, cc)) break;

      const sig = `${cr},${cc},${dir}`;
      if (visited.has(sig)) break;
      visited.add(sig);

      path.push({ r: cr, c: cc, dir });

      const ent = getEntityAt(s, cr, cc);
      if (ent) {
        if (ent.kind === 'britven') {
          dir = (dir + 2) % 4;
          continue;
        }
        hitEntity = ent;
        break;
      }

      if (hasWheel(s, cr, cc)) {
        dir = (dir + 1) % 4;
      }
    }

    return { path, hitEntity };
  }

  function computeZavuchPath(s, zavuch) {
    if (hasSmoke(s, zavuch.r, zavuch.c)) return [];
    const allies = s.entities.filter(e => e.team === 'ally' && e.hp > 0);
    if (allies.length === 0) return [];

    const q = [{ r: zavuch.r, c: zavuch.c, path: [] }];
    const seen = new Set([k(zavuch.r, zavuch.c)]);
    while (q.length > 0) {
      const cur = q.shift();
      if (allies.some(a => a.r === cur.r && a.c === cur.c)) return cur.path.slice(0, 2);
      for (const d of DIRS) {
        const nr = cur.r + d.dr;
        const nc = cur.c + d.dc;
        const ks = k(nr, nc);
        if (!inBounds(s, nr, nc) || isWall(s, nr, nc) || seen.has(ks)) continue;
        const occ = getEntityAt(s, nr, nc);
        if (occ && occ.team !== 'ally') continue;
        seen.add(ks);
        q.push({ r: nr, c: nc, path: [...cur.path, { r: nr, c: nc }] });
      }
    }
    return [];
  }

  function refreshIntents(s) {
    for (const e of s.entities) {
      if (e.hp <= 0 || e.team !== 'enemy') continue;
      if (e.kind === 'ramm' && typeof e.aim !== 'number') e.aim = 2;
      else if (e.kind === 'zavuch') e.intentPath = computeZavuchPath(s, e);
    }
  }

  function getActionTargets(s, ally, actionId) {
    if (ally.acted) return [];
    const targets = [];
    if (actionId === 'smoke_cross') {
      for (let r = 0; r < s.rows; r++) {
        for (let c = 0; c < s.cols; c++) {
          if (!isWall(s, r, c) && Math.abs(r - ally.r) + Math.abs(c - ally.c) <= 2) {
            targets.push({ r, c });
          }
        }
      }
    } else if (actionId === 'bass_wave') {
      targets.push({ r: ally.r, c: ally.c });
    } else if (actionId === 'valenok' || actionId === 'niva_ram') {
      for (let d = 0; d < 4; d++) {
        const nr = ally.r + DIRS[d].dr;
        const nc = ally.c + DIRS[d].dc;
        if (inBounds(s, nr, nc) && !isWall(s, nr, nc)) targets.push({ r: nr, c: nc, dir: d });
      }
    } else if (actionId === 'nod_push' || actionId === 'fall_decoy') {
      for (let d = 0; d < 4; d++) {
        const nr = ally.r + DIRS[d].dr;
        const nc = ally.c + DIRS[d].dc;
        const ent = getEntityAt(s, nr, nc);
        if (ent) targets.push({ r: nr, c: nc, dir: d });
      }
    } else if (actionId === 'phase_swap') {
      for (const e of s.entities) {
        if (e.hp > 0 && Math.abs(e.r - ally.r) + Math.abs(e.c - ally.c) <= 3) {
          targets.push({ r: e.r, c: e.c, entityId: e.id });
        }
      }
    } else if (actionId === 'square_wheel') {
      for (let r = 0; r < s.rows; r++) {
        for (let c = 0; c < s.cols; c++) {
          if (!isWall(s, r, c) && !getEntityAt(s, r, c) && Math.abs(r - ally.r) + Math.abs(c - ally.c) <= 2) {
            targets.push({ r, c });
          }
        }
      }
    }
    return targets;
  }

  function applyMove(state, allyId, toR, toC) {
    const s = cloneState(state);
    const ally = s.entities.find(e => e.id === allyId);
    if (!ally || ally.moved) return { state: s, events: [] };
    ally.r = toR;
    ally.c = toC;
    ally.moved = true;
    return { state: s, events: [`${ALLY_INFO[ally.kind].name} переместился.`] };
  }

  function applyAction(state, allyId, actionId, target) {
    const s = cloneState(state);
    const ally = s.entities.find(e => e.id === allyId);
    if (!ally || ally.acted) return { state: s, events: [] };
    const events = [];

    if (actionId === 'smoke_cross') {
      const pts = [[target.r, target.c], [target.r - 1, target.c], [target.r + 1, target.c], [target.r, target.c - 1], [target.r, target.c + 1]];
      for (const [pr, pc] of pts) addSmoke(s, pr, pc, 2);
      events.push('💨 Гурыч напустил дым из Косяка Знаний!');
    } else if (actionId === 'bass_wave') {
      addSmoke(s, ally.r, ally.c, 2);
      for (let d = 0; d < 4; d++) {
        const nr = ally.r + DIRS[d].dr;
        const nc = ally.c + DIRS[d].dc;
        addSmoke(s, nr, nc, 2);
        const ent = getEntityAt(s, nr, nc);
        if (ent) pushEntity(s, ent, d, events);
      }
      events.push('🎧 DJ Гурыч обрушил суб-басовый ПЫЩ-дроп!');
    } else if (actionId === 'valenok') {
      const dir = target.dir;
      let cr = ally.r, cc = ally.c, hit = null, lastR = cr, lastC = cc;
      for (let step = 0; step < 6; step++) {
        cr += DIRS[dir].dr;
        cc += DIRS[dir].dc;
        if (!inBounds(s, cr, cc) || isWall(s, cr, cc)) break;
        lastR = cr; lastC = cc;
        const ent = getEntityAt(s, cr, cc);
        if (ent) { hit = ent; break; }
      }
      addSmoke(s, lastR, lastC, 2);
      if (hit) {
        events.push(`🥾 Боевой валенок попал в ${hit.kind}!`);
        pushEntity(s, hit, dir, events);
      } else events.push('🥾 Валенок пролетел в пустоту.');
    } else if (actionId === 'nod_push') {
      const hit = getEntityAt(s, target.r, target.c);
      if (hit) {
        events.push(`🦔 Бритвень молча кивнул в сторону ${hit.kind}.`);
        pushEntity(s, hit, target.dir, events);
      }
    } else if (actionId === 'fall_decoy') {
      const hit = getEntityAt(s, target.r, target.c);
      if (hit) {
        if (typeof hit.aim === 'number') {
          hit.aim = (hit.aim + 1) % 4;
          events.push(`🛹 Сидоров упал рядом — прицел ${hit.kind} сбился на 90°!`);
        }
        pushEntity(s, hit, target.dir, events);
      }
    } else if (actionId === 'niva_ram') {
      const dir = target.dir;
      let cr = ally.r, cc = ally.c, hit = null;
      for (let step = 0; step < 6; step++) {
        const nr = cr + DIRS[dir].dr;
        const nc = cc + DIRS[dir].dc;
        if (!inBounds(s, nr, nc) || isWall(s, nr, nc)) break;
        const ent = getEntityAt(s, nr, nc);
        if (ent) { hit = ent; break; }
        cr = nr; cc = nc;
      }
      ally.r = cr; ally.c = cc;
      events.push('🚙 Егор на Ниве: УАААА!');
      if (hit) pushEntity(s, hit, dir, events);
    } else if (actionId === 'phase_swap') {
      const e1 = s.entities.find(e => e.id === target.entity1Id);
      const e2 = s.entities.find(e => e.id === target.entity2Id);
      if (e1 && e2 && e1.id !== e2.id) {
        const tr = e1.r, tc = e1.c;
        e1.r = e2.r; e1.c = e2.c;
        e2.r = tr; e2.c = tc;
        events.push(`🔀 Марк поменял местами ${e1.kind} и ${e2.kind}!`);
      }
    } else if (actionId === 'square_wheel') {
      const idx = s.wheels.findIndex(w => w.r === target.r && w.c === target.c);
      if (idx >= 0) s.wheels.splice(idx, 1);
      else s.wheels.push({ r: target.r, c: target.c });
      events.push('□ Епып поставил Квадратное Колесо!');
    }

    ally.acted = true;
    checkWinLoss(s);
    return { state: s, events };
  }

  function endPlayerTurn(state) {
    const s = cloneState(state);
    const events = [];

    // 1. Vacuums pull along cardinal lines (range 2) and clear adjacent smoke
    for (const e of s.entities) {
      if (e.hp <= 0 || e.kind !== 'vacuum') continue;
      for (const d of DIRS) delete s.smoke[k(e.r + d.dr, e.c + d.dc)];
      delete s.smoke[k(e.r, e.c)];
      for (let d = 0; d < 4; d++) {
        for (let dist = 1; dist <= 2; dist++) {
          const pr = e.r + DIRS[d].dr * dist;
          const pc = e.c + DIRS[d].dc * dist;
          if (!inBounds(s, pr, pc) || isWall(s, pr, pc)) break;
          const target = getEntityAt(s, pr, pc);
          if (target) {
            if (dist === 1) {
              if (target.kind === 'torch') damageEntity(s, target, 1, events, 'засосало в пылесос');
            } else {
              pushEntity(s, target, (d + 2) % 4, events);
            }
            break;
          }
        }
      }
    }

    // 2. Kostyuk ultrasonic cross pulse (clears smoke + hits adjacent allies)
    for (const e of s.entities) {
      if (e.hp <= 0 || e.kind !== 'kostyuk') continue;
      for (const d of DIRS) {
        const nr = e.r + d.dr;
        const nc = e.c + d.dc;
        delete s.smoke[k(nr, nc)];
        const ent = getEntityAt(s, nr, nc);
        if (ent && (ent.team === 'ally' || ent.kind === 'torch')) {
          damageEntity(s, ent, 1, events, 'ультразвук Костюк');
        }
      }
    }

    // 3. Tryastsina diagonal flask throw (hits diagonal neighbors!)
    for (const e of s.entities) {
      if (e.hp <= 0 || e.kind !== 'tryastsina') continue;
      const diags = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
      for (const [dr, dc] of diags) {
        const ent = getEntityAt(s, e.r + dr, e.c + dc);
        if (ent && ent.kind !== 'zavuch') {
          damageEntity(s, ent, 1, events, 'кислота Трясцины');
        }
      }
    }

    // 4. Ramm fires laser!
    for (const e of s.entities) {
      if (e.hp <= 0 || e.kind !== 'ramm') continue;
      const trace = traceLaser(s, e);
      if (trace.hitEntity) {
        events.push(`⚡ Луч Рамм попал в ${trace.hitEntity.kind}!`);
        damageEntity(s, trace.hitEntity, 1, events, 'луч калькулятора Рамм');
      }
    }

    // 5. Zavuch walks (unless blinded by Smoke!)
    for (const e of s.entities) {
      if (e.hp <= 0 || e.kind !== 'zavuch') continue;
      if (hasSmoke(s, e.r, e.c)) {
        events.push('🌫️ Завуч в дыму не видит и стоит на месте!');
        continue;
      }
      const path = computeZavuchPath(s, e);
      for (const step of path) {
        if (hasSmoke(s, step.r, step.c)) {
          e.r = step.r; e.c = step.c;
          events.push('🌫️ Завуч шагнула в дым и ослепла!');
          break;
        }
        const occ = getEntityAt(s, step.r, step.c);
        if (occ && occ.team === 'ally') {
          damageEntity(s, occ, 99, events, 'поймана Завучем!');
          break;
        }
        if (!occ) { e.r = step.r; e.c = step.c; }
      }
    }

    for (const keyStr of Object.keys(s.smoke)) {
      s.smoke[keyStr]--;
      if (s.smoke[keyStr] <= 0) delete s.smoke[keyStr];
    }

    for (const e of s.entities) {
      if (e.team === 'ally') {
        e.moved = false;
        e.acted = false;
      }
    }

    s.turn++;
    checkWinLoss(s);
    if (!s.won && !s.lost && s.turn > s.maxTurns) {
      s.lost = true;
      events.push('⌛ Время операции вышло — комиссия оцепила подвал!');
    }
    if (!s.won && !s.lost) refreshIntents(s);

    return { state: s, events };
  }

  function checkWinLoss(s) {
    const aliveAllies = s.entities.filter(e => e.team === 'ally' && e.hp > 0);
    if (aliveAllies.length < s.initialAllyCount) s.lost = true;
    const aliveTargets = s.entities.filter(e => e.team === 'enemy' && e.kind !== 'zavuch' && e.hp > 0);
    if (!s.lost && aliveTargets.length === 0) s.won = true;
  }

  function createInitialState(level) {
    const s = {
      id: level.id,
      rows: level.rows,
      cols: level.cols,
      turn: 1,
      maxTurns: level.maxTurns,
      walls: level.walls.map(w => ({ ...w })),
      wheels: (level.wheels || []).map(w => ({ ...w })),
      slippery: (level.slippery || []).map(w => ({ ...w })),
      smoke: { ...(level.smoke || {}) },
      entities: level.entities.map((e, idx) => ({
        id: e.id || `ent_${idx}`,
        moved: false,
        acted: false,
        ...e
      })),
      won: false,
      lost: false
    };
    s.initialAllyCount = s.entities.filter(e => e.team === 'ally').length;
    refreshIntents(s);
    return s;
  }

  // 18 HANDCRAFTED TACTICAL MISSIONS ACROSS 3 ACTS
  const CAMPAIGN = [
    // --- ACT I ---
    {
      id: 'tac1', act: 1, title: '1: Обратный Кивок', character: 'britven', concept: 'Отражение 180°',
      brief: 'Поставь Бритвеня под луч Рамм — он отразит лазер назад, а Гурычем укрой дымом Завуч.',
      rows: 5, cols: 5, maxTurns: 2,
      walls: [{ r: 1, c: 1 }, { r: 3, c: 1 }], wheels: [], slippery: [], smoke: {},
      entities: [
        { id: 'g', kind: 'gurych', team: 'ally', r: 4, c: 0, hp: 1 },
        { id: 'b', kind: 'britven', team: 'ally', r: 3, c: 2, hp: 1 },
        { id: 'r1', kind: 'ramm', team: 'enemy', r: 2, c: 4, hp: 1, aim: 3 },
        { id: 'z1', kind: 'zavuch', team: 'enemy', r: 0, c: 0, hp: 9 }
      ]
    },
    {
      id: 'tac2', act: 1, title: '2: Залп Торч-патрона', character: 'gurych', concept: 'Каскадный сдвиг',
      brief: 'Сдвинь бочку Торч-патрона валенком или Нивой, чтобы её взрыв сжёг и Рамм, и Пылесос.',
      rows: 5, cols: 5, maxTurns: 2,
      walls: [{ r: 0, c: 2 }, { r: 2, c: 4 }], wheels: [], slippery: [], smoke: {},
      entities: [
        { id: 'g', kind: 'gurych', team: 'ally', r: 4, c: 1, hp: 1 },
        { id: 'e', kind: 'egor', team: 'ally', r: 4, c: 3, hp: 1 },
        { id: 't1', kind: 'torch', team: 'obj', r: 2, c: 1, hp: 1 },
        { id: 'r1', kind: 'ramm', team: 'enemy', r: 1, c: 2, hp: 1, aim: 2 },
        { id: 'v1', kind: 'vacuum', team: 'enemy', r: 1, c: 3, hp: 1 }
      ]
    },
    {
      id: 'tac3', act: 1, title: '3: Закон Колеса 90°', character: 'yepyp', concept: 'Поворот луча',
      brief: 'Поставь Епыпом Квадратное Колесо на путь луча Рамм и направь рикошет в Пылесос и бочку!',
      rows: 5, cols: 5, maxTurns: 2,
      walls: [{ r: 0, c: 0 }, { r: 4, c: 4 }], wheels: [], slippery: [], smoke: {},
      entities: [
        { id: 'y', kind: 'yepyp', team: 'ally', r: 3, c: 0, hp: 1 },
        { id: 'g', kind: 'gurych', team: 'ally', r: 4, c: 2, hp: 1 },
        { id: 'r1', kind: 'ramm', team: 'enemy', r: 1, c: 4, hp: 1, aim: 3 },
        { id: 'v1', kind: 'vacuum', team: 'enemy', r: 3, c: 2, hp: 1 },
        { id: 't1', kind: 'torch', team: 'obj', r: 2, c: 2, hp: 1 }
      ]
    },
    {
      id: 'tac4', act: 1, title: '4: Фазовый Перехват', character: 'mark', concept: 'Инверсия угроз (Свап)',
      brief: 'Поменяй Марком фигуры местами так, чтобы луч Рамм подорвал Торч-патрон и оставил Завуч в дыму.',
      rows: 5, cols: 5, maxTurns: 2,
      walls: [{ r: 1, c: 2 }, { r: 3, c: 2 }], wheels: [{ r: 2, c: 0 }], slippery: [], smoke: {},
      entities: [
        { id: 'm', kind: 'mark', team: 'ally', r: 4, c: 2, hp: 1 },
        { id: 'g', kind: 'gurych', team: 'ally', r: 2, c: 1, hp: 1 },
        { id: 'r1', kind: 'ramm', team: 'enemy', r: 2, c: 4, hp: 1, aim: 3 },
        { id: 't1', kind: 'torch', team: 'obj', r: 0, c: 2, hp: 1 },
        { id: 'z1', kind: 'zavuch', team: 'enemy', r: 0, c: 1, hp: 9 }
      ]
    },
    {
      id: 'tac5', act: 1, title: '5: Разгон Нивы', character: 'egor', concept: 'Двойная перегрузка (2 HP)',
      brief: 'У Рамм 2 HP. Скомбинируй таран Егора и отражение Бритвеня за 2 хода.',
      rows: 5, cols: 5, maxTurns: 2,
      walls: [{ r: 0, c: 4 }, { r: 4, c: 0 }], wheels: [], slippery: [], smoke: {},
      entities: [
        { id: 'e', kind: 'egor', team: 'ally', r: 4, c: 1, hp: 1 },
        { id: 'b', kind: 'britven', team: 'ally', r: 1, c: 0, hp: 1 },
        { id: 'r1', kind: 'ramm', team: 'enemy', r: 2, c: 4, hp: 2, aim: 3 },
        { id: 't1', kind: 'torch', team: 'obj', r: 3, c: 3, hp: 1 }
      ]
    },
    {
      id: 'tac6', act: 1, title: '6: Штурм Кабинета 314', character: 'dj_gurych', concept: 'Синхронизация отряда',
      brief: 'Две Рамм, Пылесос и Завуч. Заверни верхний луч Колесом Епыпа в бочку и добей вторую Рамм валенком!',
      rows: 5, cols: 5, maxTurns: 2,
      walls: [{ r: 3, c: 2 }], wheels: [], slippery: [], smoke: {},
      entities: [
        { id: 'g', kind: 'gurych', team: 'ally', r: 4, c: 1, hp: 1 },
        { id: 'm', kind: 'mark', team: 'ally', r: 4, c: 3, hp: 1 },
        { id: 'y', kind: 'yepyp', team: 'ally', r: 2, c: 3, hp: 1 },
        { id: 'r1', kind: 'ramm', team: 'enemy', r: 0, c: 4, hp: 1, aim: 2 },
        { id: 'r2', kind: 'ramm', team: 'enemy', r: 2, c: 2, hp: 1, aim: 3 },
        { id: 'v1', kind: 'vacuum', team: 'enemy', r: 1, c: 1, hp: 1 },
        { id: 't1', kind: 'torch', team: 'obj', r: 1, c: 2, hp: 1 },
        { id: 'z1', kind: 'zavuch', team: 'enemy', r: 3, c: 0, hp: 9 }
      ]
    },

    // --- ACT II: ОСАДА КОСТЮК И СКОЛЬЖЕНИЕ ЖИЖА ---
    {
      id: 'tac7', act: 2, title: '7: Дроп DJ Гурыча', character: 'dj_gurych', concept: 'Круговой толчок (🎧)',
      brief: 'DJ Гурыч окружён! Шагни в эпицентр и нажми Суб-Бас — ударная волна швырнёт Костюк и Пылесос в стены!',
      rows: 5, cols: 5, maxTurns: 2,
      walls: [{ r: 0, c: 2 }], wheels: [], slippery: [], smoke: {},
      entities: [
        { id: 'dj', kind: 'dj_gurych', team: 'ally', r: 2, c: 2, hp: 1 },
        { id: 'k1', kind: 'kostyuk', team: 'enemy', r: 1, c: 2, hp: 1 },
        { id: 'v1', kind: 'vacuum', team: 'enemy', r: 1, c: 4, hp: 1 },
        { id: 'r1', kind: 'ramm', team: 'enemy', r: 1, c: 0, hp: 1, aim: 1 }
      ]
    },
    {
      id: 'tac8', act: 2, title: '8: Ролики Сидорова', character: 'sidorov', concept: 'Поворот прицела врага',
      brief: 'Сидоров умеет сбивать прицел Рамм на 90°! Разверни её лазер прямо в её же Пылесос и бочку!',
      rows: 5, cols: 5, maxTurns: 2,
      walls: [{ r: 4, c: 4 }], wheels: [], slippery: [], smoke: {},
      entities: [
        { id: 's', kind: 'sidorov', team: 'ally', r: 2, c: 1, hp: 1 },
        { id: 'b', kind: 'britven', team: 'ally', r: 4, c: 0, hp: 1 },
        { id: 'r1', kind: 'ramm', team: 'enemy', r: 1, c: 2, hp: 1, aim: 0 },
        { id: 't1', kind: 'torch', team: 'obj', r: 1, c: 4, hp: 1 },
        { id: 'v1', kind: 'vacuum', team: 'enemy', r: 2, c: 4, hp: 1 }
      ]
    },
    {
      id: 'tac9', act: 2, title: '9: Бочка Склизкого Жижа', character: 'zhizh', concept: 'Длинное скольжение (🟢)',
      brief: 'Зелёные лужи Жижа удваивают скольжение! Толкни Рамм через лужу прямо в стену или в Торч-патрон!',
      rows: 5, cols: 5, maxTurns: 2,
      walls: [{ r: 0, c: 0 }], wheels: [], slippery: [{ r: 2, c: 2 }], smoke: {},
      entities: [
        { id: 'g', kind: 'gurych', team: 'ally', r: 2, c: 0, hp: 1 },
        { id: 'r1', kind: 'ramm', team: 'enemy', r: 2, c: 1, hp: 1, aim: 3 },
        { id: 't1', kind: 'torch', team: 'obj', r: 2, c: 4, hp: 1 },
        { id: 'v1', kind: 'vacuum', team: 'enemy', r: 1, c: 4, hp: 1 }
      ]
    },
    {
      id: 'tac10', act: 2, title: '10: Дуэт с Костюк', character: 'kostyuk', concept: 'Нейтрализация ультразвука',
      brief: 'Костюк глушит всё в упор (крест +). Подожги её импульсом Торч-патрон или столкни с Нивой!',
      rows: 5, cols: 5, maxTurns: 2,
      walls: [{ r: 2, c: 2 }], wheels: [], slippery: [], smoke: {},
      entities: [
        { id: 'e', kind: 'egor', team: 'ally', r: 4, c: 0, hp: 1 },
        { id: 'm', kind: 'mark', team: 'ally', r: 4, c: 4, hp: 1 },
        { id: 'k1', kind: 'kostyuk', team: 'enemy', r: 1, c: 1, hp: 1 },
        { id: 'r1', kind: 'ramm', team: 'enemy', r: 0, c: 3, hp: 1, aim: 2 },
        { id: 't1', kind: 'torch', team: 'obj', r: 1, c: 3, hp: 1 }
      ]
    },
    {
      id: 'tac11', act: 2, title: '11: Ледяной Бильярд', character: 'zhizh', concept: 'Двойная дорожка Жижа',
      brief: 'Цепочка из двух луж Жижа проносит фигуру через всё поле! Подкатись DJ Гурычем под линию и ударь Суб-Басом!',
      rows: 5, cols: 5, maxTurns: 2,
      walls: [{ r: 0, c: 4 }], wheels: [], slippery: [{ r: 1, c: 2 }, { r: 2, c: 2 }], smoke: {},
      entities: [
        { id: 'dj', kind: 'dj_gurych', team: 'ally', r: 4, c: 1, hp: 1 },
        { id: 's', kind: 'sidorov', team: 'ally', r: 0, c: 0, hp: 1 },
        { id: 'k1', kind: 'kostyuk', team: 'enemy', r: 3, c: 2, hp: 1 },
        { id: 'r1', kind: 'ramm', team: 'enemy', r: 0, c: 2, hp: 1, aim: 2 }
      ]
    },
    {
      id: 'tac12', act: 2, title: '12: Кислота Трясцины', character: 'ramm', concept: 'Огонь по своим (диагонали)',
      brief: 'Училка химии Трясцина бьёт по диагоналям всех подряд! Подставь к ней Рамм или Торч-патрон.',
      rows: 5, cols: 5, maxTurns: 2,
      walls: [{ r: 2, c: 4 }], wheels: [], slippery: [], smoke: {},
      entities: [
        { id: 'm', kind: 'mark', team: 'ally', r: 4, c: 1, hp: 1 },
        { id: 'g', kind: 'gurych', team: 'ally', r: 4, c: 3, hp: 1 },
        { id: 'tr', kind: 'tryastsina', team: 'enemy', r: 1, c: 2, hp: 1 },
        { id: 'r1', kind: 'ramm', team: 'enemy', r: 0, c: 0, hp: 1, aim: 2 },
        { id: 't1', kind: 'torch', team: 'obj', r: 2, c: 1, hp: 1 }
      ]
    },

    // --- ACT III: БОЛЬШИЕ АРЕНЫ 6×6 ---
    {
      id: 'tac13', act: 3, title: '13: Коридоры 6×6', character: 'britven', concept: 'Двойной рикошет',
      brief: 'Просторная арена 6×6. Сначала поверни лазер Колесом Епыпа в бочку, затем убери колесо — и пусть Бритвень отразит луч в саму Рамм!',
      rows: 6, cols: 6, maxTurns: 2,
      walls: [{ r: 2, c: 2 }, { r: 4, c: 3 }], wheels: [], slippery: [], smoke: {},
      entities: [
        { id: 'y', kind: 'yepyp', team: 'ally', r: 2, c: 5, hp: 1 },
        { id: 'b', kind: 'britven', team: 'ally', r: 3, c: 3, hp: 1 },
        { id: 'r1', kind: 'ramm', team: 'enemy', r: 0, c: 4, hp: 1, aim: 2 },
        { id: 't1', kind: 'torch', team: 'obj', r: 1, c: 3, hp: 1 },
        { id: 'v1', kind: 'vacuum', team: 'enemy', r: 1, c: 2, hp: 1 }
      ]
    },
    {
      id: 'tac14', act: 3, title: '14: Взрывная Реакция', character: 'egor', concept: 'Цепной таран',
      brief: 'Трясцина, Костюк и Пылесос в связке. Разгони Ниву, а DJ Гурычем растолкай остатки в бочку.',
      rows: 6, cols: 6, maxTurns: 2,
      walls: [{ r: 0, c: 5 }, { r: 5, c: 0 }], wheels: [], slippery: [{ r: 2, c: 3 }], smoke: {},
      entities: [
        { id: 'e', kind: 'egor', team: 'ally', r: 5, c: 1, hp: 1 },
        { id: 'dj', kind: 'dj_gurych', team: 'ally', r: 4, c: 4, hp: 1 },
        { id: 'tr', kind: 'tryastsina', team: 'enemy', r: 1, c: 1, hp: 1 },
        { id: 'k1', kind: 'kostyuk', team: 'enemy', r: 2, c: 4, hp: 1 },
        { id: 't1', kind: 'torch', team: 'obj', r: 1, c: 4, hp: 1 }
      ]
    },
    {
      id: 'tac15', act: 3, title: '15: Маятник Сидорова', character: 'sidorov', concept: 'Разворот + Свап',
      brief: 'Разверни луч первой Рамм прямо во вторую Рамм! Завуч перекрывай дымом.',
      rows: 6, cols: 6, maxTurns: 2,
      walls: [{ r: 3, c: 2 }], wheels: [], slippery: [], smoke: {},
      entities: [
        { id: 's', kind: 'sidorov', team: 'ally', r: 2, c: 0, hp: 1 },
        { id: 'm', kind: 'mark', team: 'ally', r: 5, c: 3, hp: 1 },
        { id: 'g', kind: 'gurych', team: 'ally', r: 5, c: 0, hp: 1 },
        { id: 'r1', kind: 'ramm', team: 'enemy', r: 1, c: 1, hp: 1, aim: 0 },
        { id: 'r2', kind: 'ramm', team: 'enemy', r: 1, c: 5, hp: 1, aim: 2 },
        { id: 'z1', kind: 'zavuch', team: 'enemy', r: 4, c: 0, hp: 9 }
      ]
    },
    {
      id: 'tac16', act: 3, title: '16: Окружение у Бойлера', character: 'bigmuk', concept: 'Скольжение через центр',
      brief: 'Используй Жиж в центре, чтобы одним дропом проскользить Костюк в Пылесос, а Бритвенем отразить луч в Рамм!',
      rows: 6, cols: 6, maxTurns: 2,
      walls: [{ r: 0, c: 3 }, { r: 5, c: 3 }], wheels: [], slippery: [{ r: 2, c: 2 }, { r: 3, c: 2 }], smoke: {},
      entities: [
        { id: 'dj', kind: 'dj_gurych', team: 'ally', r: 4, c: 1, hp: 1 },
        { id: 'b', kind: 'britven', team: 'ally', r: 2, c: 4, hp: 1 },
        { id: 'r1', kind: 'ramm', team: 'enemy', r: 1, c: 5, hp: 1, aim: 3 },
        { id: 'v1', kind: 'vacuum', team: 'enemy', r: 1, c: 2, hp: 1 },
        { id: 'k1', kind: 'kostyuk', team: 'enemy', r: 4, c: 2, hp: 1 }
      ]
    },
    {
      id: 'tac17', act: 3, title: '17: Перекрёстный Свап', character: 'mark', concept: 'Тотальная перестройка',
      brief: 'Две Рамм и Трясцина с бочкой в углу. Используй диагональный удар Трясцины против них и добей вторую Рамм валенком в стену!',
      rows: 6, cols: 6, maxTurns: 2,
      walls: [{ r: 0, c: 0 }, { r: 2, c: 2 }, { r: 2, c: 3 }], wheels: [], slippery: [], smoke: {},
      entities: [
        { id: 'm', kind: 'mark', team: 'ally', r: 5, c: 2, hp: 1 },
        { id: 'y', kind: 'yepyp', team: 'ally', r: 4, c: 4, hp: 1 },
        { id: 'g', kind: 'gurych', team: 'ally', r: 5, c: 0, hp: 1 },
        { id: 'r1', kind: 'ramm', team: 'enemy', r: 0, c: 4, hp: 1, aim: 2 },
        { id: 'r2', kind: 'ramm', team: 'enemy', r: 1, c: 0, hp: 1, aim: 1 },
        { id: 'tr', kind: 'tryastsina', team: 'enemy', r: 1, c: 4, hp: 1 },
        { id: 't1', kind: 'torch', team: 'obj', r: 0, c: 3, hp: 1 }
      ]
    },
    {
      id: 'tac18', act: 3, title: '18: ФИНАЛ ГУРИН ДЖИХАДА', character: 'dj_gurych', concept: 'Гранд-мастер каскада',
      brief: 'Вся элита инквизиции (Рамм, Костюк, Трясцина, Завуч) на одной карте 6×6. Прикройся дымом, взорви бочку и разгроми всех за 3 хода!',
      rows: 6, cols: 6, maxTurns: 3,
      walls: [{ r: 1, c: 1 }, { r: 2, c: 4 }], wheels: [], slippery: [{ r: 3, c: 3 }], smoke: {},
      entities: [
        { id: 'dj', kind: 'dj_gurych', team: 'ally', r: 5, c: 3, hp: 1 },
        { id: 'm', kind: 'mark', team: 'ally', r: 5, c: 5, hp: 1 },
        { id: 'y', kind: 'yepyp', team: 'ally', r: 5, c: 0, hp: 1 },
        { id: 'r1', kind: 'ramm', team: 'enemy', r: 0, c: 5, hp: 1, aim: 2 },
        { id: 'k1', kind: 'kostyuk', team: 'enemy', r: 1, c: 3, hp: 1 },
        { id: 'tr', kind: 'tryastsina', team: 'enemy', r: 1, c: 2, hp: 1 },
        { id: 't1', kind: 'torch', team: 'obj', r: 0, c: 3, hp: 1 },
        { id: 'z1', kind: 'zavuch', team: 'enemy', r: 2, c: 0, hp: 9 }
      ]
    }
  ];

  function solveTactics(initialState, maxNodes = 8000) {
    let nodes = 0;
    const seen = new Set();

    function hash(s) {
      return `${s.turn}|` + s.entities.filter(e => e.hp > 0).map(e => `${e.id}:${e.r},${e.c},${e.hp},${e.aim ?? ''},${e.moved ? 1 : 0},${e.acted ? 1 : 0}`).join(';') + '|' + s.wheels.map(w => `${w.r},${w.c}`).join(';');
    }

    function dfs(s, trace) {
      if (s.won) return trace;
      if (s.lost || nodes > maxNodes) return null;
      const h = hash(s);
      if (seen.has(h)) return null;
      seen.add(h);
      nodes++;

      const allies = s.entities.filter(e => e.team === 'ally' && e.hp > 0);
      for (const ally of allies) {
        const info = ALLY_INFO[ally.kind];
        if (!ally.acted) {
          for (const act of info.actions) {
            if (act.id === 'phase_swap') {
              const tgts = getActionTargets(s, ally, 'phase_swap');
              for (let i = 0; i < tgts.length; i++) {
                for (let j = i + 1; j < tgts.length; j++) {
                  const res = applyAction(s, ally.id, 'phase_swap', { entity1Id: tgts[i].entityId, entity2Id: tgts[j].entityId });
                  const found = dfs(res.state, [...trace, `${ally.kind}:swap`]);
                  if (found) return found;
                }
              }
            } else {
              const tgts = getActionTargets(s, ally, act.id);
              for (const t of tgts) {
                const res = applyAction(s, ally.id, act.id, t);
                const found = dfs(res.state, [...trace, `${ally.kind}:${act.id}@${t.r},${t.c}`]);
                if (found) return found;
              }
            }
          }
        }
        if (!ally.moved) {
          const moves = getMoveTargets(s, ally);
          for (const m of moves) {
            const res = applyMove(s, ally.id, m.r, m.c);
            const found = dfs(res.state, [...trace, `${ally.kind}:move@${m.r},${m.c}`]);
            if (found) return found;
          }
        }
      }

      const nextTurn = endPlayerTurn(s);
      if (!nextTurn.state.lost) {
        const found = dfs(nextTurn.state, [...trace, 'END_TURN']);
        if (found) return found;
      }
      return null;
    }

    return dfs(initialState, []);
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function generateProceduralTactics(seed = 1, deterministicSeed = null) {
    const baseSeed = deterministicSeed !== null ? deterministicSeed : (Date.now() ^ (seed * 2654435761));
    const rng = mulberry32(baseSeed);

    const allyCombos = [
      ['gurych', 'britven'],
      ['dj_gurych', 'yepyp'],
      ['mark', 'gurych'],
      ['egor', 'sidorov'],
      ['dj_gurych', 'britven']
    ];

    for (let attempt = 0; attempt < 65; attempt++) {
      const used = new Set();
      const pickCell = () => {
        for (let t = 0; t < 20; t++) {
          const r = Math.floor(rng() * 5);
          const c = Math.floor(rng() * 5);
          if (!used.has(k(r, c))) {
            used.add(k(r, c));
            return { r, c };
          }
        }
        return null;
      };

      const walls = [pickCell(), pickCell()].filter(Boolean);
      const slippery = rng() < 0.45 ? [pickCell()].filter(Boolean) : [];
      const combo = allyCombos[Math.floor(rng() * allyCombos.length)];
      const entities = [];

      combo.forEach((kind, idx) => {
        const p = pickCell();
        if (p) entities.push({ id: `a${idx}`, kind, team: 'ally', r: p.r, c: p.c, hp: 1 });
      });

      const rPos = pickCell();
      if (rPos) entities.push({ id: 'r1', kind: 'ramm', team: 'enemy', r: rPos.r, c: rPos.c, hp: 1, aim: Math.floor(rng() * 4) });

      const secondEnemy = rng() < 0.4 ? 'kostyuk' : (rng() < 0.5 ? 'tryastsina' : 'vacuum');
      const vPos = pickCell();
      if (vPos) entities.push({ id: 'e2', kind: secondEnemy, team: 'enemy', r: vPos.r, c: vPos.c, hp: 1 });

      const tPos = pickCell();
      if (tPos) entities.push({ id: 't1', kind: 'torch', team: 'obj', r: tPos.r, c: tPos.c, hp: 1 });

      if (rng() < 0.55) {
        const zPos = pickCell();
        if (zPos) entities.push({ id: 'z1', kind: 'zavuch', team: 'enemy', r: zPos.r, c: zPos.c, hp: 9 });
      }

      const lvl = {
        id: deterministicSeed !== null ? `daily_tac_${deterministicSeed}` : `proc_tac_${seed}_${attempt}`,
        title: deterministicSeed !== null ? `Тактика Дня #${deterministicSeed}` : `Случайный Рейд #${seed}`,
        character: combo[0],
        concept: 'Детерминированный расчёт',
        brief: 'Нейтрализуй силы инквизиции за 2 хода, не потеряв бойцов подвала!',
        rows: 5, cols: 5, maxTurns: 2,
        walls, wheels: [], slippery, smoke: {},
        entities
      };

      const st = createInitialState(lvl);
      const sol = solveTactics(st, 2200);
      if (sol && sol.length >= 2) return lvl;
    }

    return {
      ...CAMPAIGN[Math.abs(baseSeed) % CAMPAIGN.length],
      id: deterministicSeed !== null ? `daily_tac_${deterministicSeed}` : `proc_tac_fb_${Date.now()}`
    };
  }

  const api = {
    DIRS,
    ALLY_INFO,
    CAMPAIGN,
    createInitialState,
    getMoveTargets,
    getActionTargets,
    applyMove,
    applyAction,
    endPlayerTurn,
    traceLaser,
    solveTactics,
    generateProceduralTactics
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.Tactics3115 = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
