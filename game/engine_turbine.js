// PILLAR 1: RAVE-TURBINE 3115 — WAVE INTERFERENCE & SIGNAL CIRCUITRY ENGINE (EXPANDED EDITION)
(function (global) {
  'use strict';

  const DIRS = [
    { dr: -1, dc: 0, name: 'N', arrow: '↑' },
    { dr: 0, dc: 1, name: 'E', arrow: '→' },
    { dr: 1, dc: 0, name: 'S', arrow: '↓' },
    { dr: 0, dc: -1, name: 'W', arrow: '←' }
  ];

  const MODULES = {
    MIRROR: {
      id: 'MIRROR',
      name: 'Валенок-Зеркало',
      short: 'Зеркало',
      rotatable: true,
      rots: 2,
      desc: 'Отражает луч на 90° (/ или \\). Тап по модулю меняет наклон.'
    },
    SPLITTER: {
      id: 'SPLITTER',
      name: 'Сникерс-Сплиттер',
      short: 'Сплиттер',
      rotatable: false,
      rots: 1,
      desc: 'Делит луч |силой ≥ 2| на два перпендикулярных пополам. Луч ±1 проходит прямо.'
    },
    INVERTER: {
      id: 'INVERTER',
      name: 'Фазоинвертор Марка',
      short: 'Инвертор',
      rotatable: false,
      rots: 1,
      desc: 'Меняет полярность волны (+ ↔ −). Превращает ультразвук Костюк в дым!'
    },
    BOOSTER: {
      id: 'BOOSTER',
      name: 'Сникерс-Усилитель',
      short: 'Усилитель',
      rotatable: false,
      rots: 1,
      desc: 'Усиливает проходящую волну на ±1 по модулю (+1 → +2, −1 → −2).'
    },
    VALVE: {
      id: 'VALVE',
      name: 'Клапан Пыхтыча',
      short: 'Клапан ▷',
      rotatable: true,
      rots: 4,
      desc: 'Пропускает волну ТОЛЬКО в направлении стрелки, гася встречные и боковые лучи.'
    },
    MERGER: {
      id: 'MERGER',
      name: 'Сникерс-Сумматор',
      short: 'Сумматор',
      rotatable: true,
      rots: 4,
      desc: 'Складывает все входящие волны (включая + и −) и выпускает сумму по стрелке.'
    },
    WHEEL: {
      id: 'WHEEL',
      name: 'Колесо Епыпа (0/0)',
      short: 'Колесо □',
      rotatable: false,
      rots: 1,
      desc: 'Один знак — поворачивает на 90° по часовой. Столкновение + и − вызывает ПАРАДОКС 0/0 во все 4 стороны!'
    }
  };

  function key(r, c) {
    return `${r},${c}`;
  }

  function reflectMirror(dir, rot) {
    if (rot === 0) return [1, 0, 3, 2][dir];
    return [3, 2, 1, 0][dir];
  }

  function serializeOutputs(map) {
    const parts = [];
    const keys = Array.from(map.keys()).sort();
    for (const k of keys) {
      const arr = map.get(k).map(o => `${o.dir}:${o.val}:${o.paradox ? 1 : 0}`).join(',');
      parts.push(`${k}=[${arr}]`);
    }
    return parts.join(';');
  }

  function simulate(level, placed) {
    const rows = level.rows;
    const cols = level.cols;
    const fixedMap = new Map();
    const portalsByPair = new Map();

    for (const item of level.fixed) {
      fixedMap.set(key(item.r, item.c), item);
      if (item.type === 'PORTAL') {
        const pid = item.pair || 'A';
        if (!portalsByPair.has(pid)) portalsByPair.set(pid, []);
        portalsByPair.get(pid).push(item);
      }
    }

    let nodeOutputs = new Map();
    let finalState = null;

    for (let iter = 0; iter < 14; iter++) {
      const cells = Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (_, c) => ({
          r, c,
          netSum: 0,
          hasPos: false,
          hasNeg: false,
          paradox: false,
          beams: []
        }))
      );

      const nodeInputs = new Map();
      const queue = [];
      const visited = new Set();

      for (const item of level.fixed) {
        if (item.type === 'SOURCE') {
          queue.push({ r: item.r, c: item.c, dir: item.dir, val: item.val, paradox: false, isOrigin: true });
        }
      }

      for (const [k, outs] of nodeOutputs.entries()) {
        const [nr, nc] = k.split(',').map(Number);
        for (const o of outs) {
          queue.push({ r: nr, c: nc, dir: o.dir, val: o.val, paradox: o.paradox, isOrigin: true });
        }
      }

      while (queue.length > 0) {
        const b = queue.shift();
        const nr = b.isOrigin ? b.r + DIRS[b.dir].dr : b.r;
        const nc = b.isOrigin ? b.c + DIRS[b.dir].dc : b.c;

        if (b.isOrigin) {
          const originCell = cells[b.r][b.c];
          originCell.beams.push({ fromDir: null, toDir: b.dir, val: b.val, paradox: b.paradox });
          if (b.paradox) originCell.paradox = true;
        }

        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;

        const k = key(nr, nc);
        const fix = fixedMap.get(k);
        if (fix && fix.type === 'WALL') continue;

        const stateSig = `${nr},${nc},${b.dir},${b.val},${b.paradox ? 1 : 0},${b.justTeleported ? 1 : 0}`;
        if (visited.has(stateSig)) continue;
        visited.add(stateSig);

        const cell = cells[nr][nc];
        const mod = placed[k];

        if (!b.paradox) {
          cell.netSum += b.val;
          if (b.val > 0) cell.hasPos = true;
          if (b.val < 0) cell.hasNeg = true;
        } else {
          cell.paradox = true;
        }

        // Fixed Gurin-Golub Portal
        if (fix && fix.type === 'PORTAL' && !b.justTeleported) {
          const pair = portalsByPair.get(fix.pair || 'A') || [];
          const exit = pair.find(p => p.r !== nr || p.c !== nc);
          cell.beams.push({ fromDir: b.dir, toDir: null, val: b.val, paradox: b.paradox });
          if (exit) {
            const exitCell = cells[exit.r][exit.c];
            exitCell.beams.push({ fromDir: null, toDir: b.dir, val: b.val, paradox: b.paradox });
            if (b.paradox) exitCell.paradox = true;
            queue.push({
              r: exit.r + DIRS[b.dir].dr,
              c: exit.c + DIRS[b.dir].dc,
              dir: b.dir,
              val: b.val,
              paradox: b.paradox,
              isOrigin: false,
              justTeleported: true
            });
          }
          continue;
        }

        // Active combinator nodes
        if (mod && (mod.type === 'MERGER' || mod.type === 'WHEEL')) {
          cell.beams.push({ fromDir: b.dir, toDir: null, val: b.val, paradox: b.paradox });
          if (!nodeInputs.has(k)) nodeInputs.set(k, []);
          nodeInputs.get(k).push({ dir: b.dir, val: b.val, paradox: b.paradox });
          continue;
        }

        if (mod && mod.type === 'VALVE') {
          if (b.dir !== (mod.rot || 0)) {
            cell.beams.push({ fromDir: b.dir, toDir: null, val: b.val, paradox: b.paradox });
            continue;
          }
          cell.beams.push({ fromDir: b.dir, toDir: b.dir, val: b.val, paradox: b.paradox });
          queue.push({ r: nr + DIRS[b.dir].dr, c: nc + DIRS[b.dir].dc, dir: b.dir, val: b.val, paradox: b.paradox, isOrigin: false });
          continue;
        }

        if (mod && mod.type === 'MIRROR') {
          const ndir = reflectMirror(b.dir, mod.rot || 0);
          cell.beams.push({ fromDir: b.dir, toDir: ndir, val: b.val, paradox: b.paradox });
          queue.push({ r: nr + DIRS[ndir].dr, c: nc + DIRS[ndir].dc, dir: ndir, val: b.val, paradox: b.paradox, isOrigin: false });
          continue;
        }

        if (mod && mod.type === 'INVERTER') {
          const nval = b.paradox ? b.val : -b.val;
          cell.beams.push({ fromDir: b.dir, toDir: b.dir, val: nval, paradox: b.paradox });
          queue.push({ r: nr + DIRS[b.dir].dr, c: nc + DIRS[b.dir].dc, dir: b.dir, val: nval, paradox: b.paradox, isOrigin: false });
          continue;
        }

        if (mod && mod.type === 'BOOSTER') {
          const nval = b.paradox ? b.val : (b.val > 0 ? Math.min(6, b.val + 1) : Math.max(-6, b.val - 1));
          cell.beams.push({ fromDir: b.dir, toDir: b.dir, val: nval, paradox: b.paradox });
          queue.push({ r: nr + DIRS[b.dir].dr, c: nc + DIRS[b.dir].dc, dir: b.dir, val: nval, paradox: b.paradox, isOrigin: false });
          continue;
        }

        if (mod && mod.type === 'SPLITTER') {
          if (!b.paradox && Math.abs(b.val) >= 2) {
            const half = Math.sign(b.val) * Math.floor(Math.abs(b.val) / 2);
            const d1 = (b.dir + 1) % 4;
            const d2 = (b.dir + 3) % 4;
            cell.beams.push({ fromDir: b.dir, toDir: d1, val: half, paradox: false });
            cell.beams.push({ fromDir: b.dir, toDir: d2, val: half, paradox: false });
            queue.push({ r: nr + DIRS[d1].dr, c: nc + DIRS[d1].dc, dir: d1, val: half, paradox: false, isOrigin: false });
            queue.push({ r: nr + DIRS[d2].dr, c: nc + DIRS[d2].dc, dir: d2, val: half, paradox: false, isOrigin: false });
          } else {
            cell.beams.push({ fromDir: b.dir, toDir: b.dir, val: b.val, paradox: b.paradox });
            queue.push({ r: nr + DIRS[b.dir].dr, c: nc + DIRS[b.dir].dc, dir: b.dir, val: b.val, paradox: b.paradox, isOrigin: false });
          }
          continue;
        }

        cell.beams.push({ fromDir: b.dir, toDir: b.dir, val: b.val, paradox: b.paradox });
        queue.push({ r: nr + DIRS[b.dir].dr, c: nc + DIRS[b.dir].dc, dir: b.dir, val: b.val, paradox: b.paradox, isOrigin: false });
      }

      const nextOutputs = new Map();
      for (const [k, mod] of Object.entries(placed)) {
        if (mod.type !== 'MERGER' && mod.type !== 'WHEEL') continue;
        const ins = nodeInputs.get(k) || [];
        if (ins.length === 0) continue;

        if (mod.type === 'MERGER') {
          const hasPdx = ins.some(x => x.paradox);
          if (hasPdx) {
            nextOutputs.set(k, [{ dir: mod.rot || 0, val: 0, paradox: true }]);
          } else {
            const sum = ins.reduce((acc, x) => acc + x.val, 0);
            if (sum !== 0) {
              nextOutputs.set(k, [{ dir: mod.rot || 0, val: sum, paradox: false }]);
            }
          }
        } else if (mod.type === 'WHEEL') {
          const hasPos = ins.some(x => !x.paradox && x.val > 0);
          const hasNeg = ins.some(x => !x.paradox && x.val < 0);
          const hasPdx = ins.some(x => x.paradox);
          if (hasPdx || (hasPos && hasNeg)) {
            nextOutputs.set(k, [0, 1, 2, 3].map(d => ({ dir: d, val: 0, paradox: true })));
          } else {
            nextOutputs.set(k, ins.map(x => ({ dir: (x.dir + 1) % 4, val: x.val, paradox: false })));
          }
        }
      }

      finalState = { cells, nodeInputs, nodeOutputs: nextOutputs };
      if (serializeOutputs(nextOutputs) === serializeOutputs(nodeOutputs)) break;
      nodeOutputs = nextOutputs;
    }

    const targetResults = [];
    let allSatisfied = true;
    for (const item of level.fixed) {
      if (item.type === 'ZAVUCH' || item.type === 'RAMM' || item.type === 'SENSOR') {
        const cell = finalState.cells[item.r][item.c];
        let ok = false;
        if (item.type === 'ZAVUCH') ok = cell.netSum >= 1 || cell.paradox;
        else if (item.type === 'RAMM') {
          ok = item.req === 'PARADOX' ? (cell.paradox || (cell.hasPos && cell.hasNeg)) : cell.netSum >= item.req;
        } else if (item.type === 'SENSOR') {
          ok = cell.netSum === 0 && !cell.paradox;
        }
        if (!ok) allSatisfied = false;
        targetResults.push({ item, cell, ok });
      }
    }

    return {
      cells: finalState.cells,
      targetResults,
      solved: allSatisfied,
      usedCount: Object.keys(placed).length,
      par: level.par
    };
  }

  // 18 HANDCRAFTED LEVELS ACROSS 3 ACTS
  const CAMPAIGN = [
    // --- ACT I: ПОДВАЛ ШКОЛЫ №59 ---
    {
      id: 't1', act: 1, title: '1: Слепая Зона', character: 'gurych', concept: 'Отражение и маршрут',
      brief: 'Гурыч запускает Торч-патрон (+1 дым) вверх. Обойди стену двумя зеркалами и скрой Завуча в дыму.',
      rows: 5, cols: 5, par: 2, inventory: { MIRROR: 2 },
      fixed: [
        { type: 'SOURCE', r: 4, c: 1, dir: 0, val: 1 },
        { type: 'WALL', r: 1, c: 2 }, { type: 'WALL', r: 2, c: 2 }, { type: 'WALL', r: 3, c: 2 },
        { type: 'ZAVUCH', r: 3, c: 4 }
      ]
    },
    {
      id: 't2', act: 1, title: '2: Разделение Потока', character: 'dj_gurych', concept: 'Декомпозиция (+2 → +1/+1)',
      brief: 'DJ Гурыч даёт бас +2. Раздели его Сплиттером пополам (+1 и +1), чтобы накрыть обе позиции Завуча.',
      rows: 5, cols: 5, par: 2, inventory: { SPLITTER: 1, MIRROR: 2 },
      fixed: [
        { type: 'SOURCE', r: 2, c: 0, dir: 1, val: 2 },
        { type: 'WALL', r: 2, c: 3 },
        { type: 'ZAVUCH', r: 0, c: 2 }, { type: 'ZAVUCH', r: 4, c: 4 }
      ]
    },
    {
      id: 't3', act: 1, title: '3: Диверсия Костюк', character: 'mark', concept: 'Инверсия вражеской волны',
      brief: 'Костюк бьёт ультразвуком (−2). Поставь Фазоинвертор Марка (−2 → +2), ослепи Завуча и перегрузи Рамм!',
      rows: 5, cols: 5, par: 2, inventory: { INVERTER: 1, MIRROR: 2 },
      fixed: [
        { type: 'SOURCE', r: 0, c: 1, dir: 2, val: -2, enemy: 'kostyuk' },
        { type: 'ZAVUCH', r: 2, c: 1 }, { type: 'WALL', r: 4, c: 1 },
        { type: 'RAMM', r: 3, c: 4, req: 2 }
      ]
    },
    {
      id: 't4', act: 1, title: '4: Тишина и Сверхдавление', character: 'kostyuk', concept: 'Суперпозиция в Сумматоре',
      brief: 'Обнули Датчик Системы (0) и сложи два луча в Сумматоре, чтобы ударить по Рамм силой +2.',
      rows: 5, cols: 5, par: 3, inventory: { MERGER: 1, INVERTER: 1, MIRROR: 2 },
      fixed: [
        { type: 'SOURCE', r: 2, c: 0, dir: 1, val: 1 },
        { type: 'SOURCE', r: 0, c: 2, dir: 2, val: -1, enemy: 'kostyuk' },
        { type: 'SENSOR', r: 2, c: 3, req: 'ZERO' },
        { type: 'RAMM', r: 4, c: 2, req: 2 },
        { type: 'WALL', r: 1, c: 3 }
      ]
    },
    {
      id: 't5', act: 1, title: '5: Неевклидов Слом', character: 'yepyp', concept: 'Синтез парадокса 0/0',
      brief: 'Сведи +1 и −1 на Квадратном колесе Епыпа, чтобы взрывной волной 0/0 накрыть оба калькулятора Рамм.',
      rows: 5, cols: 5, par: 3, inventory: { WHEEL: 1, MIRROR: 3 },
      fixed: [
        { type: 'SOURCE', r: 0, c: 2, dir: 2, val: 1 },
        { type: 'SOURCE', r: 4, c: 0, dir: 1, val: -1, enemy: 'kostyuk' },
        { type: 'RAMM', r: 2, c: 4, req: 'PARADOX' }, { type: 'RAMM', r: 4, c: 2, req: 'PARADOX' },
        { type: 'WALL', r: 1, c: 3 }, { type: 'WALL', r: 3, c: 3 }
      ]
    },
    {
      id: 't6', act: 1, title: '6: Великая Турбина', character: 'ramm2', concept: 'Синтез Акта I',
      brief: 'Спаси Датчик тишины, укрой Завуч и запусти Парадокс 0/0 одновременно.',
      rows: 6, cols: 6, par: 4, inventory: { SPLITTER: 3, WHEEL: 1, MIRROR: 1, INVERTER: 1 },
      fixed: [
        { type: 'SOURCE', r: 0, c: 3, dir: 2, val: 4 },
        { type: 'SOURCE', r: 5, c: 3, dir: 0, val: -2, enemy: 'kostyuk' },
        { type: 'SENSOR', r: 3, c: 3, req: 'ZERO' },
        { type: 'ZAVUCH', r: 3, c: 4 },
        { type: 'RAMM', r: 4, c: 5, req: 'PARADOX' },
        { type: 'RAMM', r: 0, c: 4, req: 1 },
        { type: 'WALL', r: 1, c: 1 }, { type: 'WALL', r: 1, c: 5 }
      ]
    },

    // --- ACT II: ВЕНТИЛЯЦИЯ И ГУРИНГОЛУБЬ ---
    {
      id: 't7', act: 2, title: '7: Крыло Голубя', character: 'mark', concept: 'Телепортация волн (🕊️)',
      brief: 'Порталы Гуринголубя переносят волну сквозь глухую стену! Направь дым в приёмник 🕊️А, чтобы он вышел в отсеке Завуча и Рамм.',
      rows: 5, cols: 5, par: 2, inventory: { MIRROR: 2, BOOSTER: 1 },
      fixed: [
        { type: 'SOURCE', r: 4, c: 0, dir: 0, val: 1 },
        { type: 'PORTAL', r: 1, c: 1, pair: 'A' },
        { type: 'PORTAL', r: 1, c: 3, pair: 'A' },
        { type: 'WALL', r: 0, c: 2 }, { type: 'WALL', r: 1, c: 2 }, { type: 'WALL', r: 2, c: 2 }, { type: 'WALL', r: 3, c: 2 }, { type: 'WALL', r: 4, c: 2 },
        { type: 'ZAVUCH', r: 2, c: 4 },
        { type: 'RAMM', r: 4, c: 4, req: 2 }
      ]
    },
    {
      id: 't8', act: 2, title: '8: Форсаж Сникерсом', character: 'egor', concept: 'Усиление и сплит',
      brief: 'У тебя только слабый импульс +1, но две цели. Усиль его Сникерсом (+1 → +2), затем раздели Сплиттером на два луча!',
      rows: 5, cols: 5, par: 2, inventory: { BOOSTER: 1, SPLITTER: 1, MIRROR: 2 },
      fixed: [
        { type: 'SOURCE', r: 2, c: 0, dir: 1, val: 1 },
        { type: 'WALL', r: 2, c: 4 },
        { type: 'ZAVUCH', r: 0, c: 3 },
        { type: 'ZAVUCH', r: 4, c: 3 }
      ]
    },
    {
      id: 't9', act: 2, title: '9: Обратная Тяга Пыхтыча', character: 'pykhtych', concept: 'Односторонний клапан (▷)',
      brief: 'Два встречных луча: +2 слева и −2 справа бьют по Датчикам! Поставь Клапан Пыхтыча и Инвертор так, чтобы погасить ультразвук.',
      rows: 5, cols: 5, par: 2, inventory: { VALVE: 1, INVERTER: 1, MIRROR: 2 },
      fixed: [
        { type: 'SOURCE', r: 2, c: 0, dir: 1, val: 2 },
        { type: 'SOURCE', r: 2, c: 4, dir: 3, val: -2, enemy: 'kostyuk' },
        { type: 'SENSOR', r: 2, c: 2, req: 'ZERO' },
        { type: 'RAMM', r: 0, c: 1, req: 2 }
      ]
    },
    {
      id: 't10', act: 2, title: '10: Аннигиляция на Датчике', character: 'zhizh', concept: 'Точное гашение (+2 и −2)',
      brief: 'Костюк бьёт −2 через центр! Усиль свой луч +1 до +2 и сведи оба потока в Сумматоре, чтобы погасить ультразвук на Датчике Системы до нуля (0).',
      rows: 5, cols: 5, par: 3, inventory: { BOOSTER: 1, MERGER: 1, MIRROR: 2 },
      fixed: [
        { type: 'SOURCE', r: 0, c: 2, dir: 2, val: -2, enemy: 'kostyuk' },
        { type: 'SOURCE', r: 4, c: 0, dir: 1, val: 1 },
        { type: 'SENSOR', r: 2, c: 4, req: 'ZERO' },
        { type: 'ZAVUCH', r: 3, c: 2 }
      ]
    },
    {
      id: 't11', act: 2, title: '11: Двойной Голубь', character: 'mark', concept: 'Сквозная маршрутизация',
      brief: 'Усилитель разгоняет импульс перед прыжком сквозь стену, а Сплиттер за стеной распределяет бас.',
      rows: 6, cols: 6, par: 3, inventory: { BOOSTER: 1, SPLITTER: 1, MIRROR: 3 },
      fixed: [
        { type: 'SOURCE', r: 5, c: 1, dir: 0, val: 1 },
        { type: 'PORTAL', r: 2, c: 1, pair: 'A' },
        { type: 'PORTAL', r: 2, c: 4, pair: 'A' },
        { type: 'WALL', r: 0, c: 2 }, { type: 'WALL', r: 1, c: 2 }, { type: 'WALL', r: 2, c: 2 }, { type: 'WALL', r: 3, c: 2 }, { type: 'WALL', r: 4, c: 2 }, { type: 'WALL', r: 5, c: 2 },
        { type: 'ZAVUCH', r: 1, c: 3 },
        { type: 'ZAVUCH', r: 1, c: 5 }
      ]
    },
    {
      id: 't12', act: 2, title: '12: Сейсмоудар Бигмука', character: 'bigmuk', concept: 'Резонанс +3 (Акт II Финал)',
      brief: 'Калькулятору Бигмука требуется мощь ≥ +3! Соедини два потока в Сумматоре и добавь Сникерс-Усилитель.',
      rows: 6, cols: 6, par: 4, inventory: { MERGER: 1, BOOSTER: 1, INVERTER: 1, MIRROR: 3 },
      fixed: [
        { type: 'SOURCE', r: 3, c: 0, dir: 1, val: 1 },
        { type: 'SOURCE', r: 0, c: 3, dir: 2, val: -1, enemy: 'kostyuk' },
        { type: 'RAMM', r: 5, c: 3, req: 3 },
        { type: 'ZAVUCH', r: 4, c: 3 },
        { type: 'WALL', r: 1, c: 1 }, { type: 'WALL', r: 2, c: 4 }
      ]
    },

    // --- ACT III: ЗАБЫТЫЙ ПОДВАЛ И АТЛАНТИДА ---
    {
      id: 't13', act: 3, title: '13: Перекрёсток Парадоксов', character: 'yepyp', concept: 'Разделённый Парадокс',
      brief: 'Раздели +2 и −2 так, чтобы в Колесе Епыпа сошлись +1 и −1, а второй луч скрыл Завуч!',
      rows: 6, cols: 6, par: 5, inventory: { SPLITTER: 2, WHEEL: 1, MIRROR: 2 },
      fixed: [
        { type: 'SOURCE', r: 0, c: 2, dir: 2, val: 2 },
        { type: 'SOURCE', r: 2, c: 0, dir: 1, val: -2, enemy: 'kostyuk' },
        { type: 'ZAVUCH', r: 2, c: 4 },
        { type: 'RAMM', r: 4, c: 2, req: 'PARADOX' },
        { type: 'RAMM', r: 5, c: 4, req: 'PARADOX' }
      ]
    },
    {
      id: 't14', act: 3, title: '14: Невозможная Изоляция', character: 'khmurych', concept: 'Клапан + Парадокс',
      brief: 'На входе в Колесо встречные лучи мешают Датчику. Отсеки лишний хвост Клапаном Пыхтыча!',
      rows: 6, cols: 6, par: 4, inventory: { VALVE: 1, WHEEL: 1, MIRROR: 3, INVERTER: 1 },
      fixed: [
        { type: 'SOURCE', r: 1, c: 0, dir: 1, val: 1 },
        { type: 'SOURCE', r: 5, c: 3, dir: 0, val: -1, enemy: 'kostyuk' },
        { type: 'SENSOR', r: 1, c: 5, req: 'ZERO' },
        { type: 'RAMM', r: 4, c: 3, req: 'PARADOX' },
        { type: 'WALL', r: 2, c: 2 }
      ]
    },
    {
      id: 't15', act: 3, title: '15: Портальный Парадокс', character: 'dj_gurych', concept: 'Телепорт + Фаза + Колесо',
      brief: 'Перебрось луч через бетонный щит голубем, инвертируй и столкни с ультразвуком на Колесе!',
      rows: 6, cols: 6, par: 4, inventory: { INVERTER: 1, WHEEL: 1, MIRROR: 3 },
      fixed: [
        { type: 'SOURCE', r: 4, c: 0, dir: 1, val: 1 },
        { type: 'SOURCE', r: 0, c: 4, dir: 2, val: 1 },
        { type: 'PORTAL', r: 4, c: 2, pair: 'A' },
        { type: 'PORTAL', r: 2, c: 2, pair: 'A' },
        { type: 'WALL', r: 3, c: 0 }, { type: 'WALL', r: 3, c: 1 }, { type: 'WALL', r: 3, c: 2 }, { type: 'WALL', r: 3, c: 3 }, { type: 'WALL', r: 3, c: 4 }, { type: 'WALL', r: 3, c: 5 },
        { type: 'RAMM', r: 2, c: 5, req: 'PARADOX' },
        { type: 'RAMM', r: 0, c: 4, req: 1 } // wait: source is at 0,4, let's place RAMM at 1,4!
      ]
    },
    {
      id: 't16', act: 3, title: '16: Ядро Суб-Баса (+4)', character: 'bigmuk', concept: 'Сверхмощный синтез +4',
      brief: 'Собери волну силой ≥ +4 из трёх слабых потоков при помощи Сумматора и Усилителя!',
      rows: 6, cols: 6, par: 4, inventory: { MERGER: 1, BOOSTER: 1, INVERTER: 1, MIRROR: 3 },
      fixed: [
        { type: 'SOURCE', r: 2, c: 0, dir: 1, val: 1 },
        { type: 'SOURCE', r: 0, c: 3, dir: 2, val: -2, enemy: 'kostyuk' },
        { type: 'RAMM', r: 5, c: 3, req: 4 },
        { type: 'ZAVUCH', r: 4, c: 3 }
      ]
    },
    {
      id: 't17', act: 3, title: '17: Два Голубя Атлантиды', character: 'mark', concept: 'Двойная телепортация',
      brief: 'Портал А и Портал Б связывают изолированные отсеки. Усиль импульс и протяни бас к Завучу и Рамм!',
      rows: 6, cols: 6, par: 4, inventory: { BOOSTER: 1, MIRROR: 3 },
      fixed: [
        { type: 'SOURCE', r: 5, c: 0, dir: 0, val: 1 },
        { type: 'PORTAL', r: 2, c: 0, pair: 'A' },
        { type: 'PORTAL', r: 2, c: 2, pair: 'A' },
        { type: 'PORTAL', r: 2, c: 4, pair: 'B' },
        { type: 'PORTAL', r: 4, c: 4, pair: 'B' },
        { type: 'WALL', r: 0, c: 1 }, { type: 'WALL', r: 1, c: 1 }, { type: 'WALL', r: 2, c: 1 }, { type: 'WALL', r: 3, c: 1 }, { type: 'WALL', r: 4, c: 1 }, { type: 'WALL', r: 5, c: 1 },
        { type: 'WALL', r: 3, c: 2 }, { type: 'WALL', r: 3, c: 3 }, { type: 'WALL', r: 3, c: 4 }, { type: 'WALL', r: 3, c: 5 },
        { type: 'ZAVUCH', r: 1, c: 3 },
        { type: 'RAMM', r: 5, c: 5, req: 2 }
      ]
    },
    {
      id: 't18', act: 3, title: '18: РЕАКТОР АТЛАНТИДЫ', character: 'dj_gurych', concept: 'Финал Архитектора 3115',
      brief: '7×7! Максимальный синтез: два источника, Сплиттеры, Усилитель, Портал и Колесо 0/0. Запусти Атлантиду!',
      rows: 7, cols: 7, par: 6, inventory: { SPLITTER: 2, INVERTER: 1, BOOSTER: 1, WHEEL: 1, MIRROR: 3 },
      fixed: [
        { type: 'SOURCE', r: 0, c: 2, dir: 2, val: 2 },
        { type: 'SOURCE', r: 6, c: 4, dir: 0, val: -2, enemy: 'kostyuk' },
        { type: 'PORTAL', r: 2, c: 5, pair: 'A' },
        { type: 'PORTAL', r: 4, c: 5, pair: 'A' },
        { type: 'SENSOR', r: 2, c: 4, req: 'ZERO' },
        { type: 'ZAVUCH', r: 1, c: 4 },
        { type: 'RAMM', r: 5, c: 3, req: 'PARADOX' },
        { type: 'RAMM', r: 1, c: 0, req: 1 },
        { type: 'WALL', r: 3, c: 0 }, { type: 'WALL', r: 3, c: 1 }, { type: 'WALL', r: 3, c: 2 }, { type: 'WALL', r: 3, c: 3 }, { type: 'WALL', r: 3, c: 4 }, { type: 'WALL', r: 3, c: 5 }, { type: 'WALL', r: 3, c: 6 }
      ]
    }
  ];

  // Fix t15 target placement cleanly so it doesn't overlap source (0,4)
  CAMPAIGN[14].fixed = [
    { type: 'SOURCE', r: 4, c: 0, dir: 1, val: 1 },
    { type: 'SOURCE', r: 0, c: 4, dir: 2, val: 1 },
    { type: 'PORTAL', r: 4, c: 2, pair: 'A' },
    { type: 'PORTAL', r: 2, c: 2, pair: 'A' },
    { type: 'WALL', r: 3, c: 0 }, { type: 'WALL', r: 3, c: 1 }, { type: 'WALL', r: 3, c: 2 }, { type: 'WALL', r: 3, c: 3 }, { type: 'WALL', r: 3, c: 4 }, { type: 'WALL', r: 3, c: 5 },
    { type: 'RAMM', r: 2, c: 5, req: 'PARADOX' },
    { type: 'ZAVUCH', r: 1, c: 4 }
  ];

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

  function generateProceduralLevel(seedLevel = 1, deterministicSeed = null) {
    const size = seedLevel >= 4 ? 7 : (seedLevel >= 2 ? 6 : 5);
    const baseSeed = deterministicSeed !== null ? deterministicSeed : (Date.now() ^ (seedLevel * 2654435761));
    const rng = mulberry32(baseSeed);

    for (let attempt = 0; attempt < 90; attempt++) {
      const fixed = [];
      const occupied = new Set();

      const r1 = 1 + Math.floor(rng() * (size - 2));
      fixed.push({ type: 'SOURCE', r: r1, c: 0, dir: 1, val: rng() < 0.5 ? 2 : 1 });
      occupied.add(key(r1, 0));

      const c2 = 1 + Math.floor(rng() * (size - 2));
      const val2 = rng() < 0.65 ? -1 : 1;
      fixed.push({ type: 'SOURCE', r: 0, c: c2, dir: 2, val: val2, enemy: val2 < 0 ? 'kostyuk' : null });
      occupied.add(key(0, c2));

      const wallCount = 2 + (size >= 6 ? 1 : 0);
      for (let w = 0; w < wallCount; w++) {
        const wr = 1 + Math.floor(rng() * (size - 2));
        const wc = 1 + Math.floor(rng() * (size - 2));
        if (!occupied.has(key(wr, wc))) {
          fixed.push({ type: 'WALL', r: wr, c: wc });
          occupied.add(key(wr, wc));
        }
      }

      const planted = {};
      const pool = ['MIRROR', 'MIRROR', 'INVERTER', 'SPLITTER', 'BOOSTER', 'WHEEL', 'MERGER'];
      const modCount = Math.min(5, 2 + Math.floor(seedLevel / 1.5));
      const inv = {};
      for (let m = 0; m < modCount; m++) {
        const mr = 1 + Math.floor(rng() * (size - 2));
        const mc = 1 + Math.floor(rng() * (size - 2));
        if (occupied.has(key(mr, mc))) continue;
        const type = pool[Math.floor(rng() * pool.length)];
        const rot = MODULES[type].rotatable ? Math.floor(rng() * MODULES[type].rots) : 0;
        planted[key(mr, mc)] = { type, rot };
        occupied.add(key(mr, mc));
        inv[type] = (inv[type] || 0) + 1;
      }

      if (Object.keys(planted).length < 2) continue;

      const proto = { rows: size, cols: size, fixed, inventory: inv, par: Object.keys(planted).length };
      const sim = simulate(proto, planted);

      const paradoxHits = [];
      const posHits = [];
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (occupied.has(key(r, c))) continue;
          const cell = sim.cells[r][c];
          if (cell.paradox) paradoxHits.push({ r, c });
          else if (cell.netSum >= 1) posHits.push({ r, c, sum: cell.netSum });
        }
      }

      if (posHits.length + paradoxHits.length < 2) continue;

      const targets = [];
      if (paradoxHits.length > 0) {
        const p = paradoxHits[Math.floor(rng() * paradoxHits.length)];
        targets.push({ type: 'RAMM', r: p.r, c: p.c, req: 'PARADOX' });
        occupied.add(key(p.r, p.c));
      }
      while (targets.length < 2 && posHits.length > 0) {
        const idx = Math.floor(rng() * posHits.length);
        const h = posHits.splice(idx, 1)[0];
        if (occupied.has(key(h.r, h.c))) continue;
        if (h.sum >= 2) targets.push({ type: 'RAMM', r: h.r, c: h.c, req: h.sum });
        else targets.push({ type: 'ZAVUCH', r: h.r, c: h.c });
        occupied.add(key(h.r, h.c));
      }

      if (targets.length < 2) continue;

      const candidateLevel = {
        id: deterministicSeed !== null ? `daily_t_${deterministicSeed}` : `proc_t_${Date.now()}_${attempt}`,
        title: deterministicSeed !== null ? `Турбина Дня #${deterministicSeed}` : `Процедурный Узел (${size}×${size})`,
        character: 'dj_gurych',
        concept: 'Адаптивная волновая логика',
        brief: 'Сгенерированная ветка вентиляции. Гарантированно решаема выданным набором модулей!',
        rows: size,
        cols: size,
        par: Object.keys(planted).length,
        inventory: inv,
        fixed: [...fixed, ...targets]
      };

      const emptySim = simulate(candidateLevel, {});
      const plantedSim = simulate(candidateLevel, planted);
      if (!emptySim.solved && plantedSim.solved) return candidateLevel;
    }

    return {
      ...CAMPAIGN[Math.abs(baseSeed) % CAMPAIGN.length],
      id: deterministicSeed !== null ? `daily_t_${deterministicSeed}` : `proc_t_fb_${Date.now()}`
    };
  }

  const api = {
    DIRS,
    MODULES,
    CAMPAIGN,
    simulate,
    generateProceduralLevel
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.Turbine3115 = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
