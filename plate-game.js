'use strict';

const numberGame = (() => {
  const storageKey = 'archive-hunter-number-game-v1';
  const letters = 'АВЕКМНОРСТУХ';
  const regions = ['30', '77', '78', '93', '99', '116', '123', '150', '196', '777'];
  const maxRolls = 4;
  const maxHolds = 3;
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
  const effects = {
    unusual: { example: ['Х', '3', '4', '3', 'О', 'В'], notes: [440, 587] },
    rare: { example: ['К', '4', '5', '6', 'А', 'Е'], notes: [392, 587, 784] },
    epic: { example: ['М', '5', '5', '5', 'К', 'Т'], notes: [349, 523, 698, 880] },
    legendary: { example: ['А', '7', '7', '7', 'А', 'А'], notes: [262, 392, 523, 659, 1047] },
  };
  const tierOrder = Object.keys(tiers);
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

  function newRun(random = Math.random, capacity = maxRolls, openingPlate) {
    const takeTwo = (pool) => {
      const first = choose(pool, random);
      return [first, choose(pool.filter((id) => id !== first), random)];
    };
    const easy = takeTwo(['even', 'odd', 'low']);
    const middle = takeTwo(['high', 'pair', 'letters']);
    const late = takeTwo(['ends', 'step', 'zero']);
    return {
      deck: [easy[0], middle[0], easy[1], middle[1], ...late],
      round: 0, plate: plateRoll(openingPlate, random), rolls: capacity, capacity,
      reserve: null, score: 0, streak: 0, completed: 0, phase: 'round', result: null,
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

  function topTrophy(ids) {
    return ids.reduce((best, id) => {
      const current = trophies[id];
      return !best || tierOrder.indexOf(current[4]) > tierOrder.indexOf(best[4]) ||
        (current[4] === best[4] && current[2] > best[2]) ? current : best;
    }, null);
  }

  function reservePlate(run) {
    if (!contracts[run.deck[run.round]][3](run.plate)) return run.reserve;
    if (run.reserve && rarityScore(run.reserve) >= rarityScore(run.plate)) return run.reserve;
    return { ...run.plate, held: [] };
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
    const launch = accepted && run.perfectLaunch === true ? 30 : 0;
    const points = base + fuel + combo + rare + launch;
    const completed = run.completed + Number(accepted);
    const creditReward = Number(accepted) + Number(earned.length > 0) +
      Number(run.round + 1 === run.deck.length && completed >= 4);
    return { ...run, reserve: null, score: run.score + points, streak, completed,
      phase: 'result', result: { accepted, base, fuel, combo, rare, launch, points, earned, creditReward } };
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
    const run = validRun(saved.run) ? saved.run : null;
    if (run && (!validPlate(run.reserve) || !contracts[run.deck[run.round]][3](run.reserve))) run.reserve = null;
    return {
      run,
      opening: validPlate(saved.opening) ? saved.opening : sample,
      generator: validPlate(saved.generator) ? saved.generator : plateRoll(),
      record: nonnegative(saved.record),
      credits: nonnegative(saved.credits),
      sound: saved.sound !== false,
      levels: Object.fromEntries(Object.entries(upgrades).map(([id, value]) =>
        [id, Math.min(nonnegative(saved.levels?.[id]), value.costs.length)])),
      garage: Object.fromEntries(Object.keys(trophies).filter((id) => validPlate(saved.garage?.[id]))
        .map((id) => [id, saved.garage[id]])),
    };
  }

  const progress = restore();
  let mode = 'sprint';
  let effectPreview = null;
  let notice = '';
  let cancelSpin = null;
  let soundContext;
  let soundOutput;
  let cancelThrottle;
  let perfectButton;
  const engine = (name) => {
    if (progress.sound && soundContext && soundOutput && typeof raceEngine !== 'undefined') {
      raceEngine.play(soundContext, soundOutput, name);
    }
  };

  function silence() {
    cancelThrottle?.();
    perfectButton = null;
    raceEngine.stop();
    if (soundOutput) soundOutput.gain.setTargetAtTime(0, soundContext.currentTime, .009);
  }

  function exitRace() {
    if (location.hash === '#plates') return;
    cancelSpin?.();
    silence();
  }

  window.addEventListener('hashchange', exitRace);
  window.addEventListener('pagehide', silence);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) silence();
  });
  const scoreText = (score) => new Intl.NumberFormat('ru-RU').format(score);

  function storeGame() {
    try { localStorage.setItem(storageKey, JSON.stringify(progress)); } catch {}
  }

  function unlockAudio() {
    if (!progress.sound) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      if (!soundContext) {
        soundContext = new Audio();
        soundOutput = soundContext.createGain();
        soundOutput.gain.value = .6;
        soundOutput.connect(soundContext.destination);
      }
      soundOutput.gain.setTargetAtTime(.6, soundContext.currentTime, .01);
      if (soundContext.state !== 'running') return soundContext.resume().catch(() => {});
    } catch {}
  }

  function tone(start, frequency, duration, volume, type = 'sine', ending = frequency) {
    const voice = soundContext.createOscillator();
    const envelope = soundContext.createGain();
    voice.type = type;
    voice.frequency.setValueAtTime(frequency, start);
    voice.frequency.exponentialRampToValueAtTime(ending, start + duration);
    envelope.gain.setValueAtTime(.0001, start);
    envelope.gain.exponentialRampToValueAtTime(volume, start + .006);
    envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
    voice.connect(envelope).connect(soundOutput);
    voice.start(start);
    voice.stop(start + duration);
  }

  function canPlay() {
    return progress.sound && soundContext?.state === 'running' && !document.hidden && location.hash === '#plates';
  }

  function playStop(index) {
    if (!canPlay()) return;
    const at = soundContext.currentTime;
    const digit = index >= 1 && index <= 3;
    tone(at, 560 + 95 * index, .042, digit ? .14 : .085, 'triangle', 145 + 25 * index);
    tone(at, 1570 + index * 73, .018, digit ? .07 : .04, 'sine', 580);
  }

  function playReveal(tier) {
    if (!tier || !canPlay()) return;
    const start = soundContext.currentTime + .055;
    const { notes } = effects[tier];
    notes.forEach((note, index) => {
      const at = start + index * .078;
      tone(at, note, .21 + index * .025, .09, 'triangle');
      tone(at, note * 2, .14, .025);
    });
  }

  const paths = {
    back: 'M20 12H4m7-7-7 7 7 7',
    cup: 'M7 4h10v5c0 4-2 7-5 7s-5-3-5-7V4Zm0 2H3c0 4 1 6 5 6m9-6h4c0 4-1 6-5 6m-4 4v4m-4 0h8',
    token: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-9-5 4 5-4 5-4-5Z',
    sound: 'M3 9h4l5-4v14l-5-4H3Zm13 0q3 3 0 6m3-9q6 6 0 12',
    mute: 'M3 9h4l5-4v14l-5-4H3Zm13 1 5 5m0-5-5 5',
    sprint: 'M4 21V4m0 1c6-5 9 4 16-1v10c-7 5-10-4-16 1m5-11v10m6-8v10M4 10c6-5 9 4 16-1',
    generator: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM8 8h.1m3.9 4h.1m3.9 4h.1',
    garage: 'M3 20V8l9-5 9 5v12h-4V10H7v10Zm4-6h10M7 17h10',
    tuning: 'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
    hold: 'M6 10h12q1 0 1 1v8q0 1-1 1H6q-1 0-1-1v-8q0-1 1-1ZM8 10V7a4 4 0 0 1 8 0v3m-4 4v2',
    open: 'M6 10h12q1 0 1 1v8q0 1-1 1H6q-1 0-1-1v-8q0-1 1-1ZM8 10V7a4 4 0 0 1 8-1m-4 8v2',
    go: 'm5 6 6 6-6 6m8-12 6 6-6 6',
  };

  function icon(name) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
  }

  function spinPlan(plate, contract, lastChance) {
    const free = plate.symbols.map((_, slot) => slot).filter((slot) => !plate.held.includes(slot));
    const numbers = [1, 2, 3];
    const initials = [0, 4, 5];
    const preferred = contract === 'letters' ? initials : numbers;
    const final = preferred.filter((slot) => free.includes(slot)).at(-1) ?? free.at(-1);
    const group = numbers.includes(final) ? numbers : initials;
    const [left, right] = group.filter((slot) => slot !== final).map((slot) => plate.symbols[slot]);
    const tension = lastChance || left === right || (group === numbers && Math.abs(left - right) === 1);
    const ordinary = free.filter((slot) => slot !== final);
    const times = new Map(ordinary.map((slot, order) => [slot, 315 + order * 78]));
    const climax = left === right || lastChance;
    const pause = climax ? 1130 : tension ? 710 : 360;
    times.set(final, times.get(ordinary.at(-1)) + pause);
    return { final, times, climax };
  }

  function reelMarkup(from, to, index, spin) {
    const count = spin.final === index ? (spin.climax ? 19 : 13) : 7;
    const strip = [from];
    for (let i = 1; i < count - 1; i++) {
      const pool = alphabet(index).replace(strip.at(-1), '').replace(to, '');
      strip.push(choose(pool, Math.random));
    }
    strip.push(to);
    return `<span class="plate-reel-window" aria-hidden="true"><span class="plate-reel-tape" data-reel="${index}"
      style="--rows:${count};--spin-time:${spin.times.get(index)}ms">
      ${strip.map((character) => `<span>${character}</span>`).join('')}</span></span>`;
  }

  function plateMarkup(plate, buttons = false, spin = null) {
    const characters = plate.symbols.map((character, index) => {
      const held = plate.held.includes(index);
      const kind = index >= 1 && index <= 3 ? 'digit' : 'letter';
      const spinning = spin?.times.has(index);
      const climax = spinning && spin.climax && spin.final === index;
      const style = `plate-character ${kind}${held && buttons ? ' plate-locked' : ''}${spinning ? ' plate-spinning' : ''}${climax ? ' plate-climax' : ''}`;
      const value = spinning ? `<span class="plate-reel-target" aria-hidden="true">${character}</span>${reelMarkup(spin.previous.symbols[index], character, index, spin)}` : character;
      if (!buttons) return `<span class="${style}">${value}</span>`;
      return `<button type="button" class="${style}" data-plate-action="hold" data-slot="${index}" aria-pressed="${held}"
        aria-label="Символ ${index + 1} — ${spinning ? 'вращается' : character}" ${spinning ? 'disabled' : ''}>
        ${value}<span class="plate-latch" aria-hidden="true">${icon(held ? 'hold' : 'open')}</span></button>`;
    }).join('');
    return `<div class="game-plate${buttons ? ' plate-interactive' : ''}" role="group" aria-label="${spin ? 'Прокрутка номера' : `Номер ${formatPlate(plate)}`}">
      <div class="plate-symbols">${characters}</div>
      <div class="plate-region"><strong>${plate.region}</strong><span>RUS <i aria-hidden="true"></i></span>
        ${buttons ? `<button type="button" class="plate-clear" data-plate-action="clear" ${plate.held.length ? '' : 'disabled'}>Снять все</button>` : ''}
      </div>
    </div>`;
  }

  function button(action, label, style = '', disabled = false) {
    return `<button type="button" class="plate-button ${style}" data-plate-action="${action}" ${disabled ? 'disabled' : ''}>${label}</button>`;
  }

  const dropLights = '<span class="plate-beam" aria-hidden="true"></span><span class="plate-flare" aria-hidden="true"></span>';

  function dropTitle(trophy) {
    return `<div class="plate-readout" role="status"><strong>${trophy[0]}</strong> <span>${tiers[trophy[4]]}</span></div>`;
  }

  function plateDisplay(plate, controls, spin, reveal) {
    const top = !spin && topTrophy(rareTypes(plate));
    const show = reveal && top;
    return `<div class="plate-display${top ? ` plate-tier-${top[4]}` : ''}${show ? ` plate-drop plate-drop-${top[4]}` : ''}">
      <div class="plate-frame">${plateMarkup(plate, controls, spin)}${show ? dropLights : ''}</div>
      ${top ? dropTitle(top) : ''}
    </div>`;
  }

  function tabsMarkup() {
    return `<div class="plate-tabs" role="group" aria-label="Разделы игры">${[['sprint', 'Заезд'], ['generator', 'Генератор'], ['garage', 'Гараж'], ['tuning', 'Тюнинг']].map(([id, label]) =>
      `<button type="button" data-plate-action="tab" data-mode="${id}" aria-pressed="${mode === id}">${icon(id)}${label}</button>`).join('')}</div>`;
  }

  function statusCards(run) {
    return `<dl class="plate-telemetry">
      <div><dt>Задание</dt><dd>${run.round + 1}<span> / ${run.deck.length}</span></dd></div>
      <div><dt>Очки</dt><dd>${scoreText(run.score)}</dd></div>
      <div><dt>Серия</dt><dd>${run.streak}</dd></div>
    </dl>`;
  }

  function holdMarkup(plate, message = '') {
    const count = plate.held.length;
    const hint = count ? `Закреплено ${count} из ${maxHolds}` : 'Нажми на символ, чтобы закрепить';
    return `<div class="plate-hold-info" role="status">${message || hint}</div>`;
  }

  function idleMarkup(run) {
    const summary = run ? `<h2>Заезд завершён</h2><dl class="plate-telemetry">
      <div><dt>Очки заезда</dt><dd>${scoreText(run.score)}</dd></div>
      <div><dt>Задания</dt><dd>${run.completed}<span> / ${run.deck.length}</span></dd></div>
      <div><dt>Рекорд</dt><dd>${scoreText(progress.record)}</dd></div>
      </dl>` : `${plateMarkup(progress.opening, true)}${holdMarkup(progress.opening)}`;
    return `<section class="plate-stage plate-intro">
      ${summary}
      ${button('start', `${run ? 'Новый заезд' : 'Начать заезд'} ${icon('go')}`, 'plate-primary')}
      <p class="plate-guide launch-tip">Зажми старт и отпусти на зелёном для +30 за сдачу</p>
      <p class="plate-guide">6 заданий · ${roundCapacity()} ${roundCapacity() === 4 ? 'прокрутки' : 'прокруток'} на каждое</p>
    </section>`;
  }

  function resultMarkup(run) {
    const { result } = run;
    const details = [
      result.fuel && `Прокрутки +${result.fuel}`,
      result.launch && `Старт +${result.launch}`,
      result.combo && `Серия +${result.combo}`,
      result.rare && `Редкость +${result.rare}`,
    ].filter(Boolean);
    return `<section class="plate-stage plate-result">
      <h2>${result.accepted ? 'Номер принят' : 'Задание пропущено'}</h2>
      ${plateMarkup(run.plate)}
      ${result.accepted ? `<div class="plate-score"><p class="plate-prize">+${scoreText(result.points)}</p>${result.creditReward ? `<span>+${result.creditReward} жет.</span>` : ''}${result.newFinds ? '<span>Пополнение гаража</span>' : ''}</div>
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

  function canUseReserve(run) {
    return run.reserve && (!contracts[run.deck[run.round]][3](run.plate) ||
      rarityScore(run.reserve) > rarityScore(run.plate));
  }

  function sprintControls(run, spin) {
    const ready = !spin && contracts[run.deck[run.round]][3](run.plate);
    const status = ready ? 'Номер подходит' : run.rolls === 0 ? 'Прокрутки закончились' : '';
    const hint = spin ? 'Прокрутка…' : [notice, status].filter(Boolean).join(' · ') ||
      (run.rolls && !run.perfectLaunch && !run.plate.held.length ? 'Зажми «Прокрутить» и отпусти на зелёном для +30' : '');
    const fuel = Array.from({ length: run.capacity ?? maxRolls }, (_, i) =>
      `<i class="${i < run.rolls ? 'charged' : ''}" aria-hidden="true"></i>`).join('');
    return `${run.rolls ? holdMarkup(run.plate, hint) : `<p class="plate-guide" role="status">${hint}</p>`}
      <div class="plate-actions">
        <button type="button" class="plate-button plate-roll${!ready ? ' plate-primary' : ''}" data-plate-action="roll" ${!run.rolls || spin ? 'disabled' : ''}>
          Прокрутить <span class="plate-fuel" role="img" aria-label="Осталось прокруток — ${run.rolls}">${fuel}</span>
        </button>
        ${button('bank', 'Сдать номер', ready ? 'plate-primary' : '', !ready)}
      </div>
      ${run.reserve ? `<div class="plate-reserve"><div><small>Запасной номер</small><strong>${formatPlate(run.reserve)}</strong></div>
        ${button('reserve', 'Сдать запасной', '', !canUseReserve(run) || !!spin)}</div>` : ''}
      ${button('skip', 'Пропустить', 'plate-link', !!spin)}`;
  }

  function sprintMarkup(spin, reveal) {
    const run = progress.run;
    if (!run || run.phase === 'finished') return idleMarkup(run);
    if (run.phase === 'result') return statusCards(run) + resultMarkup(run);
    const [title, rule, points] = contracts[run.deck[run.round]];
    return statusCards(run) + `<section class="plate-stage plate-driving">
      <div class="plate-contract"><div><h2>${title}</h2><p>${rule}</p></div><strong>+${points}${run.perfectLaunch ? '<span class="launch-bonus">+30</span>' : ''}</strong></div>
      ${plateDisplay(run.plate, !!run.rolls, spin, reveal)}
      <div class="plate-controls">${sprintControls(run, spin)}</div>
    </section>`;
  }

  function generatorControls(spin) {
    return `${holdMarkup(progress.generator, spin ? 'Прокрутка…' : '')}
      <div class="plate-actions">${button('generate', 'Сгенерировать', 'plate-primary', !!spin)}${button('region', 'Другой регион', '', !!spin)}</div>`;
  }

  function generatorMarkup(spin, reveal) {
    return `<section class="plate-stage plate-driving">
      ${plateDisplay(progress.generator, true, spin, reveal)}
      <div class="plate-controls">${generatorControls(spin)}</div>
    </section>`;
  }

  function previewPlate() {
    return effectPreview ? { symbols: effects[effectPreview].example, region: '777', held: [] } : null;
  }

  function garageMarkup(reveal) {
    const preview = previewPlate();
    const entries = Object.entries(trophies);
    return `<section class="plate-stage plate-garage">
      <div class="plate-contract"><h2>Коллекция</h2><strong>${Object.keys(progress.garage).length} / ${Object.keys(trophies).length}</strong></div>
      <div class="plate-showroom">
        <h3>Эффекты выпадения</h3>
        <div class="plate-effect-buttons">${tierOrder.map((tier) => `<button type="button" class="plate-button plate-tier-${tier}"
          data-plate-action="preview" data-tier="${tier}" aria-pressed="${tier === effectPreview}">${tiers[tier]}</button>`).join('')}</div>
        ${preview ? plateDisplay(preview, false, null, reveal) : ''}
      </div>
      ${tierOrder.map((tier) => {
        const group = entries.filter(([, trophy]) => trophy[4] === tier);
        const collected = group.filter(([id]) => progress.garage[id]).length;
        return `<section class="plate-garage-group plate-tier-${tier}">
          <h3>${tiers[tier]} <small>${collected}/${group.length}</small></h3>
          <ul class="plate-collection">${group.map(([id, [title, example, bonus]]) => {
            const plate = progress.garage[id];
            return `<li${plate ? ' class="plate-collected"' : ''}>
              <strong>${title}</strong><span>${plate ? formatPlate(plate) : example}</span>
              <small>${plate ? 'В гараже' : `+${bonus} очков`}</small></li>`;
          }).join('')}</ul></section>`;
      }).join('')}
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

  function content(spin = null, reveal = false) {
    const body = mode === 'sprint' ? sprintMarkup(spin, reveal) : mode === 'generator' ? generatorMarkup(spin, reveal) :
      mode === 'tuning' ? tuningMarkup() : garageMarkup(reveal);
    return `${tabsMarkup()}<div class="plate-panel">${body}</div>`;
  }

  function soundButton() {
    return `<button type="button" class="plate-sound" data-plate-action="sound" aria-label="Звук" aria-pressed="${progress.sound}">
      ${icon(progress.sound ? 'sound' : 'mute')}</button>`;
  }

  function legendScene() {
    return `<dialog class="legend-scene" aria-labelledby="legend-title">
      <img class="legend-tunnel" alt="" src="legend-tunnel.webp" fetchpriority="low">
      <div class="legend-car">
        <img src="legend-car.webp" width="1774" height="887" alt="" fetchpriority="low">
        <race-weather rear aria-hidden="true"></race-weather>
        <div class="legend-mount"></div>
        <div class="legend-lamps" aria-hidden="true"></div>
      </div>
      <h2 id="legend-title"><span>Легендарный номер</span><strong></strong></h2>
      <form method="dialog"><button class="plate-button plate-primary" autofocus>Продолжить</button></form>
      ${soundButton()}
    </dialog>`;
  }

  function celebrate(root, plate, trophy, audioReady) {
    if (!trophy) return;
    const tier = trophy[4];
    const scene = tier === 'legendary' && root.querySelector('.legend-scene');
    if (scene) {
      scene.querySelector('.legend-mount').innerHTML = plateMarkup(plate);
      scene.querySelector('h2 strong').textContent = trophy[0];
      scene.onkeydown = event => event.stopPropagation();
      scene.onanimationend = event => {
        if (event.animationName !== 'plate-ignite' || !scene.open || !canPlay()) return;
        tone(soundContext.currentTime, 124, .96, .24, 'sine', 38);
        playReveal(tier);
      };
      scene.onclose = () => { if (!scene.open) raceEngine.stop(.12); };
      scene.showModal();
      engine('legend');
    }
    const play = () => {
      if (!root.isConnected || (scene && !scene.open)) return;
      if (scene && canPlay() && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        return;
      }
      playReveal(tier);
    };
    if (audioReady) audioReady.then(play);
    else play();
  }

  function view() {
    return `<section class="plate-arcade" tabindex="-1" aria-label="Номерной заезд">
      <header class="plate-header">
        <a href="#overview" class="plate-exit">${icon('back')} Назад</a>
        <div class="plate-wallet">
          <p>${icon('cup')} <span>Рекорд</span> <strong data-record>${scoreText(progress.record)}</strong></p>
          <p>${icon('token')} <span>Жетоны</span> <strong data-credits>${scoreText(progress.credits)}</strong></p>
          ${soundButton()}
        </div>
      </header>
      <div class="plate-hero">
        <div class="plate-banner" aria-hidden="true">
          <div class="plate-track">
            <img src="night-run.webp" alt="" fetchpriority="high" width="2060" height="763">
            <div class="plate-speed"></div>
            <div class="plate-coupe">
              <img src="night-run.webp" width="2060" height="763" alt="">
              <race-weather></race-weather>
            </div>
          </div>
        </div>
        <h1><b>Номерной</b> <span>заезд<i aria-hidden="true"></i><i aria-hidden="true"></i><i aria-hidden="true"></i></span></h1>
      </div>
      <div class="plate-console">${content()}</div>
      ${legendScene()}
    </section>`;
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

  function playablePlate() {
    if (mode === 'generator') return progress.generator;
    if (mode !== 'sprint') return null;
    const run = progress.run;
    if (!run) return progress.opening;
    return run.phase === 'round' && run.rolls > 0 ? run.plate : null;
  }

  function adjustHolds(root, slot) {
    const plate = playablePlate();
    if (!plate) return;
    const next = slot === null ? { ...plate, held: [] } : toggleHold(plate, slot);
    const limited = next === plate;
    plate.held = next.held;
    const info = root.querySelector('.plate-hold-info');
    info.outerHTML = holdMarkup(plate, limited ? 'Можно закрепить до трёх символов' : '');
    if (limited) return;
    root.querySelector('.plate-clear').disabled = !plate.held.length;
    storeGame();
    const locking = plate.held.includes(slot);
    for (const cell of root.querySelectorAll('button[data-slot]')) {
      const held = plate.held.includes(Number(cell.dataset.slot));
      if (cell.getAttribute('aria-pressed') === String(held)) continue;
      cell.classList.toggle('plate-locked', held);
      cell.setAttribute('aria-pressed', String(held));
      cell.querySelector('.plate-latch').innerHTML = icon(held ? 'hold' : 'open');
    }
    unlockAudio();
    if (canPlay()) tone(soundContext.currentTime, locking ? 560 : 350, .07, .11, 'triangle', locking ? 840 : 210);
    if (slot === null) root.querySelector('[data-slot]:enabled')?.focus({ preventScroll: true });
  }

  function beginThrottle(event) {
    const keyboard = event.type === 'keydown';
    if (keyboard ? event.code !== 'Space' || event.repeat : !event.isPrimary || event.button !== 0) return;
    const button = event.target.closest('button:is([data-plate-action="start"],[data-plate-action="roll"],[data-plate-action="generate"]):enabled');
    if (!button || cancelThrottle) return;
    const root = button.closest('.plate-arcade');
    const stage = button.closest('.plate-stage');
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    let frame, meter, started, previousGreen = false;
    perfectButton = null;
    unlockAudio();

    const inZone = rpm => rpm >= 4800 && rpm <= 6200;
    const animate = () => {
      if (!button.isConnected) return cancel();
      const rpm = raceEngine.revLevel(performance.now() - started);
      const green = inZone(rpm);
      root.throttle = rpm / 8000;
      meter.style.setProperty('--rpm', (root.throttle * 100) + '%');
      meter.classList.toggle('on-target', green);
      meter.querySelector('b').textContent = Math.round(rpm / 50) * 50;
      if (green && !previousGreen && canPlay()) tone(soundContext.currentTime, 1040, .068, .08);
      previousGreen = green;
      frame = requestAnimationFrame(animate);
    };
    const timer = setTimeout(() => {
      if (!button.isConnected || document.hidden) return cancel();
      meter = document.createElement('div');
      meter.className = 'race-tach';
      meter.setAttribute('aria-hidden', 'true');
      meter.innerHTML = '<strong><b></b> об/мин</strong><i></i>';
      const bounds = stage.getBoundingClientRect();
      meter.style.bottom = Math.round(bounds.bottom - button.getBoundingClientRect().top + 5) + 'px';
      stage.append(meter);
      root.classList.add('revving');
      engine('rev');
      started = performance.now();
      animate();
    }, 165);
    const timeout = setTimeout(() => cancel(), 10000);

    const cancel = () => {
      clearTimeout(timer);
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
      listeners.abort();
      if (meter) {
        raceEngine.stop(.075);
        meter.remove();
        root.throttle = 0;
        root.classList.remove('revving');
      }
      cancelThrottle = null;
    };
    cancelThrottle = cancel;
    const release = end => {
      if (keyboard ? end.code !== 'Space' : end.pointerId !== event.pointerId) return;
      if (meter && inZone(raceEngine.revLevel(performance.now() - started))) {
        perfectButton = button;
        setTimeout(() => { if (perfectButton === button) perfectButton = null; }, 450);
      }
      cancel();
    };
    window.addEventListener(keyboard ? 'keyup' : 'pointerup', release, options);
    window.addEventListener('pointercancel', cancel, options);
    window.addEventListener('blur', cancel, options);
    if (keyboard) button.addEventListener('blur', cancel, options);
  }
  document.addEventListener('pointerdown', beginThrottle);
  document.addEventListener('keydown', beginThrottle);

  let longPressTarget;
  function beginHold(event) {
    if (!event.isPrimary || event.button !== 0) return;
    longPressTarget = null;
    const cell = event.target.closest('.plate-character[data-slot]:enabled');
    if (!cell) return;
    const listeners = new AbortController();
    const timer = setTimeout(() => {
      listeners.abort();
      if (!cell.isConnected || cell.disabled) return;
      longPressTarget = cell;
      adjustHolds(cell.closest('.plate-arcade'), Number(cell.dataset.slot));
    }, 350);
    const cancel = () => {
      clearTimeout(timer);
      listeners.abort();
    };
    const options = { signal: listeners.signal };
    window.addEventListener('pointermove', (move) => {
      if (Math.hypot(move.clientX - event.clientX, move.clientY - event.clientY) > 10) cancel();
    }, options);
    for (const name of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(name, cancel, options);
  }

  document.addEventListener('pointerdown', beginHold);

  function paint(root, selector, previous, reveal = false, audioReady) {
    const screen = root.querySelector('.plate-console');
    const focusControl = () => {
      const control = root.querySelector(selector);
      (control && !control.disabled ? control : root).focus({ preventScroll: true });
    };
    root.querySelector('[data-record]').textContent = scoreText(progress.record);
    root.querySelector('[data-credits]').textContent = scoreText(progress.credits);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const run = mode === 'sprint' ? progress.run : null;
    const plate = run?.plate ?? progress.generator;
    if (!previous || reduced) {
      screen.innerHTML = content(null, reveal || !!previous);
      focusControl();
      const result = reveal ? previewPlate() : previous && plate;
      if (result) celebrate(root, result, topTrophy(rareTypes(result)), audioReady);
      return;
    }

    cancelSpin?.();
    const spin = spinPlan(plate, run?.deck[run.round], run?.rolls === 0);
    root.dataset.spinning = '';
    screen.innerHTML = content({ ...spin, previous });
    root.focus({ preventScroll: true });
    const pending = new Set(spin.times.keys());
    const settle = () => {
      const restoreFocus = document.activeElement === root;
      cancelSpin();
      if (!root.isConnected) return;
      screen.querySelector('.game-plate').setAttribute('aria-label', `Номер ${formatPlate(plate)}`);
      screen.querySelector('.plate-controls').innerHTML = run ? sprintControls(run, null) : generatorControls(null);
      const top = topTrophy(rareTypes(plate));
      if (top) {
        const display = screen.querySelector('.plate-display');
        display.classList.add(`plate-tier-${top[4]}`, 'plate-drop', `plate-drop-${top[4]}`);
        display.querySelector('.plate-frame').insertAdjacentHTML('beforeend', dropLights);
        display.insertAdjacentHTML('beforeend', dropTitle(top));
      }
      if (restoreFocus) focusControl();
      celebrate(root, plate, top, audioReady);
    };
    const stop = (index) => {
      if (!root.isConnected) {
        cancelSpin?.();
        return;
      }
      if (!pending.delete(index)) return;
      const cell = screen.querySelector(`[data-reel="${index}"]`).closest('.plate-character');
      cell.classList.remove('plate-spinning', 'plate-climax');
      cell.querySelector('.plate-reel-window').remove();
      if (cell.matches('button')) {
        cell.disabled = false;
        cell.setAttribute('aria-label', `Символ ${index + 1} — ${plate.symbols[index]}`);
      }
      playStop(index);
      if (!pending.size) settle();
      else if (pending.size === 1 && pending.has(spin.final)) {
        root.classList.add('plate-suspense');
        raceEngine.stop(.23);
        if (canPlay()) {
          tone(soundContext.currentTime, 78, .29, .16, 'sine', 48);
          tone(soundContext.currentTime + .13, 118, .22, .095, 'sine', 60);
          if (spin.climax) fallback.push(setTimeout(() => {
            if (!root.isConnected || !canPlay() || !pending.has(spin.final)) return;
            tone(soundContext.currentTime, 97, .36, .2, 'sine', 44);
            tone(soundContext.currentTime + .12, 144, .27, .12, 'sine', 58);
          }, 490));
        }
      }
    };
    const onEnd = (event) => {
      if (event.animationName === 'plate-reel-drop' || event.animationName === 'plate-final') stop(Number(event.target.dataset.reel));
    };
    const fallback = [...spin.times].map(([index, duration]) => setTimeout(() => stop(index), duration + 100));
    root.addEventListener('animationend', onEnd);
    cancelSpin = () => {
      fallback.forEach(clearTimeout);
      root.removeEventListener('animationend', onEnd);
      root.classList.remove('plate-suspense');
      delete root.dataset.spinning;
      cancelSpin = null;
    };
  }

  function action(event) {
    const control = event.target.closest('button[data-plate-action]');
    const root = control?.closest('.plate-arcade');
    if (!root || control.disabled) return;
    const command = control.dataset.plateAction;
    cancelThrottle?.();
    if (command === 'sound') {
      progress.sound = !progress.sound;
      storeGame();
      for (const toggle of root.querySelectorAll('.plate-sound')) {
        toggle.setAttribute('aria-pressed', String(progress.sound));
        toggle.innerHTML = icon(progress.sound ? 'sound' : 'mute');
      }
      if (progress.sound) {
        unlockAudio();
        engine('idle');
      } else silence();
      return;
    }
    if (command === 'hold' || command === 'clear') {
      if (longPressTarget !== control || !event.detail) {
        adjustHolds(root, command === 'hold' ? Number(control.dataset.slot) : null);
      }
      longPressTarget = null;
      return;
    }
    if (Object.hasOwn(root.dataset, 'spinning') && command !== 'tab') return;
    const run = progress.run;
    let previous = null;
    let focus = command;
    let changed = false;
    let reveal = false;
    notice = '';
    if (command === 'tab') {
      cancelSpin?.();
      mode = control.dataset.mode;
    } else if (command === 'start') {
      previous = run?.plate ?? progress.opening;
      progress.run = newRun(Math.random, roundCapacity(), !run && previous.held.length ? previous : undefined);
      progress.opening = { ...sample, held: [] };
      focus = 'roll';
      changed = true;
    } else if (command === 'roll' && run?.phase === 'round' && run.rolls > 0) {
      previous = run.plate;
      run.reserve = reservePlate(run);
      const result = boostedRoll(previous, run.deck[run.round], progress.levels);
      run.plate = result.plate;
      notice = result.boosts.join(' + ');
      run.rolls--;
      if (!run.rolls) focus = contracts[run.deck[run.round]][3](run.plate) ? 'bank' : canUseReserve(run) ? 'reserve' : 'skip';
      changed = true;
    } else if (command === 'bank' || command === 'reserve' || command === 'skip') {
      if (!run || (command === 'reserve' && !canUseReserve(run))) return;
      const submission = command === 'reserve' ? { ...run, plate: run.reserve } : run;
      const result = finishRound(submission, command !== 'skip');
      if (!result) return;
      const newFinds = result.result.earned.filter((id) => !progress.garage[id]);
      result.result.newFinds = newFinds.length;
      result.result.creditReward += newFinds.length;
      progress.run = result;
      progress.credits += result.result.creditReward;
      for (const id of newFinds) progress.garage[id] = { ...submission.plate, held: [] };
      if (result.round + 1 === result.deck.length) progress.record = Math.max(progress.record, result.score);
      focus = 'next';
      changed = true;
    } else if (command === 'next' && run?.phase === 'result') {
      if (run.round + 1 === run.deck.length) {
        run.phase = 'finished';
        focus = 'start';
      } else {
        previous = run.plate;
        run.round++;
        run.perfectLaunch = false;
        run.phase = 'round';
        run.result = null;
        run.capacity = roundCapacity();
        run.rolls = run.capacity;
        run.plate = plateRoll();
        run.reserve = null;
        focus = 'roll';
      }
      changed = true;
    } else if (command === 'generate') {
      previous = progress.generator;
      progress.generator = plateRoll(previous);
      changed = true;
    } else if (command === 'region') {
      const { generator } = progress;
      generator.region = regions[(regions.indexOf(generator.region) + 1) % regions.length];
      changed = true;
    } else if (command === 'upgrade') {
      if (!buyUpgrade(control.dataset.upgrade)) return;
      changed = true;
    } else if (command === 'preview' && mode === 'garage' && Object.hasOwn(tiers, control.dataset.tier)) {
      effectPreview = control.dataset.tier;
      reveal = true;
    } else return;

    const perfect = previous && perfectButton === control;
    perfectButton = null;
    if (perfect && mode === 'sprint') progress.run.perfectLaunch = true;
    const audioReady = unlockAudio();
    if (previous) {
      engine(perfect ? 'boost' : command === 'start' || command === 'next' ? 'launch' : 'pull');
    } else if (command === 'tab') {
      if (mode === 'sprint' || mode === 'generator') engine('idle');
      else raceEngine.stop();
    } else if (command === 'bank' || command === 'reserve') {
      engine('coast');
      if (canPlay()) {
        const at = soundContext.currentTime;
        tone(at, 680, .15, .12, 'triangle', 930);
        tone(at + .09, 1080, .24, .085);
      }
    } else if (command === 'next' || command === 'upgrade') {
      engine(command === 'next' ? 'boost' : 'coast');
    }
    if (changed) storeGame();
    const qualifier = command === 'tab' ? `[data-mode="${mode}"]` :
      command === 'upgrade' ? `[data-upgrade="${control.dataset.upgrade}"]` :
      command === 'preview' ? `[data-tier="${effectPreview}"]` : '';
    paint(root, `[data-plate-action="${focus}"]${qualifier}`, previous, reveal, audioReady);
  }

  return { view, action, plateRoll, newRun, finishRound, toggleHold, boostedRoll };
})();
