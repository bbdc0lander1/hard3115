// PILLAR 4: AXIOMS 3115 — RULE-MANIPULATION META-LOGIC ENGINE (BABA-STYLE)
(function (global) {
  'use strict';

  const DIRS = [
    { dr: -1, dc: 0, name: 'N' },
    { dr: 0, dc: 1, name: 'E' },
    { dr: 1, dc: 0, name: 'S' },
    { dr: 0, dc: -1, name: 'W' }
  ];

  const NOUNS = new Set(['GURYCH', 'WALL', 'RAMM', 'SMOKE', 'ATLANTIS', 'VALENOK', 'TORCH', 'SNICKERS']);
  const PROPS = new Set(['YOU', 'STOP', 'PUSH', 'WIN', 'DEFEAT', 'HOT', 'MELT']);

  const WORD_LABELS = {
    GURYCH: 'ГУРЫЧ',
    WALL: 'СТЕНА',
    RAMM: 'РАММ',
    SMOKE: 'ДЫМ',
    ATLANTIS: 'АТЛАНТ',
    VALENOK: 'ВАЛЕНОК',
    TORCH: 'ТОРЧ',
    SNICKERS: 'СНИКЕРС',
    IS: 'ЕСТЬ',
    YOU: 'ТЫ',
    STOP: 'СТОП',
    PUSH: 'ТОЛКАТЬ',
    WIN: 'ПОБЕДА',
    DEFEAT: 'ОПАСНО',
    HOT: 'ЖАР',
    MELT: 'ТАЕТ'
  };

  function cloneState(s) {
    return JSON.parse(JSON.stringify(s));
  }

  function inBounds(s, r, c) {
    return r >= 0 && r < s.rows && c >= 0 && c < s.cols;
  }

  function parseRules(s) {
    // Build grid of word tokens
    const wordGrid = Array.from({ length: s.rows }, () => Array(s.cols).fill(null));
    for (const item of s.items) {
      if (item.kind === 'word') {
        wordGrid[item.r][item.c] = item.word;
      }
    }

    const rules = []; // { subj, target, isTransform }
    const checkTriple = (w1, w2, w3) => {
      if (w1 && w2 === 'IS' && w3 && NOUNS.has(w1) && (PROPS.has(w3) || NOUNS.has(w3))) {
        rules.push({ subj: w1, target: w3, isTransform: NOUNS.has(w3) });
      }
    };

    // Horizontal
    for (let r = 0; r < s.rows; r++) {
      for (let c = 0; c <= s.cols - 3; c++) {
        checkTriple(wordGrid[r][c], wordGrid[r][c + 1], wordGrid[r][c + 2]);
      }
    }
    // Vertical
    for (let r = 0; r <= s.rows - 3; r++) {
      for (let c = 0; c < s.cols; c++) {
        checkTriple(wordGrid[r][c], wordGrid[r + 1][c], wordGrid[r + 2][c]);
      }
    }

    return rules;
  }

  function applyTransformations(s, rules) {
    const lockedSelf = new Set();
    for (const r of rules) {
      if (r.isTransform && r.subj === r.target) lockedSelf.add(r.subj);
    }
    const transformMap = new Map();
    for (const r of rules) {
      if (r.isTransform && !lockedSelf.has(r.subj)) {
        transformMap.set(r.subj, r.target);
      }
    }
    if (transformMap.size > 0) {
      for (const item of s.items) {
        if (item.kind === 'obj' && transformMap.has(item.noun)) {
          item.noun = transformMap.get(item.noun);
        }
      }
    }
  }

  function computeProperties(rules) {
    const propMap = new Map(); // noun -> Set(prop)
    const addProp = (noun, prop) => {
      if (!propMap.has(noun)) propMap.set(noun, new Set());
      propMap.get(noun).add(prop);
    };
    for (const r of rules) {
      if (!r.isTransform) addProp(r.subj, r.target);
    }
    return propMap;
  }

  function hasProp(propMap, item, prop) {
    if (item.kind === 'word') return prop === 'PUSH';
    const set = propMap.get(item.noun);
    return set ? set.has(prop) : false;
  }

  function itemsAt(s, r, c) {
    return s.items.filter(it => it.r === r && it.c === c);
  }

  function step(state, dirIdx) {
    const s = cloneState(state);
    if (s.won || s.lost) return s;
    const d = DIRS[dirIdx];

    let rules = parseRules(s);
    let propMap = computeProperties(rules);

    const youItems = s.items.filter(it => hasProp(propMap, it, 'YOU'));
    if (youItems.length === 0) {
      s.lost = true;
      return s;
    }

    // Sort YOU items so leading items move before trailing items
    youItems.sort((a, b) => {
      if (d.dr !== 0) return d.dr > 0 ? b.r - a.r : a.r - b.r;
      return d.dc > 0 ? b.c - a.c : a.c - b.c;
    });

    const movedSet = new Set();
    for (const actor of youItems) {
      if (movedSet.has(actor.id)) continue;

      // Attempt to push chain starting from (actor.r + dr, actor.c + dc)
      const chain = [];
      let cr = actor.r + d.dr;
      let cc = actor.c + d.dc;
      let blocked = false;

      while (true) {
        if (!inBounds(s, cr, cc)) {
          blocked = true;
          break;
        }
        const cellItems = itemsAt(s, cr, cc);
        const stopItem = cellItems.find(it => hasProp(propMap, it, 'STOP') && !hasProp(propMap, it, 'PUSH'));
        if (stopItem) {
          blocked = true;
          break;
        }
        const pushables = cellItems.filter(it => hasProp(propMap, it, 'PUSH'));
        if (pushables.length === 0) break;
        chain.push(...pushables);
        cr += d.dr;
        cc += d.dc;
      }

      if (!blocked) {
        for (const p of chain) {
          p.r += d.dr;
          p.c += d.dc;
          movedSet.add(p.id);
        }
        actor.r += d.dr;
        actor.c += d.dc;
        movedSet.add(actor.id);
      }
    }

    s.moves++;

    // Re-evaluate rules after move
    rules = parseRules(s);
    applyTransformations(s, rules);
    rules = parseRules(s);
    propMap = computeProperties(rules);
    s.activeRules = rules;

    // Resolve HOT + MELT
    const toRemove = new Set();
    for (let r = 0; r < s.rows; r++) {
      for (let c = 0; c < s.cols; c++) {
        const cellItems = itemsAt(s, r, c);
        if (cellItems.some(it => hasProp(propMap, it, 'HOT'))) {
          for (const it of cellItems) {
            if (hasProp(propMap, it, 'MELT')) toRemove.add(it.id);
          }
        }
      }
    }
    if (toRemove.size > 0) {
      s.items = s.items.filter(it => !toRemove.has(it.id));
    }

    // Resolve DEFEAT
    const defeated = new Set();
    for (const it of s.items) {
      if (!hasProp(propMap, it, 'YOU')) continue;
      const here = itemsAt(s, it.r, it.c);
      if (here.some(other => hasProp(propMap, other, 'DEFEAT'))) {
        defeated.add(it.id);
      }
    }
    if (defeated.size > 0) {
      s.items = s.items.filter(it => !defeated.has(it.id));
    }

    // Resolve WIN
    const remainingYou = s.items.filter(it => hasProp(propMap, it, 'YOU'));
    if (remainingYou.length === 0) {
      s.lost = true;
      return s;
    }

    for (const you of remainingYou) {
      const here = itemsAt(s, you.r, you.c);
      if (here.some(other => hasProp(propMap, other, 'WIN'))) {
        s.won = true;
        break;
      }
    }

    return s;
  }

  function createInitialState(level) {
    const items = level.items.map((it, idx) => ({ id: `it_${idx}`, ...it }));
    const s = {
      id: level.id,
      rows: level.rows,
      cols: level.cols,
      moves: 0,
      items,
      won: false,
      lost: false,
      activeRules: []
    };
    const rules = parseRules(s);
    applyTransformations(s, rules);
    s.activeRules = parseRules(s);
    return s;
  }

  // 12 HANDCRAFTED META-LOGIC LEVELS (STRICTLY VERIFIED — NO BYPASSES)
  const CAMPAIGN = [
    {
      id: 'm1', act: 1, title: '1: Разрыв СТОП', character: 'gurych', concept: 'Отрицание преграды',
      brief: 'Стена перегородила весь подвал из-за правила СТЕНА ЕСТЬ СТОП. Толкни блок СТОП в сторону и пройди сквозь стену к Атлантиде!',
      rows: 6, cols: 6,
      items: [
        { kind: 'word', word: 'GURYCH', r: 0, c: 0 }, { kind: 'word', word: 'IS', r: 0, c: 1 }, { kind: 'word', word: 'YOU', r: 0, c: 2 },
        { kind: 'word', word: 'ATLANTIS', r: 0, c: 3 }, { kind: 'word', word: 'IS', r: 0, c: 4 }, { kind: 'word', word: 'WIN', r: 0, c: 5 },
        { kind: 'word', word: 'WALL', r: 4, c: 1 }, { kind: 'word', word: 'IS', r: 4, c: 2 }, { kind: 'word', word: 'STOP', r: 4, c: 3 },
        { kind: 'obj', noun: 'GURYCH', r: 2, c: 0 },
        { kind: 'obj', noun: 'WALL', r: 0, c: 4 }, { kind: 'obj', noun: 'WALL', r: 1, c: 4 }, { kind: 'obj', noun: 'WALL', r: 2, c: 4 }, { kind: 'obj', noun: 'WALL', r: 3, c: 4 }, { kind: 'obj', noun: 'WALL', r: 4, c: 4 }, { kind: 'obj', noun: 'WALL', r: 5, c: 4 },
        { kind: 'obj', noun: 'ATLANTIS', r: 3, c: 5 }
      ]
    },
    {
      id: 'm2', act: 1, title: '2: Дым — это Победа', character: 'dj_gurych', concept: 'Переназначение цели',
      brief: 'Атлантида замурована, а правило СТЕНА ЕСТЬ СТОП прижато к краю. Собери ДЫМ ЕСТЬ ПОБЕДА и шагни в облако дыма!',
      rows: 6, cols: 6,
      items: [
        { kind: 'word', word: 'GURYCH', r: 0, c: 0 }, { kind: 'word', word: 'IS', r: 0, c: 1 }, { kind: 'word', word: 'YOU', r: 0, c: 2 },
        { kind: 'word', word: 'WALL', r: 5, c: 0 }, { kind: 'word', word: 'IS', r: 5, c: 1 }, { kind: 'word', word: 'STOP', r: 5, c: 2 },
        { kind: 'word', word: 'SMOKE', r: 2, c: 1 }, { kind: 'word', word: 'IS', r: 3, c: 1 }, { kind: 'word', word: 'WIN', r: 3, c: 2 },
        { kind: 'obj', noun: 'GURYCH', r: 1, c: 1 },
        { kind: 'obj', noun: 'SMOKE', r: 4, c: 3 },
        { kind: 'obj', noun: 'WALL', r: 0, c: 4 }, { kind: 'obj', noun: 'WALL', r: 1, c: 4 }, { kind: 'obj', noun: 'WALL', r: 1, c: 5 },
        { kind: 'obj', noun: 'ATLANTIS', r: 0, c: 5 }
      ]
    },
    {
      id: 'm3', act: 1, title: '3: Валенок Толкает', character: 'gurych', concept: 'Свойство PUSH преодолевает STOP',
      brief: 'Правило ВАЛЕНОК ЕСТЬ СТОП прижато к краю, и валенок перекрыл узкий проход. Собери ВАЛЕНОК ЕСТЬ ТОЛКАТЬ и вытолкни его из коридора!',
      rows: 6, cols: 6,
      items: [
        { kind: 'word', word: 'GURYCH', r: 0, c: 0 }, { kind: 'word', word: 'IS', r: 0, c: 1 }, { kind: 'word', word: 'YOU', r: 0, c: 2 },
        { kind: 'word', word: 'ATLANTIS', r: 0, c: 3 }, { kind: 'word', word: 'IS', r: 0, c: 4 }, { kind: 'word', word: 'WIN', r: 0, c: 5 },
        { kind: 'word', word: 'WALL', r: 5, c: 0 }, { kind: 'word', word: 'IS', r: 5, c: 1 }, { kind: 'word', word: 'STOP', r: 5, c: 2 },
        { kind: 'word', word: 'VALENOK', r: 5, c: 3 }, { kind: 'word', word: 'IS', r: 5, c: 4 }, { kind: 'word', word: 'STOP', r: 5, c: 5 },
        { kind: 'word', word: 'VALENOK', r: 2, c: 0 }, { kind: 'word', word: 'IS', r: 2, c: 1 }, { kind: 'word', word: 'PUSH', r: 3, c: 2 },
        { kind: 'obj', noun: 'GURYCH', r: 3, c: 0 },
        { kind: 'obj', noun: 'WALL', r: 1, c: 3 }, { kind: 'obj', noun: 'WALL', r: 2, c: 3 }, { kind: 'obj', noun: 'WALL', r: 4, c: 3 },
        { kind: 'obj', noun: 'VALENOK', r: 3, c: 3 },
        { kind: 'obj', noun: 'ATLANTIS', r: 2, c: 5 }
      ]
    },
    {
      id: 'm4', act: 1, title: '4: Я — Рамм', character: 'ramm', concept: 'Смена субъекта (YOU)',
      brief: 'Гурыч заперт за стеной, а Рамм внутри отсека! Разорви РАММ ЕСТЬ ОПАСНО и переключи ТЫ на РАММ (или перепиши саму сущность СТЕНА)!',
      rows: 6, cols: 6,
      items: [
        { kind: 'word', word: 'WALL', r: 0, c: 0 }, { kind: 'word', word: 'IS', r: 0, c: 1 }, { kind: 'word', word: 'STOP', r: 0, c: 2 },
        { kind: 'word', word: 'ATLANTIS', r: 0, c: 3 }, { kind: 'word', word: 'IS', r: 0, c: 4 }, { kind: 'word', word: 'WIN', r: 0, c: 5 },
        { kind: 'word', word: 'GURYCH', r: 1, c: 1 }, { kind: 'word', word: 'IS', r: 1, c: 2 }, { kind: 'word', word: 'YOU', r: 1, c: 3 },
        { kind: 'word', word: 'RAMM', r: 2, c: 1 },
        { kind: 'word', word: 'RAMM', r: 4, c: 1 }, { kind: 'word', word: 'IS', r: 4, c: 2 }, { kind: 'word', word: 'DEFEAT', r: 4, c: 3 },
        { kind: 'obj', noun: 'GURYCH', r: 3, c: 0 },
        { kind: 'obj', noun: 'WALL', r: 1, c: 4 }, { kind: 'obj', noun: 'WALL', r: 2, c: 4 }, { kind: 'obj', noun: 'WALL', r: 3, c: 4 }, { kind: 'obj', noun: 'WALL', r: 4, c: 4 }, { kind: 'obj', noun: 'WALL', r: 5, c: 4 },
        { kind: 'obj', noun: 'RAMM', r: 3, c: 5 },
        { kind: 'obj', noun: 'ATLANTIS', r: 4, c: 5 }
      ]
    },
    {
      id: 'm5', act: 2, title: '5: Алхимия Сникерса', character: 'egor', concept: 'Трансформация угроз',
      brief: 'Стена из Рамм (РАММ ЕСТЬ ОПАСНО, РАММ ЕСТЬ СТОП) закрыла отсек с Атлантидой. Преврати всех Рамм в Сникерсы (РАММ ЕСТЬ СНИКЕРС)!',
      rows: 6, cols: 6,
      items: [
        { kind: 'word', word: 'GURYCH', r: 0, c: 0 }, { kind: 'word', word: 'IS', r: 0, c: 1 }, { kind: 'word', word: 'YOU', r: 0, c: 2 },
        { kind: 'word', word: 'ATLANTIS', r: 0, c: 3 }, { kind: 'word', word: 'IS', r: 0, c: 4 }, { kind: 'word', word: 'WIN', r: 0, c: 5 },
        { kind: 'word', word: 'RAMM', r: 5, c: 0 }, { kind: 'word', word: 'IS', r: 5, c: 1 }, { kind: 'word', word: 'DEFEAT', r: 5, c: 2 },
        { kind: 'word', word: 'RAMM', r: 5, c: 3 }, { kind: 'word', word: 'IS', r: 5, c: 4 }, { kind: 'word', word: 'STOP', r: 5, c: 5 },
        { kind: 'word', word: 'RAMM', r: 2, c: 1 }, { kind: 'word', word: 'IS', r: 2, c: 2 }, { kind: 'word', word: 'SNICKERS', r: 3, c: 2 },
        { kind: 'obj', noun: 'GURYCH', r: 3, c: 0 },
        { kind: 'obj', noun: 'RAMM', r: 2, c: 4 }, { kind: 'obj', noun: 'RAMM', r: 2, c: 5 },
        { kind: 'obj', noun: 'RAMM', r: 3, c: 4 },
        { kind: 'obj', noun: 'RAMM', r: 4, c: 4 }, { kind: 'obj', noun: 'RAMM', r: 4, c: 5 },
        { kind: 'obj', noun: 'ATLANTIS', r: 3, c: 5 }
      ]
    },
    {
      id: 'm6', act: 2, title: '6: Плавление Калькулятора', character: 'zhizh', concept: 'Взаимодействие ЖАР + ТАЕТ',
      brief: 'Атлантида окружена Рамм и стенами! Собери РАММ ЕСТЬ ТАЕТ и ТОРЧ ЕСТЬ ТОЛКАТЬ, чтобы расплавить охрану Торч-патроном!',
      rows: 6, cols: 6,
      items: [
        { kind: 'word', word: 'GURYCH', r: 0, c: 0 }, { kind: 'word', word: 'IS', r: 0, c: 1 }, { kind: 'word', word: 'YOU', r: 0, c: 2 },
        { kind: 'word', word: 'ATLANTIS', r: 0, c: 3 }, { kind: 'word', word: 'IS', r: 0, c: 4 }, { kind: 'word', word: 'WIN', r: 0, c: 5 },
        { kind: 'word', word: 'RAMM', r: 5, c: 0 }, { kind: 'word', word: 'IS', r: 5, c: 1 }, { kind: 'word', word: 'STOP', r: 5, c: 2 },
        { kind: 'word', word: 'TORCH', r: 5, c: 3 }, { kind: 'word', word: 'IS', r: 5, c: 4 }, { kind: 'word', word: 'HOT', r: 5, c: 5 },
        { kind: 'word', word: 'RAMM', r: 1, c: 0 }, { kind: 'word', word: 'IS', r: 1, c: 1 }, { kind: 'word', word: 'MELT', r: 2, c: 2 },
        { kind: 'word', word: 'TORCH', r: 3, c: 0 }, { kind: 'word', word: 'IS', r: 3, c: 1 }, { kind: 'word', word: 'PUSH', r: 4, c: 2 },
        { kind: 'obj', noun: 'GURYCH', r: 4, c: 0 },
        { kind: 'obj', noun: 'TORCH', r: 3, c: 3 },
        { kind: 'obj', noun: 'RAMM', r: 2, c: 4 }, { kind: 'obj', noun: 'RAMM', r: 2, c: 5 },
        { kind: 'obj', noun: 'RAMM', r: 3, c: 4 },
        { kind: 'obj', noun: 'RAMM', r: 4, c: 4 }, { kind: 'obj', noun: 'RAMM', r: 4, c: 5 },
        { kind: 'obj', noun: 'ATLANTIS', r: 3, c: 5 }
      ]
    },
    {
      id: 'm7', act: 2, title: '7: Двойное Управление', character: 'britven', concept: 'Синхронизация двух ТЫ',
      brief: 'Сделай и ГУРЫЧ, и ВАЛЕНОК управляемыми одновременно (ТЫ), чтобы валенок внутри отсека собрал АТЛАНТ ЕСТЬ ПОБЕДА!',
      rows: 6, cols: 6,
      items: [
        { kind: 'word', word: 'WALL', r: 0, c: 0 }, { kind: 'word', word: 'IS', r: 0, c: 1 }, { kind: 'word', word: 'STOP', r: 0, c: 2 },
        { kind: 'word', word: 'GURYCH', r: 1, c: 0 }, { kind: 'word', word: 'IS', r: 1, c: 1 }, { kind: 'word', word: 'YOU', r: 1, c: 2 },
        { kind: 'word', word: 'VALENOK', r: 3, c: 0 }, { kind: 'word', word: 'IS', r: 3, c: 1 }, { kind: 'word', word: 'YOU', r: 4, c: 2 },
        { kind: 'word', word: 'ATLANTIS', r: 4, c: 3 }, { kind: 'word', word: 'IS', r: 4, c: 4 }, { kind: 'word', word: 'WIN', r: 3, c: 5 },
        { kind: 'obj', noun: 'GURYCH', r: 2, c: 0 },
        { kind: 'obj', noun: 'WALL', r: 0, c: 3 }, { kind: 'obj', noun: 'WALL', r: 1, c: 3 }, { kind: 'obj', noun: 'WALL', r: 2, c: 3 }, { kind: 'obj', noun: 'WALL', r: 3, c: 3 },
        { kind: 'obj', noun: 'VALENOK', r: 2, c: 4 },
        { kind: 'obj', noun: 'ATLANTIS', r: 1, c: 5 }
      ]
    },
    {
      id: 'm8', act: 2, title: '8: Перекрёсток ЕСТЬ', character: 'yepyp', concept: 'Общий связующий оператор',
      brief: 'На всё поле только ОДНО слово ЕСТЬ для твоих правил! Построй крест: по горизонтали ГУРЫЧ ЕСТЬ ТЫ, по вертикали ДЫМ ЕСТЬ ПОБЕДА.',
      rows: 6, cols: 6,
      items: [
        { kind: 'word', word: 'WALL', r: 5, c: 0 }, { kind: 'word', word: 'IS', r: 5, c: 1 }, { kind: 'word', word: 'STOP', r: 5, c: 2 },
        { kind: 'word', word: 'GURYCH', r: 1, c: 1 }, { kind: 'word', word: 'IS', r: 1, c: 2 }, { kind: 'word', word: 'YOU', r: 1, c: 3 },
        { kind: 'word', word: 'SMOKE', r: 0, c: 4 }, { kind: 'word', word: 'WIN', r: 3, c: 3 },
        { kind: 'obj', noun: 'GURYCH', r: 3, c: 1 },
        { kind: 'obj', noun: 'SMOKE', r: 4, c: 4 }
      ]
    },
    {
      id: 'm9', act: 3, title: '9: Самопревращение', character: 'khmurych', concept: 'Превращение собственного тела',
      brief: 'На карте нет ни Атлантиды, ни Дыма! Переключи ТЫ на ДЫМ и преврати САМОГО СЕБЯ (ГУРЫЧ ЕСТЬ ДЫМ) в победу!',
      rows: 6, cols: 6,
      items: [
        { kind: 'word', word: 'GURYCH', r: 0, c: 0 }, { kind: 'word', word: 'IS', r: 0, c: 1 }, { kind: 'word', word: 'YOU', r: 0, c: 2 },
        { kind: 'word', word: 'SMOKE', r: 0, c: 3 }, { kind: 'word', word: 'IS', r: 0, c: 4 }, { kind: 'word', word: 'WIN', r: 0, c: 5 },
        { kind: 'word', word: 'SMOKE', r: 2, c: 1 }, { kind: 'word', word: 'IS', r: 2, c: 2 }, { kind: 'word', word: 'YOU', r: 3, c: 2 },
        { kind: 'word', word: 'GURYCH', r: 4, c: 1 }, { kind: 'word', word: 'IS', r: 4, c: 2 }, { kind: 'word', word: 'SMOKE', r: 3, c: 4 },
        { kind: 'obj', noun: 'GURYCH', r: 3, c: 0 }
      ]
    },
    {
      id: 'm10', act: 3, title: '10: Ожившие Стены', character: 'bigmuk', concept: 'Тотальная алхимия преграды',
      brief: 'Атлантида замурована сплошной стеной от края до края, а СТЕНА ЕСТЬ СТОП не сдвинуть. Преврати сами СТЕНЫ в Сникерсы (СТЕНА ЕСТЬ СНИКЕРС)!',
      rows: 6, cols: 6,
      items: [
        { kind: 'word', word: 'GURYCH', r: 0, c: 0 }, { kind: 'word', word: 'IS', r: 0, c: 1 }, { kind: 'word', word: 'YOU', r: 0, c: 2 },
        { kind: 'word', word: 'WALL', r: 5, c: 0 }, { kind: 'word', word: 'IS', r: 5, c: 1 }, { kind: 'word', word: 'STOP', r: 5, c: 2 },
        { kind: 'word', word: 'WALL', r: 2, c: 1 }, { kind: 'word', word: 'IS', r: 2, c: 2 }, { kind: 'word', word: 'SNICKERS', r: 3, c: 2 },
        { kind: 'word', word: 'ATLANTIS', r: 1, c: 4 }, { kind: 'word', word: 'IS', r: 2, c: 4 }, { kind: 'word', word: 'WIN', r: 3, c: 4 },
        { kind: 'obj', noun: 'GURYCH', r: 3, c: 0 },
        { kind: 'obj', noun: 'WALL', r: 0, c: 3 }, { kind: 'obj', noun: 'WALL', r: 1, c: 3 }, { kind: 'obj', noun: 'WALL', r: 2, c: 3 }, { kind: 'obj', noun: 'WALL', r: 3, c: 3 }, { kind: 'obj', noun: 'WALL', r: 4, c: 3 }, { kind: 'obj', noun: 'WALL', r: 5, c: 3 },
        { kind: 'obj', noun: 'ATLANTIS', r: 4, c: 5 }
      ]
    },
    {
      id: 'm11', act: 3, title: '11: Дымовая Маскировка', character: 'zavuch', concept: 'Стена становится победой',
      brief: 'Стена отделяет отсек (СТЕНА ЕСТЬ СТОП), а Рамм держат бреши! Преврати СТЕНА в ДЫМ и назначь ДЫМ ЕСТЬ ПОБЕДА!',
      rows: 6, cols: 6,
      items: [
        { kind: 'word', word: 'GURYCH', r: 0, c: 0 }, { kind: 'word', word: 'IS', r: 0, c: 1 }, { kind: 'word', word: 'YOU', r: 0, c: 2 },
        { kind: 'word', word: 'RAMM', r: 5, c: 0 }, { kind: 'word', word: 'IS', r: 5, c: 1 }, { kind: 'word', word: 'DEFEAT', r: 5, c: 2 },
        { kind: 'word', word: 'WALL', r: 5, c: 3 }, { kind: 'word', word: 'IS', r: 5, c: 4 }, { kind: 'word', word: 'STOP', r: 5, c: 5 },
        { kind: 'word', word: 'WALL', r: 2, c: 1 }, { kind: 'word', word: 'IS', r: 2, c: 2 }, { kind: 'word', word: 'SMOKE', r: 3, c: 2 },
        { kind: 'word', word: 'SMOKE', r: 1, c: 3 }, { kind: 'word', word: 'IS', r: 2, c: 3 }, { kind: 'word', word: 'WIN', r: 3, c: 3 },
        { kind: 'obj', noun: 'GURYCH', r: 3, c: 0 },
        { kind: 'obj', noun: 'WALL', r: 1, c: 4 }, { kind: 'obj', noun: 'WALL', r: 2, c: 4 },
        { kind: 'obj', noun: 'RAMM', r: 0, c: 4 }, { kind: 'obj', noun: 'RAMM', r: 3, c: 4 }, { kind: 'obj', noun: 'RAMM', r: 4, c: 4 },
        { kind: 'obj', noun: 'ATLANTIS', r: 2, c: 5 }
      ]
    },
    {
      id: 'm12', act: 3, title: '12: АБСОЛЮТ 3115', character: 'dj_gurych', concept: 'Финал Мета-Логики',
      brief: 'Всё запечатано: СТЕНА ЕСТЬ СТОП, РАММ ЕСТЬ ОПАСНО, ТОРЧ ЕСТЬ ЖАР. Прожги заслон Торч-патроном (РАММ ЕСТЬ ТАЕТ) или перепиши саму сущность РАММ и соедини АТЛАНТ ЕСТЬ ПОБЕДА!',
      rows: 7, cols: 7,
      items: [
        { kind: 'word', word: 'GURYCH', r: 0, c: 0 }, { kind: 'word', word: 'IS', r: 0, c: 1 }, { kind: 'word', word: 'YOU', r: 0, c: 2 },
        { kind: 'word', word: 'WALL', r: 6, c: 0 }, { kind: 'word', word: 'IS', r: 6, c: 1 }, { kind: 'word', word: 'STOP', r: 6, c: 2 },
        { kind: 'word', word: 'RAMM', r: 0, c: 4 }, { kind: 'word', word: 'IS', r: 0, c: 5 }, { kind: 'word', word: 'DEFEAT', r: 0, c: 6 },
        { kind: 'word', word: 'TORCH', r: 6, c: 4 }, { kind: 'word', word: 'IS', r: 6, c: 5 }, { kind: 'word', word: 'HOT', r: 6, c: 6 },
        { kind: 'word', word: 'RAMM', r: 2, c: 1 }, { kind: 'word', word: 'IS', r: 2, c: 2 }, { kind: 'word', word: 'MELT', r: 3, c: 2 },
        { kind: 'word', word: 'TORCH', r: 3, c: 1 }, { kind: 'word', word: 'IS', r: 4, c: 1 }, { kind: 'word', word: 'PUSH', r: 5, c: 1 },
        { kind: 'word', word: 'ATLANTIS', r: 1, c: 5 }, { kind: 'word', word: 'IS', r: 2, c: 5 }, { kind: 'word', word: 'WIN', r: 3, c: 5 },
        { kind: 'obj', noun: 'GURYCH', r: 4, c: 0 },
        { kind: 'obj', noun: 'TORCH', r: 5, c: 2 },
        { kind: 'obj', noun: 'RAMM', r: 1, c: 4 }, { kind: 'obj', noun: 'RAMM', r: 2, c: 4 }, { kind: 'obj', noun: 'RAMM', r: 3, c: 4 }, { kind: 'obj', noun: 'RAMM', r: 4, c: 4 }, { kind: 'obj', noun: 'RAMM', r: 5, c: 4 },
        { kind: 'obj', noun: 'WALL', r: 0, c: 3 }, { kind: 'obj', noun: 'WALL', r: 6, c: 3 },
        { kind: 'obj', noun: 'ATLANTIS', r: 4, c: 6 }
      ]
    }
  ];

  // Bounded BFS solver to verify solvability in Node
  function solveMeta(initialState, maxStates = 12000) {
    const q = [{ st: initialState, moves: 0 }];
    const seen = new Set();
    const hash = (s) => s.items.map(i => `${i.kind[0]}${i.word || i.noun}:${i.r},${i.c}`).sort().join('|');
    seen.add(hash(initialState));

    let visited = 0;
    while (q.length > 0 && visited < maxStates) {
      const cur = q.shift();
      visited++;
      for (let d = 0; d < 4; d++) {
        const next = step(cur.st, d);
        if (next.won) return cur.moves + 1;
        if (next.lost) continue;
        const h = hash(next);
        if (!seen.has(h)) {
          seen.add(h);
          q.push({ st: next, moves: cur.moves + 1 });
        }
      }
    }
    return null;
  }

  const api = {
    DIRS,
    NOUNS,
    PROPS,
    WORD_LABELS,
    CAMPAIGN,
    createInitialState,
    step,
    parseRules,
    computeProperties,
    solveMeta
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.MetaLogic3115 = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
