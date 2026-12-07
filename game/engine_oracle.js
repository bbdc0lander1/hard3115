// PILLAR 2: ORACLE 3115 — INFORMATION-THEORETIC EPISTEMIC DEDUCTION ENGINE (EXPANDED EDITION)
(function (global) {
  'use strict';

  const DIMENSIONS = [
    {
      key: 'A',
      name: 'Носитель',
      values: ['1: Гурыч', '2: Бритвень', '3: Марк', '4: Егор', '5: DJ Гурыч']
    },
    {
      key: 'B',
      name: 'Артефакт',
      values: ['1: Торч', '2: Сникерс', '3: Валенок', '4: Изолента', '5: Колесо']
    },
    {
      key: 'C',
      name: 'Локация',
      values: ['1: Подвал', '2: Труба', '3: Крыша', '4: Каб.314', '5: Атлантида']
    },
    {
      key: 'D',
      name: 'Частота',
      values: ['1: 11 Гц', '2: 31 Гц', '3: 59 Гц', '4: 115 Гц', '5: 3115 Гц']
    }
  ];

  // 24 Mutually Exclusive Law Families
  const FAMILIES = {
    cmp_A_B: {
      title: 'Носитель vs Артефакт',
      laws: [
        { label: 'A < B', fn: ([a, b]) => a < b },
        { label: 'A = B', fn: ([a, b]) => a === b },
        { label: 'A > B', fn: ([a, b]) => a > b }
      ]
    },
    cmp_C_D: {
      title: 'Локация vs Частота',
      laws: [
        { label: 'C < D', fn: ([, , c, d]) => c < d },
        { label: 'C = D', fn: ([, , c, d]) => c === d },
        { label: 'C > D', fn: ([, , c, d]) => c > d }
      ]
    },
    cmp_A_D: {
      title: 'Носитель vs Частота',
      laws: [
        { label: 'A < D', fn: ([a, , , d]) => a < d },
        { label: 'A = D', fn: ([a, , , d]) => a === d },
        { label: 'A > D', fn: ([a, , , d]) => a > d }
      ]
    },
    cmp_B_C: {
      title: 'Артефакт vs Локация',
      laws: [
        { label: 'B < C', fn: ([, b, c]) => b < c },
        { label: 'B = C', fn: ([, b, c]) => b === c },
        { label: 'B > C', fn: ([, b, c]) => b > c }
      ]
    },
    cmp_A_C: {
      title: 'Носитель vs Локация',
      laws: [
        { label: 'A < C', fn: ([a, , c]) => a < c },
        { label: 'A = C', fn: ([a, , c]) => a === c },
        { label: 'A > C', fn: ([a, , c]) => a > c }
      ]
    },
    cmp_B_D: {
      title: 'Артефакт vs Частота',
      laws: [
        { label: 'B < D', fn: ([, b, , d]) => b < d },
        { label: 'B = D', fn: ([, b, , d]) => b === d },
        { label: 'B > D', fn: ([, b, , d]) => b > d }
      ]
    },
    count_ones: {
      title: 'Индексы «1» в коде',
      laws: [
        { label: 'Единиц ровно 0', fn: w => w.filter(x => x === 1).length === 0 },
        { label: 'Единиц ровно 1', fn: w => w.filter(x => x === 1).length === 1 },
        { label: 'Единиц ≥ 2', fn: w => w.filter(x => x === 1).length >= 2 }
      ]
    },
    count_twos: {
      title: 'Индексы «2» в коде',
      laws: [
        { label: 'Двоек ровно 0', fn: w => w.filter(x => x === 2).length === 0 },
        { label: 'Двоек ровно 1', fn: w => w.filter(x => x === 2).length === 1 },
        { label: 'Двоек ≥ 2', fn: w => w.filter(x => x === 2).length >= 2 }
      ]
    },
    count_threes: {
      title: 'Индексы «3» в коде',
      laws: [
        { label: 'Троек ровно 0', fn: w => w.filter(x => x === 3).length === 0 },
        { label: 'Троек ровно 1', fn: w => w.filter(x => x === 3).length === 1 },
        { label: 'Троек ≥ 2', fn: w => w.filter(x => x === 3).length >= 2 }
      ]
    },
    parity_sum: {
      title: 'Чётность суммы всех 4 кодов',
      laws: [
        { label: 'Сумма ЧЁТНАЯ', fn: w => (w[0] + w[1] + w[2] + w[3]) % 2 === 0 },
        { label: 'Сумма НЕЧЁТНАЯ', fn: w => (w[0] + w[1] + w[2] + w[3]) % 2 === 1 }
      ]
    },
    even_count: {
      title: 'Количество чётных цифр',
      laws: [
        { label: 'Чётных ≤ 1', fn: w => w.filter(x => x % 2 === 0).length <= 1 },
        { label: 'Чётных ровно 2', fn: w => w.filter(x => x % 2 === 0).length === 2 },
        { label: 'Чётных ≥ 3', fn: w => w.filter(x => x % 2 === 0).length >= 3 }
      ]
    },
    unique_count: {
      title: 'Повторы индексов',
      laws: [
        { label: 'Все 4 индекса разные', fn: w => new Set(w).size === 4 },
        { label: 'Ровно 3 разных (одна пара)', fn: w => new Set(w).size === 3 },
        { label: '≤ 2 разных (тройка / 2 пары)', fn: w => new Set(w).size <= 2 }
      ]
    },
    unique_count_3: {
      title: 'Разнообразие индексов (1..3)',
      laws: [
        { label: 'Все 3 значения есть', fn: w => new Set(w).size === 3 },
        { label: 'Ровно 2 разных значения', fn: w => new Set(w).size === 2 },
        { label: 'Все 4 значения одинаковы', fn: w => new Set(w).size === 1 }
      ]
    },
    sum_AB_CD: {
      title: 'Баланс (A+B) vs (C+D)',
      laws: [
        { label: '(A+B) < (C+D)', fn: ([a, b, c, d]) => a + b < c + d },
        { label: '(A+B) = (C+D)', fn: ([a, b, c, d]) => a + b === c + d },
        { label: '(A+B) > (C+D)', fn: ([a, b, c, d]) => a + b > c + d }
      ]
    },
    sum_AD_BC: {
      title: 'Симметрия (A+D) vs (B+C)',
      laws: [
        { label: '(A+D) < (B+C)', fn: ([a, b, c, d]) => a + d < b + c },
        { label: '(A+D) = (B+C)', fn: ([a, b, c, d]) => a + d === b + c },
        { label: '(A+D) > (B+C)', fn: ([a, b, c, d]) => a + d > b + c }
      ]
    },
    diff_AD: {
      title: 'Разрыв |A − D|',
      laws: [
        { label: '|A − D| = 0', fn: ([a, , , d]) => Math.abs(a - d) === 0 },
        { label: '|A − D| = 1', fn: ([a, , , d]) => Math.abs(a - d) === 1 },
        { label: '|A − D| ≥ 2', fn: ([a, , , d]) => Math.abs(a - d) >= 2 }
      ]
    },
    diff_BC: {
      title: 'Разрыв |B − C|',
      laws: [
        { label: '|B − C| = 0', fn: ([, b, c]) => Math.abs(b - c) === 0 },
        { label: '|B − C| = 1', fn: ([, b, c]) => Math.abs(b - c) === 1 },
        { label: '|B − C| ≥ 2', fn: ([, b, c]) => Math.abs(b - c) >= 2 }
      ]
    },
    span_range: {
      title: 'Размах (max − min)',
      laws: [
        { label: 'Размах ≤ 1', fn: w => Math.max(...w) - Math.min(...w) <= 1 },
        { label: 'Размах = 2', fn: w => Math.max(...w) - Math.min(...w) === 2 },
        { label: 'Размах ≥ 3', fn: w => Math.max(...w) - Math.min(...w) >= 3 }
      ]
    },
    max_digit: {
      title: 'Максимум среди 4 кодов',
      laws: [
        { label: 'Максимум ≤ 2', fn: w => Math.max(...w) <= 2 },
        { label: 'Максимум = 3', fn: w => Math.max(...w) === 3 },
        { label: 'Максимум ≥ 4', fn: w => Math.max(...w) >= 4 }
      ]
    },
    min_digit: {
      title: 'Минимум среди 4 кодов',
      laws: [
        { label: 'Минимум = 1', fn: w => Math.min(...w) === 1 },
        { label: 'Минимум = 2', fn: w => Math.min(...w) === 2 },
        { label: 'Минимум ≥ 3', fn: w => Math.min(...w) >= 3 }
      ]
    },
    monotonicity: {
      title: 'Порядок последовательности',
      laws: [
        { label: 'Не убывает (A≤B≤C≤D)', fn: ([a, b, c, d]) => a <= b && b <= c && c <= d },
        { label: 'Не возрастает (A≥B≥C≥D)', fn: ([a, b, c, d]) => a >= b && b >= c && c >= d },
        { label: 'Пилообразная (нет монотонности)', fn: ([a, b, c, d]) => !(a <= b && b <= c && c <= d) && !(a >= b && b >= c && c >= d) }
      ]
    },
    a_parity: {
      title: 'Чётность Носителя (A)',
      laws: [
        { label: 'A нечётное (1,3,5)', fn: ([a]) => a % 2 === 1 },
        { label: 'A чётное (2,4)', fn: ([a]) => a % 2 === 0 }
      ]
    },
    d_parity: {
      title: 'Чётность Частоты (D)',
      laws: [
        { label: 'D нечётное (1,3,5)', fn: ([, , , d]) => d % 2 === 1 },
        { label: 'D чётное (2,4)', fn: ([, , , d]) => d % 2 === 0 }
      ]
    },
    sum_mod3: {
      title: 'Остаток суммы mod 3',
      laws: [
        { label: 'Сумма кратна 3', fn: w => (w[0] + w[1] + w[2] + w[3]) % 3 === 0 },
        { label: 'Остаток = 1', fn: w => (w[0] + w[1] + w[2] + w[3]) % 3 === 1 },
        { label: 'Остаток = 2', fn: w => (w[0] + w[1] + w[2] + w[3]) % 3 === 2 }
      ]
    },
    sum_tier: {
      title: 'Сумма (A+B+C+D)',
      laws: [
        { label: 'Сумма ≤ 8', fn: w => w[0] + w[1] + w[2] + w[3] <= 8 },
        { label: 'Сумма 9..11', fn: w => { const s = w[0] + w[1] + w[2] + w[3]; return s >= 9 && s <= 11; } },
        { label: 'Сумма ≥ 12', fn: w => w[0] + w[1] + w[2] + w[3] >= 12 }
      ]
    },
    sum_tier_3: {
      title: 'Сумма (1..3)',
      laws: [
        { label: 'Сумма ≤ 7', fn: w => w[0] + w[1] + w[2] + w[3] <= 7 },
        { label: 'Сумма = 8', fn: w => w[0] + w[1] + w[2] + w[3] === 8 },
        { label: 'Сумма ≥ 9', fn: w => w[0] + w[1] + w[2] + w[3] >= 9 }
      ]
    }
  };

  const WORLD_CACHE = new Map();
  function allWorlds(N) {
    if (WORLD_CACHE.has(N)) return WORLD_CACHE.get(N);
    const out = [];
    for (let a = 1; a <= N; a++)
      for (let b = 1; b <= N; b++)
        for (let c = 1; c <= N; c++)
          for (let d = 1; d <= N; d++)
            out.push([a, b, c, d]);
    WORLD_CACHE.set(N, out);
    return out;
  }

  function findSolutions(N, oracles) {
    const worlds = allWorlds(N);
    return worlds.filter(w =>
      oracles.every(o => FAMILIES[o.familyId].laws[o.activeLawIdx].fn(w))
    );
  }

  function isValidUniqueCase(N, oracles) {
    const sols = findSolutions(N, oracles);
    if (sols.length !== 1) return false;
    for (let i = 0; i < oracles.length; i++) {
      const sub = oracles.filter((_, idx) => idx !== i);
      if (findSolutions(N, sub).length <= 1) return false;
    }
    return true;
  }

  function evaluateProbe(caseDef, history, hypothesis, selectedOracleIndices) {
    const N = caseDef.N;
    const answers = selectedOracleIndices.map(idx => {
      const o = caseDef.oracles[idx];
      const truth = FAMILIES[o.familyId].laws[o.activeLawIdx].fn(hypothesis);
      const shown = o.inverted ? !truth : truth;
      return {
        oracleIdx: idx,
        character: o.character,
        inverted: !!o.inverted,
        shown
      };
    });

    const countConsistentWorlds = (hist) => {
      const worlds = allWorlds(N);
      const validLawsPerOracle = caseDef.oracles.map((o, oIdx) => {
        const fam = FAMILIES[o.familyId];
        const valid = [];
        for (let li = 0; li < fam.laws.length; li++) {
          let ok = true;
          for (const h of hist) {
            const ans = h.answers.find(a => a.oracleIdx === oIdx);
            if (!ans) continue;
            const rawTruth = fam.laws[li].fn(h.hypothesis);
            const expectedShown = o.inverted ? !rawTruth : rawTruth;
            if (expectedShown !== ans.shown) {
              ok = false;
              break;
            }
          }
          if (ok) valid.push(li);
        }
        return valid;
      });

      let possibleWorlds = 0;
      for (const w of worlds) {
        let worldPossible = true;
        for (let oIdx = 0; oIdx < caseDef.oracles.length; oIdx++) {
          const fam = FAMILIES[caseDef.oracles[oIdx].familyId];
          const hasMatchingLaw = validLawsPerOracle[oIdx].some(li => fam.laws[li].fn(w));
          if (!hasMatchingLaw) {
            worldPossible = false;
            break;
          }
        }
        if (worldPossible) possibleWorlds++;
      }
      return possibleWorlds;
    };

    const beforeCount = countConsistentWorlds(history);
    const newEntry = { hypothesis: [...hypothesis], answers };
    const afterCount = countConsistentWorlds([...history, newEntry]);
    const bitsGained = beforeCount > 0 && afterCount > 0 ? Math.log2(beforeCount / afterCount) : 0;

    return {
      entry: newEntry,
      beforeCount,
      afterCount,
      bitsGained: Number(bitsGained.toFixed(2))
    };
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

  // Deterministic seeded generator (supports N=3, 4, 5!)
  function generateOracleCase(seed, tier = 2) {
    const N = tier === 1 ? 3 : (tier >= 4 ? 5 : 4);
    const rng = mulberry32(seed + tier * 7919);

    const famPool3 = [
      'cmp_A_B', 'cmp_C_D', 'cmp_A_D', 'cmp_B_C', 'cmp_A_C', 'cmp_B_D',
      'count_ones', 'count_twos', 'parity_sum', 'unique_count_3',
      'sum_AB_CD', 'sum_AD_BC', 'diff_AD', 'diff_BC', 'sum_tier_3', 'sum_mod3'
    ];
    const famPool4 = [
      'cmp_A_B', 'cmp_C_D', 'cmp_A_D', 'cmp_B_C', 'cmp_A_C', 'cmp_B_D',
      'count_ones', 'count_twos', 'count_threes', 'parity_sum', 'even_count',
      'unique_count', 'sum_AB_CD', 'sum_AD_BC', 'diff_AD', 'diff_BC',
      'span_range', 'max_digit', 'min_digit', 'monotonicity',
      'a_parity', 'd_parity', 'sum_mod3', 'sum_tier'
    ];
    const pool = N === 3 ? famPool3 : famPool4;
    const chars = ['britven', 'zhizh', 'max', 'sidorov', 'yepyp', 'pykhtych', 'mark', 'egor'];

    const maxAttempts = 650;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const secret = [
        1 + Math.floor(rng() * N),
        1 + Math.floor(rng() * N),
        1 + Math.floor(rng() * N),
        1 + Math.floor(rng() * N)
      ];

      const shuffled = [...pool].sort(() => rng() - 0.5);
      const selected = [];
      const targetOracles = tier === 1 ? 4 : (tier >= 4 ? 6 : 5);

      for (let i = 0; i < shuffled.length && selected.length < targetOracles; i++) {
        const fid = shuffled[i];
        const fam = FAMILIES[fid];
        const activeIdx = fam.laws.findIndex(l => l.fn(secret));
        if (activeIdx === -1) continue;
        const useKhmurych = (tier === 3 && selected.length === targetOracles - 1) ||
                            (tier >= 4 && selected.length >= targetOracles - 2);
        selected.push({
          character: useKhmurych ? 'khmurych' : chars[(selected.length + attempt) % chars.length],
          inverted: useKhmurych,
          familyId: fid,
          activeLawIdx: activeIdx
        });
      }

      if (selected.length < 4) continue;
      if (isValidUniqueCase(N, selected)) {
        return {
          id: `oracle_${seed}_${tier}`,
          N,
          maxRounds: tier === 1 ? 3 : (tier === 2 ? 4 : 5),
          maxAsk: tier >= 3 ? 2 : 3,
          secret,
          oracles: selected
        };
      }
    }

    // Guaranteed fallback so caller NEVER gets null
    return {
      ...CAMPAIGN[(seed + tier) % CAMPAIGN.length],
      id: `oracle_fb_${seed}_${tier}`
    };
  }

  // 18 HANDCRAFTED CAMPAIGN CONFIGS ACROSS 3 ACTS
  const CAMPAIGN_CONFIGS = [
    // ACT I (N=3, 81 worlds)
    { id: 'o1', act: 1, seed: 101, tier: 1, title: 'Дело 1: Пароль Подвала', character: 'britven', concept: 'Бинарное отсечение', brief: 'Разминка на 81 мир (индексы 1–3). У каждого Оракула активен ровно 1 закон. Найди единственный код.' },
    { id: 'o2', act: 1, seed: 204, tier: 1, title: 'Дело 2: Хлюп Вероятности', character: 'zhizh', concept: 'Фальсификация гипотез', brief: 'Проверяй граничные комбинации так, чтобы один ответ «✕» вычеркнул сразу две трети миров.' },
    { id: 'o3', act: 1, seed: 309, tier: 1, title: 'Дело 3: Остаток по модулю 3', character: 'max', concept: 'Арифметические классы', brief: 'Макс и Жиж ограничивают суммы и разности. Сбалансируй запрос так, чтобы отсечь максимум.' },
    { id: 'o4', act: 1, seed: 412, tier: 1, title: 'Дело 4: Симметрия Крыши', character: 'sidorov', concept: 'Пересечение осей', brief: 'Сидоров падает на роликах, но точно фиксирует повторы и разрывы между параметрами.' },
    { id: 'o5', act: 1, seed: 518, tier: 1, title: 'Дело 5: Тяга Вентиляции', character: 'pykhtych', concept: 'Сравнение пар сумм', brief: 'Пыхтыч храпит в трубах и сравнивает (A+B) с (C+D). Используй матрицу заметок!' },
    { id: 'o6', act: 1, seed: 625, tier: 1, title: 'Дело 6: Экзамен Акта I', character: 'gurych', concept: 'Чистая дедукция (81)', brief: 'Финал первого акта. Все 4 Оракула необходимы — ни один из них не повторяет другого.' },

    // ACT II (N=4, 256 worlds)
    { id: 'o7', act: 2, seed: 715, tier: 2, title: 'Дело 7: Сейф Школы №59', character: 'max', concept: 'Пространство 256 миров', brief: 'Добро пожаловать на 256 комбинаций (индексы 1–4). Используй чётность и независимые оси.' },
    { id: 'o8', act: 2, seed: 822, tier: 2, title: 'Дело 8: Схема Торч-патрона', character: 'britven', concept: 'Линейные сравнения', brief: 'Определи правильную сборку Торч-патрона. Не угадывай — докажи единственность!' },
    { id: 'o9', act: 2, seed: 933, tier: 2, title: 'Дело 9: Коробка Сникерсов', character: 'egor', concept: 'Размах и экстремумы', brief: 'Егор подвозит сникерсы на Ниве, но код скрыт ограничениями на минимум, максимум и разброс.' },
    { id: 'o10', act: 2, seed: 1044, tier: 2, title: 'Дело 10: Двойной Контур', character: 'mark', concept: 'Ортогональные тесты', brief: 'Подбирай гипотезу-зонд так, чтобы сразу несколько Оракулов выдали разные ветви.' },
    { id: 'o11', act: 2, seed: 1155, tier: 2, title: 'Дело 11: Шифр Изоленты', character: 'yepyp', concept: 'Модульная инвариантность', brief: 'Синяя изолента держит реальность, а остатки от деления и чётность сужают 256 миров до 1.' },
    { id: 'o12', act: 2, seed: 1266, tier: 2, title: 'Дело 12: Прорыв Вентиляции', character: 'dj_gurych', concept: 'Оптимальная энтропия', brief: 'Финал Акта II. Сбалансированная 5-оракульная головоломка повышенной плотности.' },

    // ACT III (N=4 & N=5, Khmurych Inversion, maxAsk=2)
    { id: 'o13', act: 3, seed: 1377, tier: 3, title: 'Дело 13: Ветка Хмурыча 00:59', character: 'khmurych', concept: 'Инверсия наблюдателя (NOT)', brief: 'Хмурыч (⚡ ИНВЕРСИЯ) всегда отвечает противоположно истине, а лимит опроса снижен до 2 за ход!' },
    { id: 'o14', act: 3, seed: 1488, tier: 3, title: 'Дело 14: Искажение Эфира', character: 'khmurych', concept: 'Асимметрия каналов', brief: 'Совмещай честных Оракулов и инвертированного Хмурыча, выбирая самые информативные пары.' },
    { id: 'o15', act: 3, seed: 1599, tier: 3, title: 'Дело 15: Архив Кабинета 314', character: 'ramm', concept: 'Жёсткая оптимизация (2 опроса)', brief: 'Калькулятор Рамм на грани взрыва. Каждый лишний вопрос снижает эффективность!' },
    { id: 'o16', act: 3, seed: 1711, tier: 4, title: 'Дело 16: Забытый Подвал (625)', character: 'bigmuk', concept: 'Гипер-матрица 5×5×5×5', brief: 'ХАРДКОР: 5 значений на ось = 625 миров и 6 Оракулов! Двойная инверсия Хмурычей!' },
    { id: 'o17', act: 3, seed: 1822, tier: 4, title: 'Дело 17: Дрожь Бигмука (625)', character: 'bigmuk', concept: 'Сейсмическая дедукция', brief: '625 возможных вселенных, 6 свидетелей, лимит 2 вопроса за ход. Только чистая стратегия.' },
    { id: 'o18', act: 3, seed: 3115, tier: 4, title: 'Дело 18: Абсолютная Атлантида', character: 'dj_gurych', concept: 'Вершина Интеллекта 3115', brief: 'Главный шифр Атлантиды. 625 миров, инверсия реальности и проверка на звание Сверхразума.' }
  ];

  // Build CAMPAIGN lazily/deterministically without referencing CAMPAIGN before definition
  const CAMPAIGN = [];
  for (const cfg of CAMPAIGN_CONFIGS) {
    const gen = generateOracleCase(cfg.seed, cfg.tier);
    CAMPAIGN.push({
      ...gen,
      ...cfg
    });
  }

  const api = {
    DIMENSIONS,
    FAMILIES,
    CAMPAIGN,
    allWorlds,
    findSolutions,
    isValidUniqueCase,
    evaluateProbe,
    generateOracleCase
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.Oracle3115 = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
