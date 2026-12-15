'use strict';

const numberGame = (() => {
  const storageKey = 'archive-hunter-number-game-v1';
  const letters = 'АВЕКМНОРСТУХ';
  const regions = ['30', '77', '78', '93', '99', '116', '123', '150', '196', '777'];
  const maxRolls = 4;
  const maxHolds = 3;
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
    mirror: ['Зеркало', '343', 90, mirror],
    round: ['Круглый номер', '500', 130, (plate) => plate.symbols[2] === '0' && plate.symbols[3] === '0'],
    stairs: ['Лестница', '456', 160, staircase],
    triple: ['Три цифры', '777', 250, (plate) => distinct(digitValues(plate)) === 1],
    series: ['Три буквы', 'М · ММ', 300, (plate) => distinct(letterValues(plate)) === 1],
  };

  function choose(values, random) {
    return values[Math.floor(random() * values.length)];
  }

  function plateRoll(previous, random = Math.random) {
    const held = previous?.held || [];
    const symbols = Array.from({ length: 6 }, (_, index) => {
      if (held.includes(index)) return previous.symbols[index];
      return choose(index >= 1 && index <= 3 ? '0123456789' : letters, random);
    });
    if (symbols.slice(1, 4).join('') === '000') {
      const index = [1, 2, 3].find((slot) => !held.includes(slot));
      if (index !== undefined) symbols[index] = choose('123456789', random);
    }
    return { symbols, region: previous?.region || choose(regions, random), held };
  }

  function newRun(random = Math.random) {
    const takeTwo = (pool) => {
      const first = choose(pool, random);
      return [first, choose(pool.filter((id) => id !== first), random)];
    };
    const easy = takeTwo(['even', 'odd', 'low']);
    const middle = takeTwo(['high', 'pair', 'letters']);
    const late = takeTwo(['ends', 'step', 'zero']);
    return {
      deck: [easy[0], middle[0], easy[1], middle[1], ...late],
      round: 0, plate: plateRoll(undefined, random), rolls: maxRolls,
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
    return { ...run, score: run.score + points, streak, completed: run.completed + Number(accepted),
      phase: 'result', result: { accepted, base, fuel, combo, rare, points, earned } };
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
        (index >= 1 && index <= 3 ? '0123456789' : letters).includes(value)) &&
      plate.symbols.slice(1, 4).join('') !== '000' && regions.includes(plate.region) &&
      Array.isArray(plate.held) && plate.held.length <= maxHolds &&
      distinct(plate.held) === plate.held.length &&
      plate.held.every((index) => Number.isInteger(index) && index >= 0 && index < 6);
  }

  function validRun(run) {
    return run && validPlate(run.plate) && Array.isArray(run.deck) && run.deck.length === 6 &&
      run.deck.every((id) => Object.hasOwn(contracts, id)) && Number.isInteger(run.round) &&
      run.round >= 0 && run.round < run.deck.length && ['round', 'result', 'finished'].includes(run.phase) &&
      Number.isInteger(run.rolls) && run.rolls >= 0 && run.rolls <= maxRolls &&
      [run.score, run.streak, run.completed].every((value) => Number.isSafeInteger(value) && value >= 0) &&
      (run.phase !== 'result' || (run.result && Array.isArray(run.result.earned) &&
        run.result.earned.every((id) => Object.hasOwn(trophies, id)) &&
        ['points', 'base', 'fuel', 'combo', 'rare'].every((key) => Number.isSafeInteger(run.result[key]))));
  }

  function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey)) || {};
      return {
        run: validRun(saved.run) ? saved.run : null,
        record: Number.isSafeInteger(saved.record) && saved.record >= 0 ? saved.record : 0,
        garage: Object.fromEntries(Object.keys(trophies).filter((id) => validPlate(saved.garage?.[id]))
          .map((id) => [id, saved.garage[id]])),
      };
    } catch {
      return { run: null, record: 0, garage: {} };
    }
  }

  const progress = restore();
  let mode = 'sprint';
  let generator = plateRoll();
  let notice = '';
  const scoreText = (score) => new Intl.NumberFormat('ru-RU').format(score);

  function storeGame() {
    try { localStorage.setItem(storageKey, JSON.stringify(progress)); } catch {}
  }

  function plateMarkup(plate, buttons = false, animate = false) {
    const characters = plate.symbols.map((character, index) => {
      const held = plate.held.includes(index);
      const kind = index >= 1 && index <= 3 ? 'digit' : 'letter';
      const className = `plate-character ${kind}${animate && !held ? ' plate-flip' : ''}`;
      if (!buttons) return `<span class="${className}">${character}</span>`;
      return `<button class="${className}" type="button" data-plate-action="hold" data-slot="${index}" aria-pressed="${held}" aria-label="Символ ${index + 1} — ${character}">${character}</button>`;
    }).join('');
    return `<div class="game-plate" role="group" aria-label="Номер ${formatPlate(plate)}">
      <div class="plate-symbols">${characters}</div>
      <div class="plate-region"><strong>${plate.region}</strong><span>RUS <i aria-hidden="true"></i></span></div>
    </div>`;
  }

  function button(action, label, style = '', disabled = false) {
    return `<button type="button" class="plate-button ${style}" data-plate-action="${action}" ${disabled ? 'disabled' : ''}>${label}</button>`;
  }

  function tabsMarkup() {
    return `<div class="plate-tabs" aria-label="Разделы игры">${[['sprint', 'Заезд'], ['generator', 'Генератор'], ['garage', 'Гараж']].map(([id, label]) =>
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
      </dl>` : `<p class="plate-guide">Шесть заданий за заезд. Крути номер и фиксируй до трёх символов. Сдавай подходящие номера, чтобы собрать серию.</p>`;
    return `<section class="plate-stage plate-intro">
      ${run ? '<h2>Заезд завершён</h2>' : plateMarkup(sample)}
      ${summary}
      <div class="plate-actions">${button('start', run ? 'Новый заезд' : 'Начать заезд', 'plate-primary')}</div>
    </section>`;
  }

  function resultMarkup(run) {
    const { result } = run;
    const details = [
      result.base && `+${result.base} за задание`,
      result.fuel && `+${result.fuel} за оставшиеся прокрутки`,
      result.combo && `+${result.combo} за серию`,
      result.rare && `+${result.rare} за редкость`,
    ].filter(Boolean);
    return `<section class="plate-stage plate-result">
      <h2>${result.accepted ? 'Номер принят' : 'Задание пропущено'}</h2>
      ${plateMarkup(run.plate)}
      ${result.accepted ? `<p class="plate-prize">+${scoreText(result.points)}</p><p class="plate-guide">${details.join(' · ')}</p>` : ''}
      ${result.earned.length ? `<p class="plate-medals">${result.earned.map((id) => trophies[id][0]).join(' · ')}</p>` : ''}
      <div class="plate-actions">${button('next', run.round + 1 === run.deck.length ? 'Итоги заезда' : 'Следующее задание', 'plate-primary')}</div>
    </section>`;
  }

  function sprintMarkup(animate) {
    const run = progress.run;
    if (!run || run.phase === 'finished') return idleMarkup(run);
    if (run.phase === 'result') return statusCards(run) + resultMarkup(run);
    const [title, rule, points, matches] = contracts[run.deck[run.round]];
    const ready = matches(run.plate);
    const rare = rareTypes(run.plate).map((id) => trophies[id][0]).join(' · ');
    const status = ready ? 'Подходит под задание' : run.rolls === 0 ? 'Прокрутки закончились' : 'Нажимай на символы, чтобы их удержать';
    return statusCards(run) + `<section class="plate-stage${ready ? ' plate-ready' : ''}">
      <div class="plate-contract"><div><h2>${title}</h2><p>${rule}</p></div><strong>+${points}</strong></div>
      ${plateMarkup(run.plate, !!run.rolls, animate)}
      ${rare ? `<p class="plate-medals">${rare}</p>` : ''}
      <div class="plate-stage-footer"><p class="plate-guide" role="status">${notice || status}</p><small>${run.plate.held.length}/${maxHolds} удержано</small></div>
      <div class="plate-actions">
        ${button('roll', 'Прокрутить', 'plate-secondary', run.rolls === 0)}<span class="plate-fuel" aria-label="Прокруток осталось: ${run.rolls}">${Array.from({ length: maxRolls }, (_, i) => `<i class="${i < run.rolls ? 'charged' : ''}"></i>`).join('')}</span>
        ${button('bank', 'Сдать номер', 'plate-primary', !ready)}
        ${button('skip', 'Пропустить', 'plate-link')}
      </div>
    </section>`;
  }

  function generatorMarkup(animate) {
    return `<section class="plate-stage plate-intro">
      ${plateMarkup(generator, true, animate)}
      <div class="plate-stage-footer"><p class="plate-guide" role="status">${notice || 'Удерживай до трёх символов и меняй остальные.'}</p><small>${generator.held.length}/${maxHolds} удержано</small></div>
      <div class="plate-actions">${button('generate', 'Сгенерировать', 'plate-primary')}${button('region', 'Другой регион', 'plate-secondary')}</div>
    </section>`;
  }

  function garageMarkup() {
    return `<section class="plate-stage plate-garage">
      <div class="plate-contract"><div><h2>Коллекция</h2><p>Редкие номера из завершённых заданий</p></div><strong>${Object.keys(progress.garage).length} / ${Object.keys(trophies).length}</strong></div>
      <ul class="plate-collection">${Object.entries(trophies).map(([id, [title, example, bonus]]) => {
        const plate = progress.garage[id];
        return `<li class="${plate ? 'plate-collected' : ''}"><strong>${title}</strong><span>${plate ? formatPlate(plate) : example}</span><small>${plate ? 'В гараже' : `+${bonus} при сдаче`}</small></li>`;
      }).join('')}</ul>
    </section>`;
  }

  function content(animate = false) {
    const body = mode === 'sprint' ? sprintMarkup(animate) : mode === 'generator' ? generatorMarkup(animate) : garageMarkup();
    return `<header class="plate-header"><h1>Номерной заезд</h1><p>Рекорд <strong>${scoreText(progress.record)}</strong></p></header>${tabsMarkup()}${body}`;
  }

  function view() {
    return `<section class="plate-arcade" aria-label="Номерной заезд">${content()}</section>`;
  }

  function action(event) {
    const control = event.target.closest('button[data-plate-action]');
    const root = control?.closest('.plate-arcade');
    if (!root || control.disabled) return;
    const command = control.dataset.plateAction;
    const run = progress.run;
    let animate = false;
    let focus = command;
    let changed = false;
    notice = '';
    if (command === 'tab') mode = control.dataset.mode;
    else if (command === 'start') {
      progress.run = newRun();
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
      run.plate = plateRoll(run.plate);
      run.rolls--;
      if (!run.rolls) focus = contracts[run.deck[run.round]][3](run.plate) ? 'bank' : 'skip';
      animate = changed = true;
    } else if (command === 'bank' || command === 'skip') {
      const result = run && finishRound(run, command === 'bank');
      if (!result) return;
      progress.run = result;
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
        run.rolls = maxRolls;
        run.plate = plateRoll();
        focus = 'roll';
      }
      changed = true;
    } else if (command === 'generate') {
      generator = plateRoll(generator);
      animate = true;
    } else if (command === 'region') {
      generator = { ...generator, region: regions[(regions.indexOf(generator.region) + 1) % regions.length] };
    } else return;

    if (changed) storeGame();
    root.innerHTML = content(animate);
    const qualifier = command === 'hold' ? `[data-slot="${control.dataset.slot}"]` :
      command === 'tab' ? `[data-mode="${mode}"]` : '';
    root.querySelector(`[data-plate-action="${focus}"]${qualifier}`)?.focus({ preventScroll: true });
  }

  return { view, action, plateRoll, newRun, finishRound, toggleHold };
})();
