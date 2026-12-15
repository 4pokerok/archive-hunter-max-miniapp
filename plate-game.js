'use strict';

const numberGame = (() => {
  const storageKey = 'archive-hunter-number-game-v1';
  const letters = 'АВЕКМНОРСТУХ';
  const regions = ['30', '77', '78', '93', '99', '116', '123', '150', '196', '777'];
  const maxRolls = 4;
  const maxHolds = 3;
  const reelDuration = 360;
  const reelDelay = 68;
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
    const points = base + fuel + combo + rare;
    const completed = run.completed + Number(accepted);
    const creditReward = Number(accepted) + Number(earned.length > 0) +
      Number(run.round + 1 === run.deck.length && completed >= 4);
    return { ...run, reserve: null, score: run.score + points, streak, completed,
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
    const run = validRun(saved.run) ? saved.run : null;
    if (run && (!validPlate(run.reserve) || !contracts[run.deck[run.round]][3](run.reserve))) run.reserve = null;
    return {
      run,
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
  let generator = plateRoll();
  let effectPreview = null;
  let notice = '';
  let cancelSpin = null;
  let soundContext;
  let soundOutput;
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
    return progress.sound && soundContext?.state === 'running' && !document.hidden;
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

  function reelMarkup(from, to, index) {
    const strip = [from, ...Array.from({ length: 4 }, () => choose(alphabet(index), Math.random)), to];
    return `<span class="plate-reel-window" aria-hidden="true"><span class="plate-reel-tape" data-reel="${index}">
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

  function plateDisplay(plate, controls, previous, reveal) {
    const top = !previous && topTrophy(rareTypes(plate));
    const tier = top?.[4];
    const decoration = reveal && tier ? '<span class="plate-beam" aria-hidden="true"></span><span class="plate-flare" aria-hidden="true"></span>' : '';
    return `<div class="plate-display${tier ? ` plate-tier-${tier}` : ''}${decoration ? ` plate-drop plate-drop-${tier}` : ''}">
      <div class="plate-frame">${plateMarkup(plate, controls, previous)}${decoration}</div>
      <div class="plate-readout" role="status">${previous ? 'Прокрутка…' :
        top ? `<strong>${top[0]}</strong> <span>${tiers[tier]}</span>` : ''}</div>
    </div>`;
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

  function sprintMarkup(previous, reveal) {
    const run = progress.run;
    if (!run || run.phase === 'finished') return idleMarkup(run);
    if (run.phase === 'result') return statusCards(run) + resultMarkup(run);
    const [title, rule, points, matches] = contracts[run.deck[run.round]];
    const ready = !previous && matches(run.plate);
    const reserve = canUseReserve(run);
    const status = ready ? 'Номер подходит' : run.rolls === 0 ? 'Прокрутки закончились' : '';
    return statusCards(run) + `<section class="plate-stage plate-driving${ready ? ' plate-ready' : ''}">
      <div class="plate-contract"><div><h2>${title}</h2><p>${rule}</p></div><strong>+${points}</strong></div>
      ${plateDisplay(run.plate, !!run.rolls, previous, reveal)}
      <div class="plate-stage-footer"><p class="plate-guide" role="status">${previous ? '' : [notice, status].filter(Boolean).join(' · ')}</p><small>${run.plate.held.length}/${maxHolds} удержано</small></div>
      <div class="plate-actions">
        <button type="button" class="plate-button plate-roll" data-plate-action="roll" ${run.rolls === 0 || previous ? 'disabled' : ''}>
          Прокрутить <span class="plate-fuel" role="img" aria-label="Осталось прокруток — ${run.rolls}">${Array.from({ length: run.capacity ?? maxRolls }, (_, i) => `<i class="${i < run.rolls ? 'charged' : ''}" aria-hidden="true"></i>`).join('')}</span>
        </button>
        ${button('bank', 'Сдать номер', 'plate-primary', !ready)}
        ${button('skip', 'Пропустить', 'plate-link', !!previous)}
      </div>
      ${run.reserve ? `<div class="plate-reserve"><div><small>Запасной номер</small><strong>${formatPlate(run.reserve)}</strong></div>
        ${button('reserve', 'Сдать запасной', 'plate-secondary', !reserve || !!previous)}</div>` : ''}
    </section>`;
  }

  function generatorMarkup(previous, reveal) {
    return `<section class="plate-stage plate-driving">
      ${plateDisplay(generator, true, previous, reveal)}
      <div class="plate-stage-footer"><p class="plate-guide" role="status">${notice}</p><small>${generator.held.length}/${maxHolds} удержано</small></div>
      <div class="plate-actions">${button('generate', 'Сгенерировать', 'plate-primary', !!previous)}${button('region', 'Другой регион', 'plate-secondary', !!previous)}</div>
    </section>`;
  }

  function garageMarkup(reveal) {
    const preview = effectPreview ? { symbols: effects[effectPreview].example, region: '777', held: [] } : null;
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

  function content(previous = null, reveal = false) {
    const body = mode === 'sprint' ? sprintMarkup(previous, reveal) : mode === 'generator' ? generatorMarkup(previous, reveal) :
      mode === 'tuning' ? tuningMarkup() : garageMarkup(reveal);
    return `<header class="plate-header"><h1>Номерной заезд</h1><div class="plate-wallet">
      <p>Рекорд <strong>${scoreText(progress.record)}</strong></p><p>Жетоны <strong>${scoreText(progress.credits)}</strong></p>
      <button type="button" class="plate-sound" data-plate-action="sound" aria-pressed="${progress.sound}">Звук</button>
      </div></header>${tabsMarkup()}${body}`;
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

  function paint(root, selector, previous, reveal = false) {
    const focusControl = () => {
      const control = root.querySelector(selector);
      (control && !control.disabled ? control : root).focus({ preventScroll: true });
    };
    if (!previous) {
      root.innerHTML = content(null, reveal);
      focusControl();
      return;
    }

    cancelSpin?.();
    root.dataset.spinning = '';
    root.innerHTML = content(previous);
    if (root.contains(document.activeElement) || document.activeElement === document.body) root.focus({ preventScroll: true });
    const pending = new Set([...root.querySelectorAll('[data-reel]')].map((reel) => Number(reel.dataset.reel)));
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const settle = () => {
      cancelSpin?.();
      if (!root.isConnected) return;
      const restoreFocus = document.activeElement === root || root.contains(document.activeElement);
      const soundFocused = document.activeElement === root.querySelector('[data-plate-action="sound"]');
      const plate = mode === 'generator' ? generator : progress.run.plate;
      root.innerHTML = content(null, true);
      playReveal(topTrophy(rareTypes(plate))?.[4]);
      if (soundFocused) root.querySelector('[data-plate-action="sound"]').focus({ preventScroll: true });
      else if (restoreFocus) focusControl();
    };
    const stop = (index) => {
      if (!root.isConnected || !pending.delete(index)) return;
      root.querySelector(`[data-reel="${index}"]`)?.closest('.plate-character').classList.add('plate-reel-stopped');
      playStop(index);
      if (!pending.size) settle();
    };
    const onEnd = (event) => {
      if (event.animationName === 'plate-reel-drop') stop(Number(event.target.dataset.reel));
    };
    const fallback = [...pending].map((index) => setTimeout(() => stop(index),
      (reduced ? 1 : reelDuration) + index * reelDelay + 105));
    const guard = setTimeout(settle, reelDuration + reelDelay * 5 + 160);
    root.addEventListener('animationend', onEnd);
    cancelSpin = () => {
      fallback.forEach(clearTimeout);
      clearTimeout(guard);
      root.removeEventListener('animationend', onEnd);
      delete root.dataset.spinning;
      cancelSpin = null;
    };
  }

  function action(event) {
    const control = event.target.closest('button[data-plate-action]');
    const root = control?.closest('.plate-arcade');
    if (!root || control.disabled) return;
    const command = control.dataset.plateAction;
    if (command === 'sound') {
      progress.sound = !progress.sound;
      storeGame();
      control.setAttribute('aria-pressed', String(progress.sound));
      unlockAudio();
      soundOutput?.gain.setTargetAtTime(progress.sound ? .6 : 0, soundContext.currentTime, .02);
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
      previous = run?.plate ?? sample;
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
      previous = generator;
      generator = plateRoll(generator);
    } else if (command === 'region') {
      generator = { ...generator, region: regions[(regions.indexOf(generator.region) + 1) % regions.length] };
    } else if (command === 'upgrade') {
      if (!buyUpgrade(control.dataset.upgrade)) return;
      changed = true;
    } else if (command === 'preview' && mode === 'garage' && Object.hasOwn(tiers, control.dataset.tier)) {
      effectPreview = control.dataset.tier;
      reveal = true;
    } else return;

    const audioReady = previous || reveal ? unlockAudio() : undefined;
    if (changed) storeGame();
    const qualifier = command === 'hold' ? `[data-slot="${control.dataset.slot}"]` :
      command === 'tab' ? `[data-mode="${mode}"]` :
      command === 'upgrade' ? `[data-upgrade="${control.dataset.upgrade}"]` :
      command === 'preview' ? `[data-tier="${effectPreview}"]` : '';
    paint(root, `[data-plate-action="${focus}"]${qualifier}`, previous, reveal);
    if (reveal) {
      const effect = root.querySelector('.plate-drop');
      const tier = effectPreview;
      if (audioReady) audioReady.then(() => { if (effect?.isConnected) playReveal(tier); });
      else playReveal(tier);
    }
  }

  return { view, action, plateRoll, newRun, finishRound, toggleHold, boostedRoll };
})();
