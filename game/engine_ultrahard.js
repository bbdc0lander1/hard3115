// SEPARATE GAME: SINGULARITY 3115 — ULTRA-HARDCORE PROGRAMMABLE INTERCEPT ENGINE
(function (global) {
  'use strict';

  const DIRS = [
    { dr: -1, dc: 0, name: 'N', arrow: '↑' },
    { dr: 0, dc: 1, name: 'E', arrow: '→' },
    { dr: 1, dc: 0, name: 'S', arrow: '↓' },
    { dr: 0, dc: -1, name: 'W', arrow: '←' }
  ];

  const OPS = {
    U: { id: 'U', label: '↑', name: 'Шаг Вверх', desc: 'Шагнуть на 1 клетку вверх (поворот ↑)' },
    R: { id: 'R', label: '→', name: 'Шаг Вправо', desc: 'Шагнуть на 1 клетку вправо (поворот →)' },
    D: { id: 'D', label: '↓', name: 'Шаг Вниз', desc: 'Шагнуть на 1 клетку вниз (поворот ↓)' },
    L: { id: 'L', label: '←', name: 'Шаг Влево', desc: 'Шагнуть на 1 клетку влево (поворот ←)' },
    SMK: { id: 'SMK', label: '💨', name: 'Дым (+)', desc: 'Выпускает дым вокруг бота на 3 тика (ослепляет Завуч)' },
    HIT: { id: 'HIT', label: '⚡', name: 'Удар/Толчок', desc: 'Толкает Торч-патрон спереди или оглушает Рамм на 2 тика' },
    WAIT: { id: 'WAIT', label: '⏳', name: 'Пауза', desc: 'Ждать 1 тик (синхронизация с лазером)' },
    F1: { id: 'F1', label: 'F1', name: 'Вызов F1', desc: 'Выполнить подпрограмму F1' }
  };

  function k(r, c) { return `${r},${c}`; }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  function expandProgram(mainOps, f1Ops, repeatCount) {
    const seq = [];
    for (let rep = 0; rep < repeatCount; rep++) {
      for (const op of mainOps) {
        if (op === 'F1') {
          for (const sub of f1Ops) {
            if (sub !== 'F1') seq.push(sub);
          }
        } else {
          seq.push(op);
        }
      }
    }
    return seq.slice(0, 64);
  }

  function inBounds(s, r, c) {
    return r >= 0 && r < s.rows && c >= 0 && c < s.cols;
  }

  function isWall(s, r, c) {
    return s.walls.some(w => w.r === r && w.c === c);
  }

  function entityAt(s, r, c) {
    return s.entities.find(e => e.hp > 0 && e.r === r && e.c === c) || null;
  }

  function detonateTorch(s, r, c, events) {
    events.push(`💥 Детонация Торч-патрона (${r},${c})!`);
    const pts = [[r, c], [r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]];
    for (const [pr, pc] of pts) {
      if (!inBounds(s, pr, pc) || isWall(s, pr, pc)) continue;
      s.smoke[k(pr, pc)] = 3;
      const ent = entityAt(s, pr, pc);
      if (ent && ent.kind !== 'zavuch') {
        ent.hp = 0;
        events.push(`⚡ ${ent.kind} уничтожен взрывом!`);
      }
      if (s.bot.r === pr && s.bot.c === pc) {
        // Bot survives torch smoke blast!
      }
    }
  }

  function traceLaser(s, ramm) {
    const path = [];
    if (ramm.stun > 0) return { path, hitBot: false, hitTorch: null };
    const d = DIRS[ramm.aim];
    let cr = ramm.r, cc = ramm.c;
    for (let i = 0; i < 10; i++) {
      cr += d.dr;
      cc += d.dc;
      if (!inBounds(s, cr, cc) || isWall(s, cr, cc)) break;
      path.push({ r: cr, c: cc });
      if (s.bot.r === cr && s.bot.c === cc) return { path, hitBot: true, hitTorch: null };
      const ent = entityAt(s, cr, cc);
      if (ent) {
        if (ent.kind === 'torch') return { path, hitBot: false, hitTorch: ent };
        break;
      }
    }
    return { path, hitBot: false, hitTorch: null };
  }

  function zavuchNextStep(s, zavuch) {
    if ((s.smoke[k(zavuch.r, zavuch.c)] || 0) > 0) return null;
    const q = [{ r: zavuch.r, c: zavuch.c, first: null }];
    const seen = new Set([k(zavuch.r, zavuch.c)]);
    while (q.length > 0) {
      const cur = q.shift();
      if (cur.r === s.bot.r && cur.c === s.bot.c) return cur.first;
      for (const d of DIRS) {
        const nr = cur.r + d.dr, nc = cur.c + d.dc;
        const ks = k(nr, nc);
        if (!inBounds(s, nr, nc) || isWall(s, nr, nc) || seen.has(ks)) continue;
        const occ = entityAt(s, nr, nc);
        if (occ) continue;
        seen.add(ks);
        q.push({ r: nr, c: nc, first: cur.first || { r: nr, c: nc } });
      }
    }
    return null;
  }

  function checkVictory(level, s) {
    const onGoal = s.bot.r === level.goal.r && s.bot.c === level.goal.c;
    if (!onGoal) return false;
    if (level.requireKillAllRamm) {
      const aliveRamm = s.entities.some(e => e.hp > 0 && e.kind === 'ramm');
      if (aliveRamm) return false;
    }
    return true;
  }

  /**
   * Simulate entire program from tick 0 and return full timeline of states!
   */
  function runSimulation(level, mainOps, f1Ops, repeatCount) {
    const ops = expandProgram(mainOps, f1Ops, repeatCount);
    const state = {
      rows: level.rows,
      cols: level.cols,
      tick: 0,
      walls: clone(level.walls),
      goal: { ...level.goal },
      requireKillAllRamm: !!level.requireKillAllRamm,
      bot: { r: level.start.r, c: level.start.c, facing: 1 },
      smoke: { ...(level.smoke || {}) },
      entities: level.entities.map((e, i) => ({ id: `e${i}`, stun: 0, ...e })),
      won: false,
      lost: false,
      failReason: '',
      events: ['Готов к запуску.']
    };

    const timeline = [clone(state)];
    if (ops.length === 0) return { timeline, ops };

    for (let i = 0; i < ops.length; i++) {
      const op = ops[i];
      state.tick = i + 1;
      const events = [`Тик ${state.tick}: [${OPS[op] ? OPS[op].label : op}]`];

      // 1. Bot instruction
      const moveIdx = op === 'U' ? 0 : op === 'R' ? 1 : op === 'D' ? 2 : op === 'L' ? 3 : -1;
      if (moveIdx >= 0) {
        state.bot.facing = moveIdx;
        const nr = state.bot.r + DIRS[moveIdx].dr;
        const nc = state.bot.c + DIRS[moveIdx].dc;
        if (inBounds(state, nr, nc) && !isWall(state, nr, nc)) {
          const occ = entityAt(state, nr, nc);
          if (!occ) {
            state.bot.r = nr;
            state.bot.c = nc;
          } else if (occ.kind !== 'torch') {
            state.lost = true;
            state.failReason = `Столкновение с ${occ.kind}!`;
          }
        }
      } else if (op === 'SMK') {
        const pts = [[state.bot.r, state.bot.c], [state.bot.r - 1, state.bot.c], [state.bot.r + 1, state.bot.c], [state.bot.r, state.bot.c - 1], [state.bot.r, state.bot.c + 1]];
        for (const [pr, pc] of pts) {
          if (inBounds(state, pr, pc) && !isWall(state, pr, pc)) {
            state.smoke[k(pr, pc)] = 3;
          }
        }
        events.push('💨 Дымовая завеса (3 тика).');
      } else if (op === 'HIT') {
        const d = DIRS[state.bot.facing];
        const tr = state.bot.r + d.dr;
        const tc = state.bot.c + d.dc;
        const ent = entityAt(state, tr, tc);
        if (ent) {
          if (ent.kind === 'ramm') {
            ent.stun = 2;
            events.push('🥾 Рамм оглушена валенком на 2 тика!');
          } else if (ent.kind === 'torch') {
            const pr = tr + d.dr;
            const pc = tc + d.dc;
            if (!inBounds(state, pr, pc) || isWall(state, pr, pc) || entityAt(state, pr, pc)) {
              ent.hp = 0;
              detonateTorch(state, tr, tc, events);
            } else {
              ent.r = pr;
              ent.c = pc;
              events.push('🥾 Торч-патрон сдвинут вперёд!');
            }
          }
        }
      }

      if (state.lost) {
        state.events = events;
        timeline.push(clone(state));
        break;
      }

      // Check immediate win before enemy phase if bot reached goal!
      if (checkVictory(level, state)) {
        state.won = true;
        events.push('🌊 АТЛАНТИДА ДОСТИГНУТА!');
        state.events = events;
        timeline.push(clone(state));
        break;
      }

      // 2. Ramm lasers + rotation
      for (const e of state.entities) {
        if (e.hp <= 0 || e.kind !== 'ramm') continue;
        if (e.stun > 0) {
          e.stun--;
          continue;
        }
        const tr = traceLaser(state, e);
        if (tr.hitBot) {
          state.lost = true;
          state.failReason = `Сбит лазером Рамм на тике ${state.tick}!`;
        } else if (tr.hitTorch) {
          tr.hitTorch.hp = 0;
          detonateTorch(state, tr.hitTorch.r, tr.hitTorch.c, events);
        }
        if (e.rotDir) {
          e.aim = (e.aim + e.rotDir + 4) % 4;
        }
      }

      // 3. Kostyuk ultrasonic pulse on even ticks
      if (!state.lost && state.tick % 2 === 0) {
        for (const e of state.entities) {
          if (e.hp <= 0 || e.kind !== 'kostyuk') continue;
          for (const d of DIRS) {
            const nr = e.r + d.dr, nc = e.c + d.dc;
            delete state.smoke[k(nr, nc)];
            if (state.bot.r === nr && state.bot.c === nc) {
              state.lost = true;
              state.failReason = `Удар ультразвука Костюк на тике ${state.tick}!`;
            }
          }
        }
      }

      // 4. Zavuch patrol
      if (!state.lost) {
        for (const e of state.entities) {
          if (e.hp <= 0 || e.kind !== 'zavuch') continue;
          const nxt = zavuchNextStep(state, e);
          if (nxt) {
            e.r = nxt.r;
            e.c = nxt.c;
            if (e.r === state.bot.r && e.c === state.bot.c) {
              state.lost = true;
              state.failReason = `Пойман Завучем на тике ${state.tick}!`;
            }
          }
        }
      }

      // 5. Decay smoke
      for (const sk of Object.keys(state.smoke)) {
        state.smoke[sk]--;
        if (state.smoke[sk] <= 0) delete state.smoke[sk];
      }

      if (!state.lost && checkVictory(level, state)) {
        state.won = true;
        events.push('🌊 АТЛАНТИДА ДОСТИГНУТА!');
      }

      state.events = events;
      timeline.push(clone(state));
      if (state.won || state.lost) break;
    }

    return { timeline, ops };
  }

  // 8 VERIFIED ULTRA-HARDCORE CHAMBERS (NAIVE PATHS FAIL, COMPACT ALGORITHMS WIN)
  const CAMPAIGN = [
    {
      id: 'uh1',
      title: 'Камера 1: Фазовый Радар',
      character: 'ramm',
      concept: 'Периодический цикл (×4)',
      brief: 'Лимит: 3 слота памяти! Рамм вращает лазер по часовой стрелке на 90° каждый тик. Подбери 3-шаговый цикл с повтором ×4, чтобы проскочить под лучом к Атлантиде.',
      rows: 5, cols: 5,
      maxMain: 3, maxF1: 0, maxRepeat: 4,
      allowOps: ['U', 'R', 'D', 'L', 'WAIT'],
      start: { r: 4, c: 0 },
      goal: { r: 0, c: 4 },
      requireKillAllRamm: false,
      walls: [{ r: 2, c: 1 }, { r: 3, c: 3 }],
      entities: [{ kind: 'ramm', r: 0, c: 2, hp: 1, aim: 0, rotDir: 1 }]
    },
    {
      id: 'uh2',
      title: 'Камера 2: Слепой Патруль',
      character: 'zavuch',
      concept: 'Дымовой тайминг (×4)',
      brief: 'Завуч перехватывает центр, а Рамм вращает сканер! Вставь 💨 в 3-слотовый цикл так, чтобы ослепить Завуч на подходе и дойти до Атлантиды.',
      rows: 5, cols: 5,
      maxMain: 3, maxF1: 0, maxRepeat: 4,
      allowOps: ['U', 'R', 'D', 'L', 'SMK', 'WAIT'],
      start: { r: 4, c: 0 },
      goal: { r: 0, c: 4 },
      requireKillAllRamm: false,
      walls: [{ r: 4, c: 1 }, { r: 0, c: 1 }],
      entities: [
        { kind: 'zavuch', r: 0, c: 2, hp: 9 },
        { kind: 'ramm', r: 2, c: 4, hp: 1, aim: 1, rotDir: 1 }
      ]
    },
    {
      id: 'uh3',
      title: 'Камера 3: Подпрограмма Голубя',
      character: 'mark',
      concept: 'Абстракция F1 + Цикл',
      brief: 'Поле 6×6 под двойным перекрёстным сканированием! Собери зигзаг в F1 (3 слота) и комбинируй его с паузой ⏳ и сдвигом в MAIN.',
      rows: 6, cols: 6,
      maxMain: 4, maxF1: 3, maxRepeat: 4,
      allowOps: ['U', 'R', 'D', 'L', 'WAIT', 'SMK', 'F1'],
      start: { r: 5, c: 0 },
      goal: { r: 0, c: 5 },
      requireKillAllRamm: false,
      walls: [{ r: 3, c: 0 }, { r: 1, c: 2 }],
      entities: [
        { kind: 'ramm', r: 2, c: 1, hp: 1, aim: 2, rotDir: 1 },
        { kind: 'ramm', r: 4, c: 3, hp: 1, aim: 1, rotDir: -1 }
      ]
    },
    {
      id: 'uh4',
      title: 'Камера 4: Подрыв Торч-патрона',
      character: 'gurych',
      concept: 'Активный саботаж (⚡)',
      brief: 'Обязательно уничтожь Рамм! Толкни Торч-патрон (⚡) под её вращающийся лазер и выйди к Атлантиде. Без подсказок.',
      rows: 5, cols: 5,
      maxMain: 5, maxF1: 3, maxRepeat: 4,
      allowOps: ['U', 'R', 'D', 'L', 'HIT', 'WAIT', 'F1'],
      start: { r: 4, c: 0 },
      goal: { r: 0, c: 4 },
      requireKillAllRamm: true,
      walls: [{ r: 1, c: 1 }, { r: 4, c: 3 }],
      entities: [
        { kind: 'ramm', r: 3, c: 3, hp: 1, aim: 1, rotDir: 1 },
        { kind: 'torch', r: 3, c: 1, hp: 1 }
      ]
    },
    {
      id: 'uh5',
      title: 'Камера 5: Диссонанс Костюк',
      character: 'kostyuk',
      concept: 'Чётные тики ультразвука',
      brief: 'На каждом чётном тике Костюк бьёт крестом (+) и сносит дым! Рассчитай маршрут в F1 и тайминг дыма против Завуч и Рамм.',
      rows: 6, cols: 6,
      maxMain: 5, maxF1: 3, maxRepeat: 4,
      allowOps: ['U', 'R', 'D', 'L', 'SMK', 'WAIT', 'F1'],
      start: { r: 5, c: 0 },
      goal: { r: 0, c: 5 },
      requireKillAllRamm: false,
      walls: [{ r: 3, c: 0 }, { r: 2, c: 2 }],
      entities: [
        { kind: 'kostyuk', r: 4, c: 4, hp: 1 },
        { kind: 'zavuch', r: 0, c: 0, hp: 9 },
        { kind: 'ramm', r: 5, c: 3, hp: 1, aim: 0, rotDir: 1 }
      ]
    },
    {
      id: 'uh6',
      title: 'Камера 6: Перекрёстный Скан',
      character: 'ramm2',
      concept: 'Анти-фазное вращение (+1 и −1)',
      brief: 'Две Рамм вращаются в противоположные стороны! Одно лишнее движение — срез лазером. Спроектируй F1-рывок с точной паузой ⏳.',
      rows: 6, cols: 6,
      maxMain: 5, maxF1: 3, maxRepeat: 4,
      allowOps: ['U', 'R', 'D', 'L', 'WAIT', 'F1'],
      start: { r: 5, c: 2 },
      goal: { r: 0, c: 2 },
      requireKillAllRamm: false,
      walls: [{ r: 3, c: 1 }, { r: 3, c: 3 }, { r: 1, c: 1 }, { r: 1, c: 3 }],
      entities: [
        { kind: 'ramm', r: 2, c: 0, hp: 1, aim: 3, rotDir: 1 },
        { kind: 'ramm', r: 2, c: 5, hp: 1, aim: 1, rotDir: -1 }
      ]
    },
    {
      id: 'uh7',
      title: 'Камера 7: Подрыв Реактора',
      character: 'dj_gurych',
      concept: 'Двойная детонация + Побег',
      brief: 'Уничтожь ОБА калькулятора Рамм одним залпом Торч-патрона и доберись до выхода, пока Завуч не перехватила коридор.',
      rows: 6, cols: 6,
      maxMain: 6, maxF1: 4, maxRepeat: 4,
      allowOps: ['U', 'R', 'D', 'L', 'HIT', 'SMK', 'WAIT', 'F1'],
      start: { r: 5, c: 0 },
      goal: { r: 0, c: 5 },
      requireKillAllRamm: true,
      walls: [{ r: 1, c: 1 }, { r: 3, c: 4 }],
      entities: [
        { kind: 'ramm', r: 4, c: 3, hp: 1, aim: 1, rotDir: 1 },
        { kind: 'ramm', r: 3, c: 2, hp: 1, aim: 0, rotDir: 1 },
        { kind: 'torch', r: 4, c: 1, hp: 1 },
        { kind: 'zavuch', r: 2, c: 2, hp: 9 }
      ]
    },
    {
      id: 'uh8',
      title: 'Камера 8: СИНГУЛЯРНОСТЬ БИГМУКА',
      character: 'bigmuk',
      concept: 'Абсолютный предел интеллекта',
      brief: 'Финал Ультрахардкора 7×7: Завуч, Костюк, 2 Рамм и обязательная ликвидация обоих калькуляторов с помощью F1 и дымового тайминга!',
      rows: 7, cols: 7,
      maxMain: 7, maxF1: 4, maxRepeat: 4,
      allowOps: ['U', 'R', 'D', 'L', 'HIT', 'SMK', 'WAIT', 'F1'],
      start: { r: 6, c: 0 },
      goal: { r: 0, c: 6 },
      requireKillAllRamm: true,
      walls: [{ r: 2, c: 0 }, { r: 4, c: 4 }],
      entities: [
        { kind: 'ramm', r: 5, c: 3, hp: 1, aim: 1, rotDir: 1 },
        { kind: 'ramm', r: 4, c: 2, hp: 1, aim: 0, rotDir: 1 },
        { kind: 'torch', r: 5, c: 1, hp: 1 },
        { kind: 'kostyuk', r: 3, c: 4, hp: 1 },
        { kind: 'zavuch', r: 2, c: 1, hp: 9 }
      ]
    }
  ];

  const api = {
    DIRS,
    OPS,
    CAMPAIGN,
    expandProgram,
    traceLaser,
    runSimulation
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.UltraHard3115 = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
