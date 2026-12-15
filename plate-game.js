'use strict';

const numberGame = (() => {
  const storageKey = 'archive-hunter-number-game-v1';
  const letters = 'АВЕКМНОРСТУХ';
  const regions = ['30', '77', '78', '93', '99', '116', '123', '150', '196', '777'];
  const maxRolls = 4;
  const maxHolds = 3;
  const reelDuration = 340;
  const reelDelay = 58;
  const digits = '0123456789';
  const sample = { symbols: ['М', '3', '1', '7', 'К', 'Т'], region: '77', held: [] };
  const digitValues = (plate) => plate.symbols.slice(1, 4).map(Number);
  const letterValues = (plate) => [plate.symbols[0], ...plate.symbols.slice(4)];
  const distinct = (values) => new Set(values).size;
  const matchingDigits = (plate) => distinct(digitValues(plate)) <= 2;
  const mirror = (plate) => plate.symbols[1] === plate.symbols[3] && plate.symbols[1] !== plate.symbols[2];
  const staircase = (plate) => {
    const [a, b, c] = digitValues(plate);
    return b - a === 1 && c - b === 1;
  };
  const contracts = {
    even: ['Чётный ряд', 'Хотя бы две из трёх цифр чётные', 120, (plate) => digitValues(plate).filter((value) => value % 2 === 0).length >= 2],
    odd: ['Нечётный ряд', 'Хотя бы две из трёх цифр нечётные', 120, (plate) => digitValues(plate).filter((value) => value % 2 === 1).length >= 2],
    low: ['Низкий код', 'Сумма трёх цифр не больше 10', 140, (plate) => digitValues(plate).reduce((a, b) => a + b) <= 10],
    high: ['Высокий код', 'Сумма трёх цифр не меньше 16', 150, (plate) => digitValues(plate).reduce((a, b) => a + b) >= 16],
    pair: ['Две одинаковые', 'Найди пару одинаковых цифр', 180, matchingDigits],
    letters: ['Буквы в паре', 'Две буквы на номере должны совпасть', 180, (plate) => distinct(letterValues(plate)) <= 2],
    ends: ['Зеркальный код', 'Первая и последняя цифры совпадают, средняя другая', 220, mirror],
    step: ['Шаг вверх', 'Три цифры строго возрастают слева направо', 220, (plate) => {
      const [a, b, c] = digitValues(plate);
      return a < b && b < c;
    }],
    zero: ['Выход на ноль', 'Последняя цифра номера — ноль', 220, (plate) => plate.symbols[3] === '0'],
  };
  const trophies = {
    mirror: ['Зеркало', '343', 90, mirror, 'unusual'],
    round: ['Круглый', '500', 130, (plate) => plate.symbols[2] === '0' && plate.symbols[3] === '0', 'rare'],
    binary: ['Двоичный', '101', 140, (plate) => {
      const code = digitValues(plate);
      return distinct(code) === 2 && code.every((value) => value < 2);
    }, 'rare'],
    stairs: ['Лестница', '456', 160, staircase, 'rare'],
    descent: ['Спуск', '654', 180, (plate) => {
      const [a, b, c] = digitValues(plate);
      return a - b === 1 && b - c === 1;
    }, 'rare'],
    first: ['Первый', '001', 230, (plate) => plate.symbols.slice(1, 4).join('') === '001', 'epic'],
    triple: ['Три цифры', '555', 250, (plate) => distinct(digitValues(plate)) === 1, 'epic'],
    series: ['Три буквы', 'М · ММ', 300, (plate) => distinct(letterValues(plate)) === 1, 'epic'],
    sevens: ['Три семёрки', '777', 360, (plate) => plate.symbols.slice(1, 4).join('') === '777', 'legendary'],
    master: ['Монолит', 'М555ММ', 600, (plate) => distinct(digitValues(plate)) === 1 && distinct(letterValues(plate)) === 1, 'legendary'],
  };
  const tiers = { unusual: 'Необычный', rare: 'Редкий', epic: 'Эпический', legendary: 'Легендарный' };
  const upgrades = {
    luck: { name: 'Чутьё', costs: [3, 5, 8], levels: [20, 35, 50], short: 'Шанс докрутить до задания' },
    rare: { name: 'Магнит редкостей', costs: [4, 6, 9], levels: [15, 25, 40], short: 'Шанс повысить редкость' },
    rolls: { name: 'Запас хода', costs: [5, 9], levels: [1, 2], short: 'Доп. прокрутки со следующего задания' },
  };
  const alphabet = (index) => index >= 1 && index <= 3 ? digits : letters;

  function choose(values, random) {
    return values[Math.floor(random() * values.length)];
  }

  function plateRoll(previous, random = Math.random) {
    const held = previous?.held || [];
    const symbols = Array.from({ length: 6 }, (_, index) => {
      if (held.includes(index)) return previous.symbols[index];
      return choose(alphabet(index), random);
    });
    if (symbols.slice(1, 4).join('') === '000') {
      const index = [1, 2, 3].find((slot) => !held.includes(slot));
      if (index !== undefined) symbols[index] = choose('123456789', random);
    }
    return { symbols, region: previous?.region || choose(regions, random), held };
  }

  function newRun(random = Math.random, capacity = maxRolls) {
    const takeTwo = (pool) => {
      const first = choose(pool, random);
      return [first, choose(pool.filter((id) => id !== first), random)];
    };
    const easy = takeTwo(['even', 'odd', 'low']);
    const middle = takeTwo(['high', 'pair', 'letters']);
    const late = takeTwo(['ends', 'step', 'zero']);
    return {
      deck: [easy[0], middle[0], easy[1], middle[1], ...late],
      round: 0, plate: plateRoll(undefined, random), rolls: capacity, capacity,
      score: 0, streak: 0, completed: 0, phase: 'round', result: null,
    };
  }

  function formatPlate(plate) {
    const value = plate.symbols;
    return `${value[0]}${value.slice(1, 4).join('')}${value.slice(4).join('')} ${plate.region}`;
  }

  function rareTypes(plate) {
    return Object.keys(trophies).filter((id) => trophies[id][3](plate));
  }

  function rarityScore(plate) {
    return rareTypes(plate).reduce((sum, id) => sum + trophies[id][2], 0);
  }

  function oneSymbolVariants(plate) {
    return plate.symbols.flatMap((original, index) => {
      if (plate.held.includes(index)) return [];
      return Array.from(alphabet(index)).filter((value) => value !== original).map((value) => {
        const symbols = [...plate.symbols];
        symbols[index] = value;
        return { ...plate, symbols };
      }).filter((candidate) => digitValues(candidate).some((value) => value !== 0));
    });
  }

  function boostedRoll(previous, contractId, levels, random = Math.random) {
    const matches = contracts[contractId][3];
    let plate = plateRoll(previous, random);
    const boosts = [];
    if (levels.luck && !matches(plate) && random() * 100 < upgrades.luck.levels[levels.luck - 1]) {
      const winners = oneSymbolVariants(plate).filter(matches);
      if (winners.length) {
        plate = choose(winners, random);
        boosts.push(upgrades.luck.name);
      }
    }
    if (levels.rare && random() * 100 < upgrades.rare.levels[levels.rare - 1]) {
      const score = rarityScore(plate);
      const ready = matches(plate);
      const variants = oneSymbolVariants(plate).filter((candidate) => !ready || matches(candidate));
      const lucky = variants.map((candidate) => ({ candidate, score: rarityScore(candidate) }))
        .filter((entry) => entry.score > score);
      if (lucky.length) {
        plate = choose(lucky, random).candidate;
        boosts.push(upgrades.rare.name);
      }
    }
    return { plate, boosts };
  }

  function finishRound(run, accepted) {
    if (run.phase !== 'round') return null;
    const contract = contracts[run.deck[run.round]];
    if (accepted && !contract[3](run.plate)) return null;
    const earned = accepted ? rareTypes(run.plate) : [];
    const streak = accepted ? run.streak + 1 : 0;
    const base = accepted ? contract[2] : 0;
    const fuel = accepted ? run.rolls * 20 : 0;
    const combo = Math.max(0, streak - 1) * 55;
    const rare = earned.reduce((sum, id) => sum + trophies[id][2], 0);
    const points = base + fuel + combo + rare;
    const completed = run.completed + Number(accepted);
    const creditReward = Number(accepted) + Number(earned.length > 0) +
      Number(run.round + 1 === run.deck.length && completed >= 4);
    return { ...run, score: run.score + points, streak, completed,
      phase: 'result', result: { accepted, base, fuel, combo, rare, points, earned, creditReward } };
  }

  function toggleHold(plate, index) {
    if (!Number.isInteger(index) || index < 0 || index >= plate.symbols.length) return plate;
    const held = plate.held;
    if (held.includes(index)) return { ...plate, held: held.filter((value) => value !== index) };
    return held.length < maxHolds ? { ...plate, held: [...held, index] } : plate;
  }

  function validPlate(plate) {
    return plate && Array.isArray(plate.symbols) && plate.symbols.length === 6 &&
      plate.symbols.every((value, index) => typeof value === 'string' && value.length === 1 &&
        alphabet(index).includes(value)) &&
      plate.symbols.slice(1, 4).join('') !== '000' && regions.includes(plate.region) &&
      Array.isArray(plate.held) && plate.held.length <= maxHolds &&
      distinct(plate.held) === plate.held.length &&
      plate.held.every((index) => Number.isInteger(index) && index >= 0 && index < 6);
  }

  function validRun(run) {
    return run && validPlate(run.plate) && Array.isArray(run.deck) && run.deck.length === 6 &&
      run.deck.every((id) => Object.hasOwn(contracts, id)) && Number.isInteger(run.round) &&
      run.round >= 0 && run.round < run.deck.length && ['round', 'result', 'finished'].includes(run.phase) &&
      Number.isInteger(run.capacity ?? maxRolls) && (run.capacity ?? maxRolls) >= maxRolls &&
      (run.capacity ?? maxRolls) <= maxRolls + upgrades.rolls.levels.length &&
      Number.isInteger(run.rolls) && run.rolls >= 0 && run.rolls <= (run.capacity ?? maxRolls) &&
      [run.score, run.streak, run.completed].every((value) => Number.isSafeInteger(value) && value >= 0) &&
      (run.phase !== 'result' || (run.result && Array.isArray(run.result.earned) &&
        run.result.earned.every((id) => Object.hasOwn(trophies, id)) &&
        ['points', 'base', 'fuel', 'combo', 'rare'].every((key) => Number.isSafeInteger(run.result[key]))));
  }

  function restore() {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(storageKey)) || {};
    } catch {
      saved = {};
    }
    const nonnegative = (value) => Number.isSafeInteger(value) && value >= 0 ? value : 0;
    return {
      run: validRun(saved.run) ? saved.run : null,
      record: nonnegative(saved.record),
      credits: nonnegative(saved.credits),
      levels: Object.fromEntries(Object.entries(upgrades).map(([id, value]) =>
        [id, Math.min(nonnegative(saved.levels?.[id]), value.costs.length)])),
      garage: Object.fromEntries(Object.keys(trophies).filter((id) => validPlate(saved.garage?.[id]))
        .map((id) => [id, saved.garage[id]])),
    };
  }

  const progress = restore();
  let mode = 'sprint';
  let generator = plateRoll();
  let notice = '';
  let animationId = 0;
  const scoreText = (score) => new Intl.NumberFormat('ru-RU').format(score);

  function storeGame() {
    try { localStorage.setItem(storageKey, JSON.stringify(progress)); } catch {}
  }

  function reelMarkup(from, to, index) {
    const strip = [from, ...Array.from({ length: 3 }, () => choose(alphabet(index), Math.random)), to];
    return `<span class="plate-reel-window" aria-hidden="true"><span class="plate-reel-tape">
      ${strip.map((character) => `<span>${character}</span>`).join('')}</span></span>`;
  }

  function plateMarkup(plate, buttons = false, previous = null) {
    const characters = plate.symbols.map((character, index) => {
      const held = plate.held.includes(index);
      const kind = index >= 1 && index <= 3 ? 'digit' : 'letter';
      const spinning = previous && !held;
      const className = `plate-character ${kind}${held ? ' plate-locked' : ''}${spinning ? ' plate-spinning' : ''}`;
      if (spinning) return `<span class="${className}" style="--spin-delay:${index * reelDelay}ms;--spin-time:${reelDuration}ms">
        <span class="plate-reel-target">${character}</span>${reelMarkup(previous.symbols[index], character, index)}</span>`;
      if (!buttons || previous) return `<span class="${className}">${character}</span>`;
      return `<button class="${className}" type="button" data-plate-action="hold" data-slot="${index}" aria-pressed="${held}" aria-label="Символ ${index + 1} — ${character}">${character}</button>`;
    }).join('');
    return `<div class="game-plate" role="group" aria-label="${previous ? 'Прокрутка номера' : `Номер ${formatPlate(plate)}`}">
      <div class="plate-symbols">${characters}</div>
      <div class="plate-region"><strong>${plate.region}</strong><span>RUS <i aria-hidden="true"></i></span></div>
    </div>`;
  }

  function button(action, label, style = '', disabled = false) {
    return `<button type="button" class="plate-button ${style}" data-plate-action="${action}" ${disabled ? 'disabled' : ''}>${label}</button>`;
  }

  function tabsMarkup() {
    return `<div class="plate-tabs" aria-label="Разделы игры">${[['sprint', 'Заезд'], ['generator', 'Генератор'], ['garage', 'Гараж'], ['tuning', 'Тюнинг']].map(([id, label]) =>
      `<button type="button" data-plate-action="tab" data-mode="${id}" aria-pressed="${mode === id}">${label}</button>`).join('')}</div>`;
  }

  function statusCards(run) {
    return `<dl class="plate-telemetry">
      <div><dt>Задание</dt><dd>${run.round + 1}<span> /${run.deck.length}</span></dd></div>
      <div><dt>Очки</dt><dd>${scoreText(run.score)}</dd></div>
      <div><dt>Серия</dt><dd>${run.streak}<span> подряд</span></dd></div>
    </dl>`;
  }

  function idleMarkup(run) {
    const summary = run ? `<dl class="plate-telemetry plate-total">
      <div><dt>Очки заезда</dt><dd>${scoreText(run.score)}</dd></div>
      <div><dt>Задания</dt><dd>${run.completed}<span> /${run.deck.length}</span></dd></div>
      <div><dt>Рекорд</dt><dd>${scoreText(progress.record)}</dd></div>
      </dl>` : '<p class="plate-guide">6 заданий. Удерживай до 3 символов и собирай номер.</p>';
    return `<section class="plate-stage plate-intro">
      ${run ? '<h2>Заезд завершён</h2>' : plateMarkup(sample)}
      ${summary}
      <div class="plate-actions">${button('start', run ? 'Новый заезд' : 'Начать заезд', 'plate-primary')}</div>
    </section>`;
  }

  function resultMarkup(run) {
    const { result } = run;
    const details = [
      result.fuel && `Прокрутки +${result.fuel}`,
      result.combo && `Серия +${result.combo}`,
      result.rare && `Редкость +${result.rare}`,
    ].filter(Boolean);
    return `<section class="plate-stage plate-result">
      <h2>${result.accepted ? 'Номер принят' : 'Задание пропущено'}</h2>
      ${plateMarkup(run.plate)}
      ${result.accepted ? `<div class="plate-score"><p class="plate-prize">+${scoreText(result.points)}</p>${result.creditReward ? `<span>+${result.creditReward} жет.</span>` : ''}</div>
        ${details.length ? `<p class="plate-guide">${details.join(' · ')}</p>` : ''}` :
        result.creditReward ? `<p class="plate-guide">Бонус за заезд +${result.creditReward} жет.</p>` : ''}
      ${trophyBadges(result.earned)}
      <div class="plate-actions">${button('next', run.round + 1 === run.deck.length ? 'Итоги заезда' : 'Следующее задание', 'plate-primary')}</div>
    </section>`;
  }

  function trophyBadges(ids) {
    return ids.length ? `<div class="plate-medals" aria-label="Редкости">${ids.map((id) => {
      const [label, , , , tier] = trophies[id];
      return `<span class="plate-rarity plate-tier-${tier}">${label}</span>`;
    }).join('')}</div>` : '';
  }

  function sprintMarkup(previous) {
    const run = progress.run;
    if (!run || run.phase === 'finished') return idleMarkup(run);
    if (run.phase === 'result') return statusCards(run) + resultMarkup(run);
    const [title, rule, points, matches] = contracts[run.deck[run.round]];
    const ready = !previous && matches(run.plate);
    const rare = previous ? [] : rareTypes(run.plate);
    const status = previous ? 'Прокрутка…' : ready ? 'Номер подходит' : run.rolls === 0 ? 'Прокрутки закончились' : '';
    return statusCards(run) + `<section class="plate-stage${ready ? ' plate-ready' : ''}">
      <div class="plate-contract"><div><h2>${title}</h2><p>${rule}</p></div><strong>+${points}</strong></div>
      ${plateMarkup(run.plate, !!run.rolls, previous)}
      ${trophyBadges(rare)}
      <div class="plate-stage-footer"><p class="plate-guide" role="status">${previous ? status : [notice, status].filter(Boolean).join(' · ')}</p><small>${run.plate.held.length}/${maxHolds} удержано</small></div>
      <div class="plate-actions">
        ${button('roll', 'Прокрутить', 'plate-secondary', run.rolls === 0 || !!previous)}<span class="plate-fuel" role="img" aria-label="Осталось прокруток — ${run.rolls}">${Array.from({ length: run.capacity ?? maxRolls }, (_, i) => `<i class="${i < run.rolls ? 'charged' : ''}" aria-hidden="true"></i>`).join('')}</span>
        ${button('bank', 'Сдать номер', 'plate-primary', !ready)}
        ${button('skip', 'Пропустить', 'plate-link', !!previous)}
      </div>
    </section>`;
  }

  function generatorMarkup(previous) {
    return `<section class="plate-stage plate-intro">
      ${plateMarkup(generator, true, previous)}
      ${previous ? '' : trophyBadges(rareTypes(generator))}
      <div class="plate-stage-footer"><p class="plate-guide" role="status">${previous ? 'Прокрутка…' : notice}</p><small>${generator.held.length}/${maxHolds} удержано</small></div>
      <div class="plate-actions">${button('generate', 'Сгенерировать', 'plate-primary', !!previous)}${button('region', 'Другой регион', 'plate-secondary', !!previous)}</div>
    </section>`;
  }

  function garageMarkup() {
    return `<section class="plate-stage plate-garage">
      <div class="plate-contract"><h2>Коллекция</h2><strong>${Object.keys(progress.garage).length} / ${Object.keys(trophies).length}</strong></div>
      <ul class="plate-collection">${Object.entries(trophies).map(([id, [title, example, bonus, , tier]]) => {
        const plate = progress.garage[id];
        return `<li class="plate-tier-${tier}${plate ? ' plate-collected' : ''}">
          <strong>${title}</strong><span>${plate ? formatPlate(plate) : example}</span>
          <small>${tiers[tier]} · ${plate ? 'В гараже' : `+${bonus}`}</small></li>`;
      }).join('')}</ul>
    </section>`;
  }

  function tuningMarkup() {
    return `<section class="plate-stage plate-tuning">
      <div class="plate-contract"><h2>Тюнинг</h2><strong>${scoreText(progress.credits)} жет.</strong></div>
      <ul class="plate-upgrades">${Object.entries(upgrades).map(([id, upgrade]) => {
        const level = progress.levels[id];
        const maxed = level === upgrade.levels.length;
        const unit = id === 'rolls' ? '' : '%';
        const now = upgrade.levels[level - 1] || 0;
        const next = upgrade.levels[level];
        const cost = upgrade.costs[level];
        return `<li><div><h3>${upgrade.name}</h3><p>${upgrade.short}</p>
          <strong>${now}${unit}${maxed ? '' : ` → ${next}${unit}`}</strong></div>
          <button type="button" class="plate-button" data-plate-action="upgrade" data-upgrade="${id}" aria-label="${maxed ? `${upgrade.name}: максимум` : `Улучшить «${upgrade.name}» за ${cost} жетонов`}" ${maxed || progress.credits < cost ? 'disabled' : ''}>${maxed ? 'Макс.' : `${cost} жет.`}</button></li>`;
      }).join('')}</ul>
      <p class="plate-guide" role="status">${notice || 'Жетоны выдаются за сданные номера.'}</p>
    </section>`;
  }

  function content(previous = null) {
    const body = mode === 'sprint' ? sprintMarkup(previous) : mode === 'generator' ? generatorMarkup(previous) :
      mode === 'tuning' ? tuningMarkup() : garageMarkup();
    return `<header class="plate-header"><h1>Номерной заезд</h1><div class="plate-wallet">
      <p>Рекорд <strong>${scoreText(progress.record)}</strong></p><p>Жетоны <strong>${scoreText(progress.credits)}</strong></p></div></header>${tabsMarkup()}${body}`;
  }

  function view() {
    return `<section class="plate-arcade" tabindex="-1" aria-label="Номерной заезд">${content()}</section>`;
  }

  function buyUpgrade(id) {
    if (!Object.hasOwn(upgrades, id)) return false;
    const upgrade = upgrades[id];
    const level = progress.levels[id];
    const cost = upgrade.costs[level];
    if (cost === undefined || progress.credits < cost) return false;
    progress.credits -= cost;
    progress.levels[id]++;
    notice = `${upgrade.name} · уровень ${level + 1}`;
    return true;
  }

  function roundCapacity() {
    return maxRolls + (upgrades.rolls.levels[progress.levels.rolls - 1] || 0);
  }

  function paint(root, selector, previous) {
    const focusControl = () => {
      const control = root.querySelector(selector);
      (control && !control.disabled ? control : root).focus({ preventScroll: true });
    };
    if (!previous || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      root.innerHTML = content();
      focusControl();
      return;
    }

    const marker = String(++animationId);
    root.dataset.spinning = marker;
    root.innerHTML = content(previous);
    root.focus({ preventScroll: true });
    const last = previous.symbols.map((_, index) => index).filter((index) => !previous.held.includes(index)).at(-1);
    setTimeout(() => {
      if (!root.isConnected || root.dataset.spinning !== marker) return;
      delete root.dataset.spinning;
      const restoreFocus = document.activeElement === root || root.contains(document.activeElement);
      root.innerHTML = content();
      if (restoreFocus) focusControl();
    }, reelDuration + last * reelDelay + 24);
  }

  function action(event) {
    const control = event.target.closest('button[data-plate-action]');
    const root = control?.closest('.plate-arcade');
    if (!root || control.disabled) return;
    const command = control.dataset.plateAction;
    if (root.dataset.spinning && command !== 'tab') return;
    const run = progress.run;
    let previous = null;
    let focus = command;
    let changed = false;
    notice = '';
    if (command === 'tab') {
      delete root.dataset.spinning;
      mode = control.dataset.mode;
    } else if (command === 'start') {
      progress.run = newRun(Math.random, roundCapacity());
      focus = 'roll';
      changed = true;
    } else if (command === 'hold') {
      const plate = mode === 'generator' ? generator : run?.phase === 'round' && run.rolls > 0 ? run.plate : null;
      if (!plate) return;
      const next = toggleHold(plate, Number(control.dataset.slot));
      if (next === plate) notice = 'Можно удержать три символа';
      if (mode === 'generator') generator = next;
      else { run.plate = next; changed = true; }
    } else if (command === 'roll' && run?.phase === 'round' && run.rolls > 0) {
      previous = run.plate;
      const result = boostedRoll(previous, run.deck[run.round], progress.levels);
      run.plate = result.plate;
      notice = result.boosts.join(' + ');
      run.rolls--;
      if (!run.rolls) focus = contracts[run.deck[run.round]][3](run.plate) ? 'bank' : 'skip';
      changed = true;
    } else if (command === 'bank' || command === 'skip') {
      const result = run && finishRound(run, command === 'bank');
      if (!result) return;
      progress.run = result;
      progress.credits += result.result.creditReward;
      for (const id of result.result.earned) progress.garage[id] ||= { ...run.plate, held: [] };
      if (result.round + 1 === result.deck.length) progress.record = Math.max(progress.record, result.score);
      focus = 'next';
      changed = true;
    } else if (command === 'next' && run?.phase === 'result') {
      if (run.round + 1 === run.deck.length) {
        run.phase = 'finished';
        focus = 'start';
      } else {
        run.round++;
        run.phase = 'round';
        run.result = null;
        run.capacity = roundCapacity();
        run.rolls = run.capacity;
        run.plate = plateRoll();
        focus = 'roll';
      }
      changed = true;
    } else if (command === 'generate') {
      previous = generator;
      generator = plateRoll(generator);
    } else if (command === 'region') {
      generator = { ...generator, region: regions[(regions.indexOf(generator.region) + 1) % regions.length] };
    } else if (command === 'upgrade') {
      if (!buyUpgrade(control.dataset.upgrade)) return;
      changed = true;
    } else return;

    if (changed) storeGame();
    const qualifier = command === 'hold' ? `[data-slot="${control.dataset.slot}"]` :
      command === 'tab' ? `[data-mode="${mode}"]` :
      command === 'upgrade' ? `[data-upgrade="${control.dataset.upgrade}"]` : '';
    paint(root, `[data-plate-action="${focus}"]${qualifier}`, previous);
  }

  return { view, action, plateRoll, newRun, finishRound, toggleHold, boostedRoll };
})();
