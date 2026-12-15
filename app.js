'use strict';

const sections = {
  overview: 'Обзор', warehouse: 'Склад', avito: 'Avito',
  finance: 'Финансы', analytics: 'Аналитика', plates: 'Номерной заезд', plan: 'Тарифы',
};
const baseProducts = [
  { id: 'demo-1', name: 'Nike Tech Fleece', brand: 'Nike', category: 'Худи', size: 'L', condition: 'Отличное', cost: 4100, price: 7900, photo: 'hoodie', status: 'stock' },
  { id: 'demo-2', name: 'New Balance 2002R', brand: 'New Balance', category: 'Обувь', size: '43', condition: 'Хорошее', cost: 6900, price: 12500, photo: 'shoe', status: 'stock' },
  { id: 'demo-3', name: 'Salomon Technical Shell', brand: 'Salomon', category: 'Верхняя одежда', size: 'M', condition: 'Отличное', cost: 5250, price: 9600, photo: 'shell', status: 'stock' },
  { id: 'demo-4', name: 'Levi’s 501 Vintage', brand: 'Levi’s', category: 'Джинсы', size: 'W32', condition: 'Хорошее', cost: 2500, price: 5400, photo: 'denim', status: 'stock' },
].map((item, index) => ({ ...item, purchasedAt: Date.now() - [5, 14, 34, 52][index] * dayMs }));
const demoSales = [4100, 6200, 3900, 7500, 5400, 8300, 10800];
const demoTurnover = demoSales.reduce((a, b) => a + b, 0);
const previousWeeks = [43300, 39100, 36200];
const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const number = new Intl.NumberFormat('ru-RU');
const STORAGE_KEY = 'archive-hunter-demo-v1';
const themes = {
  ember: ['Огонь', '#280905'],
  north: ['Север', '#101524'],
  amber: ['Янтарь', '#211519'],
  jade: ['Нефрит', '#e7eee8'],
  mono: ['Чёрно-белый', '#141414'],
  glass: ['Стекло', '#e4e6f4'],
};
const page = document.querySelector('#content');
const modal = document.querySelector('#modal');
const toast = document.querySelector('#toast');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const usesMobileNav = matchMedia('(max-width: 800px)');
let toastTimer;
let chartPeriod = 'week';
let warehouseStatus = 'all';
let warehouseSort = 'recent';
let analyticsPeriod = 'all';
let warehouseQuery = '';
let routeTransition;
let openStockSearch = false;
let photoTransfer;
let profitWave;
let marketSearch = { query: '', cap: 0, region: '' };

function readDemo() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
  catch { return {}; }
}
const saved = readDemo();
const demo = {
  products: Array.isArray(saved.products) ? saved.products : baseProducts,
  searches: Array.isArray(saved.searches) ? saved.searches : [{ id: 'sample-search', query: 'Nike Tech Fleece', region: 'Вся Россия', cap: 6000 }],
  expenses: Array.isArray(saved.expenses) ? saved.expenses : [{ title: 'Упаковка и доставка', amount: 1250 }],
  purchases: Array.isArray(saved.purchases) ? saved.purchases : [],
  importedListings: Array.isArray(saved.importedListings) ? saved.importedListings : [],
  notifications: ['instant', 'digest'].includes(saved.notifications) ? saved.notifications : 'off',
  alerts: Array.isArray(saved.alerts) ? saved.alerts : [],
};

const demoListings = baseProducts.map((item, index) => ({
  ...item,
  id: `offer-${index + 1}`,
  cost: [4800, 6200, 5600, 2800][index],
  region: ['Астрахань', 'Москва', 'Санкт-Петербург', 'Казань'][index],
}));

function setTheme(id) {
  if (!Object.hasOwn(themes, id)) id = 'ember';
  document.documentElement.dataset.theme = id;
  document.querySelector('meta[name="theme-color"]').content = themes[id][1];
  profitWave?.refresh();
  try { localStorage.setItem('archive-hunter-palette', id); } catch {}
}

function restoreTheme() {
  const url = new URL(location.href);
  const requested = url.searchParams.get('palette');
  if (Object.hasOwn(themes, requested)) {
    setTheme(requested);
    url.searchParams.delete('palette');
    history.replaceState(history.state, '', url);
    return;
  }
  try { setTheme(localStorage.getItem('archive-hunter-palette')); }
  catch { setTheme('ember'); }
}

function persist() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(demo)); }
  catch {}
}

function safe(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function makeID() { return globalThis.crypto?.randomUUID?.() || `demo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; }
function formatMoney(value) { return money.format(value); }
function formatDay(value) { return new Date(Number(value)).toLocaleDateString('ru-RU'); }
function knownSales() { return demo.products.filter((item) => item.status === 'sold'); }
function subtext(product) { return [product.brand, product.size && `Размер ${product.size}`].filter(Boolean).join(' · '); }
function revenue() { return demoTurnover + knownSales().reduce((sum, p) => sum + Number(p.soldFor), 0); }
function profit() {
  return 18400 + knownSales().reduce((sum, p) => sum + itemEconomics(p, p.soldFor).profit, 0) -
    demo.expenses.reduce((sum, e) => sum + e.amount, 0);
}

const botURL = 'https://t.me/ArchiveHunter_Astrakhan_bot';
const navigation = [...document.querySelectorAll('#desktop-nav, #mobile-nav')];
const warehouseFilters = [['all', 'Все товары'], ['stock', 'В наличии'], ['aging', 'Залежались'], ['sold', 'Проданы']];
const notificationModes = [['off', 'Выключены'], ['instant', 'Сразу'], ['digest', 'Подборкой']];
const navSymbols = {
  overview: '<path d="M2.8 11.3 11 4a1.5 1.5 0 0 1 2 0l8.2 7.3" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.2 12.2 12 6.3l6.8 5.9v6.9a1.6 1.6 0 0 1-1.6 1.6H14v-5.3h-4v5.3H6.8a1.6 1.6 0 0 1-1.6-1.6z" fill="currentColor"/>',
  warehouse: '<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M13.5 19.9 11 21 3.2 17V7.4L11 3.5l7.8 3.9v4.5M3.2 7.4 11 11l7.8-3.6M11 11v10M7 5.5l7.8 3.7"/><circle cx="18" cy="17.8" r="4.2"/><path d="m16.2 17.8 1.2 1.2 2.3-2.6"/></g>',
  finance: '<path d="M4.1 8.1 16.3 3a1.8 1.8 0 0 1 2.3 1l.3.8L11 8.1zm13.1 0 2.7-1.3 1.2 2.7a2.1 2.1 0 0 0-1.9-1.4z" fill="currentColor"/><path fill="currentColor" fill-rule="evenodd" d="M5 9.5h13.8a2.2 2.2 0 0 1 2.2 2.2v6.7a2.2 2.2 0 0 1-2.2 2.2H5a2.2 2.2 0 0 1-2.2-2.2v-6.7A2.2 2.2 0 0 1 5 9.5m.8 3.7h12.5v-1.4H5.8zm0 4.1h4.4v-1.4H5.8zm9.1 1h2.8a.7.7 0 0 0 .7-.7v-1.2a.7.7 0 0 0-.7-.7h-2.8a.7.7 0 0 0-.7.7v1.2a.7.7 0 0 0 .7.7"/>',
  analytics: '<g fill="currentColor"><rect x="4.1" y="14.7" width="3.5" height="5" rx=".9"/><rect x="10.2" y="12.5" width="3.5" height="7.2" rx=".9"/><rect x="16.3" y="9.8" width="3.5" height="9.9" rx=".9"/></g><path d="M3 11.8h4.1L11 8.2h3.4l5.8-5.1m-4.1 0h4.1v4.1M3.2 21.3h17.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
};

function notify(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 2800);
}

function makeNav() {
  const entries = Object.entries(sections).filter(([id]) => id !== 'plan');
  const [desktop, mobile] = navigation;
  desktop.innerHTML = entries.map(([id, label]) => `<a class="nav-link" href="#${id}">${label}</a>`).join('');
  mobile.innerHTML = entries.filter(([id]) => id !== 'plates').map(([id, label]) => {
    const symbol = id === 'avito' ? '<img class="nav-symbol avito-symbol" src="assets/avito-mark.png" alt="" draggable="false">' :
      `<svg class="nav-symbol" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${navSymbols[id]}</svg>`;
    return `<a class="nav-link" href="#${id}" aria-label="${label}" title="${label}" draggable="false">${symbol}</a>`;
  }).join('');
  enableNavDrag(mobile);
}

function enableNavDrag(nav) {
  const links = [...nav.querySelectorAll('a')];
  const last = links.length - 1;
  let gesture;
  let ignoreClick = false;

  function positionAt(clientX) {
    return Math.max(0, Math.min(last, (clientX - gesture.firstCenter) / gesture.spacing));
  }

  function startsDrag(event) {
    const horizontal = Math.abs(event.clientX - gesture.x);
    return horizontal >= 6 && horizontal >= Math.abs(event.clientY - gesture.y);
  }

  function select(index) {
    nav.style.setProperty('--current', index);
    nav.classList.add('has-current');
    location.hash = links[index].hash;
  }

  nav.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    ignoreClick = false;
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const center = (item) => {
      const bounds = item.getBoundingClientRect();
      return bounds.left + bounds.width / 2;
    };
    const firstCenter = center(links[0]);
    const spacing = (center(links[last]) - firstCenter) / last;
    if (!spacing) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, firstCenter, spacing, dragging: false };
    const capture = event.target.closest('a') || nav;
    capture.setPointerCapture(event.pointerId);
  });

  nav.addEventListener('pointermove', (event) => {
    if (gesture?.id !== event.pointerId) return;
    if (!gesture.dragging) {
      if (!startsDrag(event)) return;
      gesture.dragging = true;
      nav.classList.add('is-dragging');
    }
    const position = positionAt(event.clientX);
    nav.style.setProperty('--drag-position', position);
    links.forEach((link, index) => link.toggleAttribute('data-preview', index === Math.round(position)));
  });

  function finish(event, released) {
    if (gesture?.id !== event.pointerId) return;
    const dragging = released && (gesture.dragging || startsDrag(event));
    const position = dragging ? positionAt(event.clientX) : null;
    ignoreClick = gesture.dragging || dragging || (released && Math.abs(event.clientY - gesture.y) >= 6);
    gesture = undefined;
    nav.classList.remove('is-dragging');
    nav.style.removeProperty('--drag-position');
    links.forEach((link) => link.removeAttribute('data-preview'));
    if (position !== null) select(Math.round(position));
  }

  nav.addEventListener('pointerup', (event) => finish(event, true));
  nav.addEventListener('pointercancel', (event) => finish(event, false));
  nav.addEventListener('lostpointercapture', (event) => finish(event, false));
  nav.addEventListener('click', (event) => {
    if (ignoreClick && event.detail > 0) {
      event.preventDefault();
      ignoreClick = false;
      return;
    }
    const link = event.target.closest('a');
    if (!link || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    select(links.indexOf(link));
  });
}

function updateNavigation(id) {
  navigation.forEach((nav) => {
    let currentIndex = -1;
    [...nav.querySelectorAll('a')].forEach((link, index) => {
      if (link.hash.slice(1) === id) {
        currentIndex = index;
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
    nav.classList.toggle('has-current', currentIndex !== -1);
    if (currentIndex !== -1) nav.style.setProperty('--current', currentIndex);
  });
  const planLink = document.querySelector('.rail-link[href="#plan"]');
  if (id === 'plan') planLink.setAttribute('aria-current', 'page');
  else planLink.removeAttribute('aria-current');
}

function pageHead(title, actionMarkup = '') {
  return `<header class="page-head"><div class="page-title"><h1>${title}</h1></div>${actionMarkup}</header>`;
}

function actionButton(action, label, style = 'primary') {
  return `<button type="button" class="button ${style}" data-action="${action}">${label}</button>`;
}

function botLink(label, style = 'secondary') {
  return `<a class="button ${style}" href="${botURL}" target="_blank" rel="noopener noreferrer">${label}</a>`;
}

function telegramDraft(text, label) {
  const url = new URL(botURL);
  url.searchParams.set('text', text);
  return `<a class="button secondary" href="${safe(url.href)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
}

function displayAmount(value) {
  return safe(value).replace(/\s*₽$/, '&#8239;<span class="currency">₽</span>');
}

function metric(label, value, accent = false, extraClass = '') {
  return `<div class="metric${accent ? ' accent' : ''}${extraClass ? ` ${extraClass}` : ''}"><dt>${label}</dt><dd>${displayAmount(value)}</dd></div>`;
}

function chart() {
  const currentRevenue = revenue();
  const weekly = chartPeriod === 'week';
  const values = weekly ? [...demoSales.slice(0, -1), demoSales.at(-1) + currentRevenue - demoTurnover] : [...previousWeeks, currentRevenue];
  const labels = weekly ? ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'] : ['3 недели', '2 недели', 'Неделя', 'Сейчас'];
  const period = weekly ? '7' : '30';
  const amounts = values.map((value, index) => `${labels[index]}: ${formatMoney(value)}`);
  const peak = Math.max(...values);
  return `<section class="plot" aria-label="Выручка за ${period} дней">
    <div class="plot-head"><h2>Выручка</h2><div class="segmented" aria-label="Период">
      <button type="button" data-action="chart-week" aria-pressed="${weekly}">7 дней</button>
      <button type="button" data-action="chart-month" aria-pressed="${!weekly}">30 дней</button></div></div>
    <div class="plot-total"><strong>${displayAmount(formatMoney(values.reduce((sum, value) => sum + value, 0)))}</strong><span>за ${period} дней</span></div>
    <div class="chart" style="--columns:${values.length}" role="group" aria-label="Значения выручки">
      ${values.map((value, index) => `<button type="button" class="chart-col" data-action="chart-value" aria-pressed="false" aria-label="${safe(amounts[index])}"><span class="chart-bar" style="--height:${value / peak * 96}%;--i:${index}"></span><span class="chart-value" aria-hidden="true">${formatMoney(value)}</span><small aria-hidden="true">${labels[index]}</small></button>`).join('')}
    </div></section>`;
}

function productImage(product, extra = '') {
  const photo = ['hoodie', 'shoe', 'shell', 'denim'].includes(product.photo) ? product.photo : 'custom';
  return `<span class="product-img ${photo} ${extra}" aria-hidden="true"></span>`;
}

function productPrice(product) {
  return formatMoney(product.status === 'sold' ? product.soldFor : product.price || product.cost);
}

function card(product, index) {
  const sold = product.status === 'sold';
  const age = sold ? null : daysBetween(product.purchasedAt);
  const status = sold ? ' · Продан' : age === null ? '' : ` · ${age} дн.`;
  return `<button type="button" class="product-card" data-action="product" data-id="${safe(product.id)}" style="--i:${index % 8}">
    ${productImage(product)}
    <span class="product-info"><strong class="product-title">${safe(product.name)}</strong>
    <span class="product-meta">${safe(subtext(product) || product.category || 'Товар')}${status}</span><b class="product-price">${productPrice(product)}</b></span></button>`;
}

function cards(products) {
  if (!products.length) return '<div class="empty"><h3>Товаров не найдено</h3></div>';
  return `<div class="inventory-grid">${products.map(card).join('')}</div>`;
}

function overview() {
  const stock = demo.products.filter((product) => product.status === 'stock');
  const soldCount = 7 + demo.products.length - stock.length;
  const invested = stock.reduce((sum, product) => sum + product.cost, 0);
  return `<header class="dashboard-head page-title"><h1>Обзор</h1></header>
    <div class="dashboard">
      <section class="balance-card" aria-labelledby="balance-title">
        <canvas class="balance-wave" aria-hidden="true"></canvas>
        <h2 id="balance-title">Прибыль</h2>
        <strong class="balance-amount">${displayAmount(formatMoney(profit()))}</strong>
        <dl class="balance-breakdown"><div><dt>Выручка</dt><dd>${formatMoney(revenue())}</dd></div><div><dt>Вложено в склад</dt><dd>${formatMoney(invested)}</dd></div></dl>
      </section>
      <section class="quick-panel" aria-label="Быстрые действия"><div class="quick-grid">
        <button type="button" class="quick-action" data-action="add"><span>Добавить товар</span></button>
        <a class="quick-action" href="#avito"><span>Поиск Avito</span></a>
        <button type="button" class="quick-action" data-action="calculator"><span>Калькулятор</span></button>
        <button type="button" class="quick-action" data-action="expense"><span>Новый расход</span></button>
      </div><a class="plate-entry" href="#plates"><span>Номерной заезд</span><small>Играть</small></a></section>
      <dl class="kpis stock-kpis" aria-label="Склад">
        ${metric('В наличии', `${number.format(stock.length)} шт.`, false, 'stock-in')}
        ${metric('К закупке', `${number.format(demo.purchases.length)} шт.`, false, 'stock-buy')}
        ${metric('Продано', `${number.format(soldCount)} шт.`, false, 'stock-sold')}
      </dl>
      <section class="recent" aria-labelledby="recent-title"><div class="section-head"><h2 id="recent-title">Последние товары</h2><a href="#warehouse">Весь склад</a></div>${cards(demo.products.slice(0, 4))}</section>
      ${chart()}
    </div>`;
}

function visibleProducts() {
  const query = warehouseQuery.trim().toLocaleLowerCase('ru');
  const products = demo.products.filter((product) => {
    const statusMatches = warehouseStatus === 'aging'
      ? product.status === 'stock' && daysBetween(product.purchasedAt) >= stockAgeLimit
      : warehouseStatus === 'all' || warehouseStatus === product.status;
    return statusMatches && [product.name, product.brand, product.category, product.size]
      .some((value) => String(value ?? '').toLocaleLowerCase('ru').includes(query));
  });
  if (warehouseSort === 'age') {
    const age = (item) => daysBetween(item.purchasedAt, item.status === 'sold' ? item.soldAt || null : Date.now()) ?? -1;
    products.sort((a, b) => age(b) - age(a));
  }
  if (warehouseSort === 'cost') products.sort((a, b) => Number(b.cost) - Number(a.cost));
  return products;
}

function agingSummary() {
  const aging = demo.products.filter((item) => item.status === 'stock' && daysBetween(item.purchasedAt) >= stockAgeLimit);
  const tied = aging.reduce((sum, item) => sum + Number(item.cost), 0);
  return `<div class="section-head aging-summary"><p>${aging.length} шт. на складе от ${stockAgeLimit} дней · ${formatMoney(tied)} вложено</p></div>`;
}

function warehouse() {
  return `${pageHead('Склад', actionButton('add', 'Добавить товар'))}
    <div class="warehouse-tools"><div class="stock-filters" aria-label="Статус товара">${warehouseFilters.map(([id, label]) =>
      `<button class="filter" type="button" data-action="filter" data-id="${id}" aria-pressed="${warehouseStatus === id}">${label}</button>`).join('')}</div>
    <label class="search-field"><input id="warehouse-search" type="search" value="${safe(warehouseQuery)}" placeholder="Поиск по складу" aria-label="Поиск по складу"></label>
    <label class="field sort-field">Сортировка<select id="warehouse-sort" aria-label="Сортировка">${[
      ['recent', 'Последние добавленные'], ['age', 'Дольше на складе'], ['cost', 'Дороже в закупке'],
    ].map(([value, label]) => `<option value="${value}" ${warehouseSort === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label></div>
    ${agingSummary()}
    <p id="warehouse-count" class="result-count" aria-live="polite">${number.format(visibleProducts().length)} в списке</p>
    <section id="warehouse-results" aria-label="Товары">${cards(visibleProducts())}</section>`;
}

function refreshWarehouse() {
  const products = visibleProducts();
  document.querySelector('#warehouse-count').textContent = `${number.format(products.length)} в списке`;
  document.querySelector('#warehouse-results').innerHTML = cards(products);
}

function avito() {
  const items = demo.searches.map((item, index) => `<li class="record" style="--i:${index % 8}">
    <div><h3>${safe(item.query)}</h3><p>${safe(item.region)}${item.cap ? ` · до ${formatMoney(item.cap)}` : ''}</p></div>
    <div class="record-actions"><button class="icon-button" type="button" data-action="run-search" data-id="${safe(item.id)}" aria-label="Запустить поиск ${safe(item.query)}">Запустить</button>
    <button class="icon-button" type="button" data-action="telegram-alert" data-id="${safe(item.id)}" aria-label="Настроить Telegram для ${safe(item.query)}">Telegram</button>
    <button class="icon-button" type="button" data-action="remove-search" data-id="${safe(item.id)}" aria-label="Удалить поиск ${safe(item.query)}">Удалить</button></div></li>`).join('');
  return `${pageHead('Avito', `<div class="head-actions">${actionButton('add-listing', 'Добавить по ссылке', 'secondary')}
    ${actionButton('add-search', 'Новый поиск')}</div>`)}
    ${purchasePanel()}
    <section class="panel market-panel"><h2>Демо-поиск</h2><form id="market-form" class="market-form">
    <label class="field">Товар<input name="query" type="search" value="${safe(marketSearch.query)}" placeholder="Например, New Balance" maxlength="100"></label>
    <label class="field">Регион<input name="region" value="${safe(marketSearch.region)}" placeholder="Вся Россия" maxlength="100"></label>
    <label class="field">Цена до, ₽<input name="cap" type="number" min="1" max="100000000" value="${marketSearch.cap || ''}" inputmode="numeric" placeholder="6 000"></label>
    <button class="button primary" type="submit">Найти</button></form></section>
    <div class="split-layout market-layout"><section class="panel records-panel" id="market-results" aria-live="polite">${marketResults()}</section>
    <section class="panel records-panel"><div class="section-head"><h2>Сохранённые поиски</h2><span class="count">${demo.searches.length}</span></div>
    ${items ? `<ul class="records">${items}</ul>` : '<p>Нет сохранённых поисков.</p>'}
    <div class="market-bot">${botLink('Актуальные объявления в боте')}</div></section></div>`;
}

function purchasePanel() {
  const rows = demo.purchases.map((item) => {
    const source = avitoListingUrl(item.url);
    return `<li class="record workflow-record">${productImage(item)}
      <div><h3>${safe(item.name)}</h3><p>Закупка ${formatMoney(item.cost)} · Плановая прибыль ${formatMoney(itemEconomics(item, item.price).profit)}</p>
        ${source ? `<a href="${safe(source)}" target="_blank" rel="noopener noreferrer">Открыть объявление</a>` : ''}</div>
      <div class="record-actions"><button class="icon-button" type="button" data-action="purchase-edit" data-id="${safe(item.id)}" aria-label="Изменить закупку ${safe(item.name)}">Изменить</button>
        <button class="button primary" type="button" data-action="purchase-receive" data-id="${safe(item.id)}" aria-label="Купил ${safe(item.name)}">Купил</button></div></li>`;
  }).join('');
  return `<section class="panel records-panel workflow-panel"><div class="section-head"><h2>К закупке</h2><span class="count">${demo.purchases.length}</span></div>
    ${rows ? `<ul class="records">${rows}</ul>` : '<p>Список закупок пуст.</p>'}</section>`;
}

function availableListings() {
  return [...demo.importedListings, ...demoListings];
}

function marketResults() {
  const listings = availableListings().filter((item) => matchesSearch(item, marketSearch));
  return `<div class="section-head"><h2>Объявления</h2><span class="count">${listings.length}</span></div>${listings.length ? `<ul class="records">
    ${listings.map((item) => `<li class="record workflow-record">${productImage(item)}<div><h3>${safe(item.name)}</h3>
    <p>${safe(item.region)} · ${formatMoney(item.cost)}${item.url ? '' : ' · Пример'}</p></div>
    <div class="record-actions"><button type="button" class="icon-button" data-action="offer-calc" data-id="${safe(item.id)}" aria-label="Рассчитать прибыль для ${safe(item.name)}">Рассчитать</button>
    <button type="button" class="button secondary" data-action="offer-buy" data-id="${safe(item.id)}" aria-label="В закупки ${safe(item.name)}">В закупки</button></div></li>`).join('')}
    </ul>` : '<p>По этим параметрам объявлений нет.</p>'}`;
}

function finance() {
  const sales = knownSales();
  const expenses = demo.expenses.reduce((sum, item) => sum + item.amount, 0) +
    sales.reduce((sum, item) => sum + itemEconomics(item, item.soldFor).expenses, 0);
  return `${pageHead('Финансы', `<div class="head-actions">${actionButton('calculator', 'Калькулятор', 'secondary')}${actionButton('expense', 'Новый расход')}</div>`)}
    <dl class="kpis" aria-label="Показатели">
      ${metric('Выручка', formatMoney(revenue()))}${metric('Расходы', formatMoney(expenses))}
      ${metric('Прибыль', formatMoney(profit()), true)}</dl>
    <div class="split-layout finance-layout">${chart()}<section class="panel records-panel"><div class="section-head"><h2>Операции</h2></div><ul class="records">
      ${demo.expenses.map((expense, index) => `<li class="record" style="--i:${index % 8}"><div><h3>${safe(expense.title)}</h3><p>Расход</p></div><b>−${formatMoney(expense.amount)}</b></li>`).join('')}
      ${sales.map((product) => `<li class="record"><div><h3>${safe(product.name)}</h3><p>Продажа · прибыль ${formatMoney(itemEconomics(product, product.soldFor).profit)}</p></div><b class="positive">+${formatMoney(product.soldFor)}</b></li>`).join('')}
      <li class="record"><div><h3>Демо-продажа</h3></div><b class="positive">+${formatMoney(demoSales.at(-1))}</b></li></ul></section></div>`;
}

function analytics() {
  const sales = knownSales().filter((item) => analyticsPeriod === 'all' ||
    (item.soldAt && daysBetween(item.soldAt) !== null && daysBetween(item.soldAt) < Number(analyticsPeriod)));
  const total = sales.reduce((sum, item) => sum + Number(item.soldFor), 0);
  const net = sales.reduce((sum, item) => sum + itemEconomics(item, item.soldFor).profit, 0);
  return `${pageHead('Аналитика')}
    <div class="stock-filters" aria-label="Период аналитики">${[['all', 'За всё время'], ['7', '7 дней'], ['30', '30 дней']].map(([id, label]) =>
      `<button class="filter" type="button" data-action="analytics-period" data-id="${id}" aria-pressed="${analyticsPeriod === id}">${label}</button>`).join('')}</div>
    <dl class="kpis" aria-label="Показатели">${metric('Продажи', `${number.format(sales.length)} шт.`)}
    ${metric('Средний чек', sales.length ? formatMoney(total / sales.length) : '—')}${metric('Прибыль по товарам', formatMoney(net), true)}</dl>
    <div class="split-layout finance-layout">${analyticsGroups('По брендам', saleGroups(sales, 'brand', 'Без бренда'))}
      ${analyticsGroups('По категориям', saleGroups(sales, 'category', 'Без категории'))}</div>`;
}

function analyticsGroups(title, groups) {
  return `<section class="panel records-panel"><h2>${title}</h2>${groups.length ? `<ul class="records">
    ${groups.map((item) => `<li class="record"><div><h3>${safe(item.label)}</h3><p>${item.count} шт. · ${formatMoney(item.revenue)} выручки${item.datedSales ? ` · ${Math.round(item.days / item.datedSales)} дн. до продажи` : ''}</p></div>
      <b aria-label="Прибыль ${formatMoney(item.profit)}">${formatMoney(item.profit)}</b></li>`).join('')}</ul>` : '<p>В этом периоде пока нет записанных продаж.</p>'}</section>`;
}

function plan() {
  return `${pageHead('Тарифы', botLink('Открыть тарифы в боте', 'primary'))}
    <div class="plans">
      <section class="plan-card"><div class="section-head"><h2>FREE</h2><span class="plan-current">Текущий тариф</span></div><p class="plan-price">0 <span>Stars</span></p>
      <ul><li>Склад и финансы</li><li>Сохранённые поиски Avito</li></ul></section>
      <section class="plan-card"><h2>PRO</h2><p class="plan-price">299 <span>Stars / 30 дней</span></p>
      <ul><li>Автоматический поиск на Avito</li><li>Анализ рынка</li></ul></section>
      <section class="plan-card plan-max"><h2>MAX</h2><p class="plan-price">599 <span>Stars / 30 дней</span></p>
      <p class="plan-short">99 Stars за 24 часа</p><ul><li>Расширенная аналитика</li><li>Инструменты AI</li></ul></section>
    </div>`;
}

const pages = { overview, warehouse, avito, finance, analytics, plates: numberGame.view, plan };
function route() {
  const id = location.hash.slice(1);
  return Object.hasOwn(pages, id) ? id : 'overview';
}

function render(animate = false) {
  const id = route();
  profitWave?.dispose();
  page.dataset.route = id;
  page.innerHTML = `<div class="page-content${animate ? ' entering' : ''}">${pages[id]()}</div>`;
  const wave = page.querySelector('.balance-wave');
  profitWave = wave && typeof mountProfitWave === 'function' ? mountProfitWave(wave, reducedMotion) : undefined;
  document.title = `Archive Hunter Max — ${sections[id]}`;
  updateNavigation(id);
}

function navigate() {
  const next = route();
  if (page.dataset.route === next && !openStockSearch) {
    window.scrollTo(0, 0);
    return;
  }
  const update = () => {
    render(true);
    window.scrollTo(0, 0);
    if (openStockSearch && route() === 'warehouse') page.querySelector('#warehouse-search')?.focus({ preventScroll: true });
    else page.focus({ preventScroll: true });
    openStockSearch = false;
  };
  if (!usesMobileNav.matches && !reducedMotion.matches && typeof document.startViewTransition === 'function') {
    routeTransition?.skipTransition();
    routeTransition = document.startViewTransition(update);
  } else {
    update();
  }
}

function dateInputValue(value) {
  if (!value) return '';
  const date = new Date(Number(value));
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

function field(label, name, { type = 'text', placeholder = '', value = '', required = false, wide = false, min = 1, max = 100000000, step = 1 } = {}) {
  const spec = {
    number: `min="${min}" max="${max}" step="${step}" inputmode="${step === 1 ? 'numeric' : 'decimal'}"`,
    date: `max="${dateInputValue(Date.now())}"`,
    url: 'maxlength="1000"',
    text: 'maxlength="100"',
  }[type] || '';
  return `<label class="field${wide ? ' wide' : ''}">${label}<input name="${name}" type="${type}" value="${safe(value)}" placeholder="${placeholder}" ${spec} ${required ? 'required' : ''}></label>`;
}

function openModal(title, body, origin, mode) {
  photoTransfer?.cancel();
  const originRect = origin?.getBoundingClientRect();
  const transfer = Boolean(originRect?.width && originRect.height && !reducedMotion.matches && origin.animate);
  modal.classList.toggle('product-dialog', Boolean(origin));
  modal.classList.toggle('transferring', transfer);
  modal.classList.toggle('command-dialog', mode === 'commands');
  modal.innerHTML = `<div class="dialog-body"><div class="dialog-head"><h2 id="modal-title">${safe(title)}</h2><button type="button" class="icon-button" data-action="close" aria-label="Закрыть">Закрыть</button></div>${body}</div>`;
  if (!modal.open) modal.showModal();
  const firstControl = modal.querySelector('input:not([type="hidden"])') || modal.querySelector('[data-action="close"]');
  firstControl.focus({ preventScroll: true });
  if (transfer) animateProductPhoto(originRect, modal.querySelector('.detail-img'));
}

const quickActions = [
  ['Добавить товар', 'add'],
  ['Поиск по складу', 'search'],
  ['Новый расход', 'expense'],
  ['Сохранить поиск Avito', 'add-search'],
  ['Калькулятор прибыли', 'calculator'],
  ['Палитра', 'themes'],
];

function openSettings() {
  const [palette] = themes[document.documentElement.dataset.theme];
  openModal('Настройки', `<div class="settings-options">
    <button class="button secondary settings-option" type="button" data-action="settings-themes">
      <span>Оформление</span><small>${safe(palette)}</small>
    </button>
    <button class="button secondary settings-option" type="button" data-action="notifications">
      <span>Уведомления Avito</span><small>${notificationModes.find(([id]) => id === demo.notifications)[1]}</small>
    </button>
    <a class="button secondary settings-option" href="#plan" data-close-modal>Подписка и тарифы</a>
  </div>`);
}

function notificationsSettings() {
  const mode = demo.notifications;
  const alerts = demo.alerts.slice(0, 10).map((alert) => `<li class="record"><div><h3>${safe(alert.title)}</h3>
    <p>${safe(alert.detail)} · ${formatDay(alert.at)}</p></div></li>`).join('');
  openModal('Уведомления Avito', `<div class="settings-options">
    <div class="stock-filters" aria-label="Частота уведомлений">${notificationModes.map(([id, label]) =>
      `<button class="filter" type="button" data-action="notification-mode" data-id="${id}" aria-pressed="${mode === id}">${label}</button>`).join('')}</div>
    <button class="button secondary" type="button" data-action="preview-alerts" ${mode === 'off' ? 'disabled' : ''}>Проверить демо-поиски</button>
    ${alerts ? `<ul class="records" aria-label="История уведомлений">${alerts}</ul>` : '<p class="result-count">Уведомлений пока нет.</p>'}
    ${mode === 'off' ? telegramDraft('/miniapp_watch_off', 'Выключить все в Telegram') : ''}
    <button class="button secondary" type="button" data-action="settings">К настройкам</button>
  </div>`);
}

function telegramSearchSettings(item) {
  const config = JSON.stringify({ id: item.id, query: item.query, region: item.region, cap: item.cap || 0, mode: demo.notifications });
  openModal('Поиск в Telegram', `<div class="settings-options">
    <p class="result-count">${safe(item.query)} · ${notificationModes.find(([id]) => id === demo.notifications)[1]}</p>
    <p class="result-count">Для доставки нужен обновлённый бот.</p>
    ${telegramDraft(`/miniapp_watch ${config}`, 'Открыть черновик в Telegram')}
  </div>`);
}

function checkDemoAlerts() {
  if (demo.notifications === 'off') return;
  const found = [];
  for (const search of demo.searches) {
    const seen = new Set(Array.isArray(search.notified) ? search.notified : []);
    for (const item of availableListings()) {
      if (!seen.has(item.id) && matchesSearch(item, search)) {
        seen.add(item.id);
        found.push({ title: item.name, detail: `${search.query} · ${formatMoney(item.cost)}`, at: Date.now() });
      }
    }
    search.notified = [...seen];
  }
  const newAlerts = demo.notifications === 'digest' && found.length
    ? [{ title: `Подборка · ${found.length} совпадений`, detail: [...new Set(found.map((item) => item.title))].join(', '), at: Date.now() }]
    : found;
  demo.alerts = [...newAlerts, ...demo.alerts].slice(0, 100);
  persist();
  notificationsSettings();
  notify(found.length ? `Новые совпадения: ${found.length}` : 'Новых совпадений нет');
}

function openThemes(fromSettings = false) {
  const active = document.documentElement.dataset.theme;
  openModal('Палитра', `<div class="palette-options">${Object.entries(themes).map(([id, [title]]) =>
    `<button type="button" class="palette-option" data-action="theme" data-id="${id}" aria-pressed="${active === id}">
    <span class="palette-swatch" data-swatch="${id}" aria-hidden="true"><i></i><i></i><i></i></span>
    <strong>${title}</strong></button>`).join('')}${fromSettings ?
      '<button class="button secondary" type="button" data-action="settings">К настройкам</button>' : ''}</div>`);
}

function openCalculator(item) {
  const input = (label, name, value, max, placeholder) => `<label class="field">${label}<input name="${name}" type="number" min="0" max="${max}" step="any" inputmode="decimal" value="${value ?? ''}" placeholder="${placeholder}"></label>`;
  openModal('Калькулятор прибыли', `<form class="form-grid" id="profit-calculator">
    ${input('Закупка, ₽', 'cost', item?.cost, 100000000, '4 800')}${input('Продажа, ₽', 'price', item?.price || undefined, 100000000, '7 900')}
    ${input('Доставка и прочее, ₽', 'extra', Number(item?.delivery || 0) + Number(item?.packing || 0), 100000000, '0')}${input('Комиссия, %', 'fee', item?.fee ?? 0, 99.99, '0')}
    <div class="calc-result field wide" id="calc-result" aria-live="polite"></div></form>`);
  updateCalculator();
}

function updateCalculator() {
  const form = modal.querySelector('#profit-calculator');
  const { cost, price, extra, fee } = form.elements;
  const valid = [cost, price, extra, fee].every((input) => input.validity.valid);
  const figures = itemEconomics({ cost: cost.value, delivery: extra.value, fee: fee.value }, Number(price.value));
  modal.querySelector('#calc-result').innerHTML = `<span>Ожидаемая прибыль</span><strong>${valid && cost.value && price.value ? formatMoney(figures.profit) : '—'}</strong>
    <span>Цена без убытка ${valid && cost.value ? formatMoney(figures.breakEven) : '—'}</span>`;
}

function refreshCommands(query = '') {
  const terms = query.toLocaleLowerCase('ru').trim().split(/\s+/).filter(Boolean);
  const matches = (content) => terms.every((term) => content.toLocaleLowerCase('ru').includes(term));
  const categories = [
    ['Товары', terms.length ? demo.products.filter((item) => matches([item.name, item.brand, item.category, item.size].filter(Boolean).join(' '))).slice(0, 6).map((item) =>
      `<button class="command-option" type="button" data-action="product" data-id="${safe(item.id)}">${productImage(item)}<span>${safe(item.name)}</span><small>${productPrice(item)}</small></button>`) : []],
    ['Действия', quickActions.filter(([label]) => matches(label)).map(([label, action]) =>
      `<button class="command-option" type="button" data-action="${action}"><span>${label}</span></button>`)],
    ['Разделы', Object.entries(sections).filter(([, label]) => matches(label)).map(([id, label]) =>
      `<a class="command-option" href="#${id}"><span>${label}</span></a>`)],
  ];
  modal.querySelector('#command-results').innerHTML = categories.filter(([, items]) => items.length).map(([label, items]) =>
    `<section class="command-group"><h3>${label}</h3>${items.join('')}</section>`).join('') || '<p class="command-empty">Ничего не найдено</p>';
}

function openCommands() {
  if (modal.open) return;
  openModal('Быстрый поиск', `<label class="search-field command-field">
    <input id="command-query" type="search" aria-label="Поиск товаров, разделов и действий" placeholder="Товар, раздел или действие" autocomplete="off"></label>
    <div id="command-results" class="command-results" aria-live="polite"></div>
    `, undefined, 'commands');
  refreshCommands();
}

function handleCommandKeys(event) {
  if ((event.metaKey || event.ctrlKey) && (event.code === 'KeyK' || event.key.toLowerCase() === 'k') && !event.altKey && !event.shiftKey) {
    if (!modal.open || modal.classList.contains('command-dialog')) {
      event.preventDefault();
      openCommands();
    }
    return;
  }
  if (!modal.open || !modal.classList.contains('command-dialog')) return;
  const input = modal.querySelector('#command-query');
  const options = [...modal.querySelectorAll('.command-option')];
  const focused = document.activeElement;
  if (event.key === 'Enter' && focused === input && options.length) {
    event.preventDefault();
    options[0].click();
  } else if (['ArrowDown', 'ArrowUp'].includes(event.key) && (focused === input || options.includes(focused))) {
    event.preventDefault();
    const index = options.indexOf(focused);
    if (event.key === 'ArrowDown') (options[index + 1] || input).focus();
    else (index < 0 ? options.at(-1) || input : options[index - 1] || input).focus();
  }
}

function animateProductPhoto(origin, target) {
  const destination = target.getBoundingClientRect();
  const ghost = target.cloneNode(true);
  ghost.classList.replace('detail-img', 'shared-photo');
  modal.append(ghost);
  target.classList.add('is-transferring');
  const frame = ({ top, left, width, height }) => ({ top: `${top}px`, left: `${left}px`, width: `${width}px`, height: `${height}px` });
  const animation = ghost.animate([frame(origin), frame(destination)], {
    duration: 540, easing: 'cubic-bezier(.2,.82,.22,1)', fill: 'both',
  });
  photoTransfer = animation;
  const finish = () => {
    ghost.remove();
    target.classList.remove('is-transferring');
    if (photoTransfer === animation) photoTransfer = undefined;
  };
  animation.finished.then(finish, finish);
}

function form(type, body, label) {
  return `<form class="form-grid" data-form="${type}">${body}<div class="form-footer"><button type="button" data-action="close" class="button secondary">Отмена</button><button type="submit" class="button primary">${label}</button></div></form>`;
}

function productFields(item, { dates = false, saleRequired = false } = {}) {
  return field('Название', 'name', { value: item.name, placeholder: 'Nike Tech Fleece', required: true, wide: true }) +
    field('Бренд', 'brand', { value: item.brand, placeholder: 'Nike' }) +
    field('Категория', 'category', { value: item.category, placeholder: 'Худи' }) +
    field('Размер', 'size', { value: item.size, placeholder: 'L' }) +
    field('Состояние', 'condition', { value: item.condition, placeholder: 'Отличное' }) +
    field('Закупка, ₽', 'cost', { type: 'number', value: item.cost, required: true }) +
    field('План продажи, ₽', 'price', { type: 'number', value: item.price || '', required: saleRequired }) +
    expenseFields(item) + (dates ? field('Дата закупки', 'purchasedAt', { type: 'date', value: dateInputValue(item.purchasedAt) }) : '');
}

function expenseFields(item) {
  return field('Доставка, ₽', 'delivery', { type: 'number', min: 0, step: 0.01, value: item.delivery ?? 0 }) +
    field('Упаковка, ₽', 'packing', { type: 'number', min: 0, step: 0.01, value: item.packing ?? 0 }) +
    field('Комиссия, %', 'fee', { type: 'number', min: 0, max: 99.99, step: 0.01, value: item.fee ?? 0 });
}

function addProduct(item) {
  const draft = item || { purchasedAt: Date.now() };
  openModal(item ? 'Изменить товар' : 'Добавить товар', form('product',
    `<input type="hidden" name="id" value="${safe(item?.id)}">` + productFields(draft, { dates: true }), 'Сохранить товар'));
}

function openPurchase(item = {}, mode = 'manual') {
  const listingId = mode === 'offer' ? item.id : item.listingId;
  const id = mode === 'edit' ? item.id : '';
  openModal(mode === 'edit' ? 'Изменить закупку' : 'В закупки', form('purchase',
    `<input type="hidden" name="id" value="${safe(id)}"><input type="hidden" name="listingId" value="${safe(listingId)}">` +
    field('Ссылка Avito', 'url', { type: 'url', value: item.url, required: mode === 'manual', wide: true }) +
    field('Регион', 'region', { value: item.region, placeholder: 'Вся Россия', wide: true }) +
    productFields(item, { saleRequired: true }) +
    field('Хочу заработать, ₽', 'targetProfit', { type: 'number', min: 0, value: item.targetProfit ?? 0, wide: true }) +
    '<div class="calc-result field wide" id="purchase-result" aria-live="polite"></div><p class="form-error wide" role="alert" hidden></p>', 'Сохранить закупку'));
  updatePurchaseEstimate();
}

function updatePurchaseEstimate() {
  const element = modal.querySelector('[data-form="purchase"]');
  const fields = readFields(element);
  const price = Number(fields.price);
  const result = modal.querySelector('#purchase-result');
  if (!price || ['price', 'cost', 'delivery', 'packing', 'fee', 'targetProfit'].some((key) => !element.elements[key].validity.valid)) {
    result.textContent = 'Укажи закупку и цену продажи для расчёта.';
    return;
  }
  const figures = itemEconomics(fields, price);
  result.innerHTML = `<span>Плановая прибыль</span><strong>${formatMoney(figures.profit)}</strong>
    <span>${figures.maxCost >= 0 ? `Максимальная закупка · ${formatMoney(figures.maxCost)}` : 'Цель недостижима при этой цене продажи'}</span>`;
}

function showProduct(product, origin) {
  const sold = product.status === 'sold';
  const price = sold ? formatMoney(product.soldFor) : product.price ? formatMoney(product.price) : 'Не указана';
  const details = [product.brand, product.category, product.size].filter(Boolean).join(' · ');
  openModal(product.name, `${productImage(product, 'detail-img')}<div class="detail-body">
    <div class="detail-heading"><span class="item-state">${sold ? 'Продан' : 'В наличии'}</span>${details ? `<p>${safe(details)}</p>` : ''}</div>
    <dl class="detail-values"><div><dt>Закупка</dt><dd>${formatMoney(product.cost)}</dd></div>
    <div><dt>${sold ? 'Цена продажи' : 'План продажи'}</dt><dd>${price}</dd></div>
    ${product.price ? `<div><dt>Плановая прибыль</dt><dd>${formatMoney(product.plannedProfit ?? itemEconomics(product, product.price).profit)}</dd></div>` : ''}
    ${sold ? `<div><dt>Фактическая прибыль</dt><dd>${formatMoney(itemEconomics(product, product.soldFor).profit)}</dd></div>` : ''}
    ${product.purchasedAt ? `<div><dt>Дата закупки</dt><dd>${formatDay(product.purchasedAt)}</dd></div>` : ''}
    ${product.soldAt ? `<div><dt>Дата продажи</dt><dd>${formatDay(product.soldAt)}</dd></div>` : ''}
    ${product.delivery ? `<div><dt>Доставка</dt><dd>${formatMoney(product.delivery)}</dd></div>` : ''}
    ${product.packing ? `<div><dt>Упаковка</dt><dd>${formatMoney(product.packing)}</dd></div>` : ''}
    ${product.fee ? `<div><dt>Комиссия</dt><dd>${number.format(product.fee)}%</dd></div>` : ''}
    ${product.condition ? `<div><dt>Состояние</dt><dd>${safe(product.condition)}</dd></div>` : ''}</dl>
    ${avitoListingUrl(product.url) ? `<a href="${safe(avitoListingUrl(product.url))}" target="_blank" rel="noopener noreferrer">Открыть объявление</a>` : ''}
    ${!sold ? `<div class="form-footer"><button class="button secondary" type="button" data-action="product-edit" data-id="${safe(product.id)}">Изменить</button><button class="button secondary" type="button" data-action="product-calc" data-id="${safe(product.id)}">Рассчитать прибыль</button><button class="button primary" type="button" data-action="sell" data-id="${safe(product.id)}">Отметить продажу</button></div>` : ''}</div>`, origin);
}

function readFields(element) {
  return Object.fromEntries([...new FormData(element)].map(([key, value]) => [key, String(value).trim()]));
}

function numericFields(fields, names) {
  return Object.fromEntries(names.map((name) => [name, Number(fields[name]) || 0]));
}

function savePurchase(fields, element) {
  if (!fields.name) { element.elements.name.focus(); return false; }
  const source = avitoListingUrl(fields.url);
  if (fields.url && !source) {
    element.elements.url.setCustomValidity('Вставь ссылку на объявление Avito.');
    element.elements.url.reportValidity();
    return false;
  }
  const existing = demo.purchases.find((item) => item.id === fields.id);
  const oldListing = demo.importedListings.find((item) => item.id === existing?.listingId);
  const listing = source
    ? availableListings().find((item) => item.url === source)
    : demoListings.find((item) => item.id === fields.listingId);
  const listingId = listing?.id || (source ? makeID() : '');
  const duplicate = [...demo.purchases, ...demo.products].some((item) => item.id !== fields.id &&
    ((source && item.url === source) || (listingId && item.listingId === listingId)));
  if (duplicate) {
    const error = element.querySelector('.form-error');
    error.textContent = 'Объявление уже в закупках или на складе.';
    error.hidden = false;
    return false;
  }
  const item = { ...fields, ...numericFields(fields, ['cost', 'price', 'delivery', 'packing', 'fee', 'targetProfit']),
    id: existing?.id || makeID(), listingId, url: source, photo: listing?.photo || existing?.photo };
  if (existing) Object.assign(existing, item);
  else demo.purchases.unshift(item);
  if (oldListing && oldListing.id !== listingId) {
    demo.importedListings = demo.importedListings.filter((entry) => entry.id !== oldListing.id);
  }
  if (source && !listing) demo.importedListings.unshift({ ...item, id: listingId });
  else if (oldListing?.id === listingId) Object.assign(oldListing, item, { id: listingId });
  return true;
}

function saveForm(event) {
  const element = event.target;
  if (element.id === 'profit-calculator') {
    event.preventDefault();
    return;
  }
  const type = element.dataset.form;
  if (!type) return;
  event.preventDefault();
  const fields = readFields(element);
  let message;
  if (type === 'product') {
    if (!fields.name) { element.elements.name.focus(); return; }
    const existing = demo.products.find((item) => item.id === fields.id);
    if (existing && existing.status !== 'stock') return;
    const item = { ...fields, ...numericFields(fields, ['cost', 'price', 'delivery', 'packing', 'fee']),
      id: existing?.id || makeID(), purchasedAt: fields.purchasedAt ? new Date(`${fields.purchasedAt}T00:00:00`).getTime() : null,
      status: 'stock' };
    if (existing) Object.assign(existing, item);
    else demo.products.unshift(item);
    warehouseQuery = '';
    warehouseStatus = 'all';
    message = existing ? 'Товар обновлён' : 'Товар добавлен на склад';
  } else if (type === 'sale') {
    const product = demo.products.find((item) => item.id === fields.id);
    if (!product || product.status !== 'stock') return;
    const plannedProfit = product.price ? itemEconomics(product, product.price).profit : null;
    Object.assign(product, numericFields(fields, ['delivery', 'packing', 'fee']), {
      plannedProfit, status: 'sold', soldFor: Number(fields.amount), soldAt: Date.now(),
    });
    message = 'Продажа записана';
  } else if (type === 'purchase') {
    if (!savePurchase(fields, element)) return;
    message = 'Закупка сохранена';
  } else if (type === 'search') {
    if (!fields.query) { element.elements.query.focus(); return; }
    demo.searches.unshift({ id: makeID(), query: fields.query, region: fields.region || 'Вся Россия', cap: Number(fields.cap) });
    message = 'Поиск сохранён';
  } else if (type === 'expense') {
    if (!fields.title) { element.elements.title.focus(); return; }
    demo.expenses.unshift({ title: fields.title, amount: Number(fields.amount) });
    message = 'Расход записан';
  }
  persist();
  modal.close();
  render();
  notify(message);
}

function changePeriod(action, button) {
  const next = action === 'chart-week' ? 'week' : 'month';
  if (chartPeriod === next) return;
  chartPeriod = next;
  const plot = button.closest('.plot');
  plot.outerHTML = chart();
  page.querySelector(`[data-action="${action}"]`)?.focus({ preventScroll: true });
}

function receivePurchase(id) {
  const item = demo.purchases.find((entry) => entry.id === id);
  if (!item) return;
  demo.products.unshift({ ...item, status: 'stock', purchasedAt: Date.now() });
  demo.purchases = demo.purchases.filter((entry) => entry.id !== id);
  persist();
  warehouseQuery = '';
  warehouseStatus = 'stock';
  location.hash = 'warehouse';
  notify('Товар добавлен на склад');
}

function handleAction(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const { action, id } = button.dataset;
  if (action === 'add') addProduct();
  else if (action === 'commands') openCommands();
  else if (action === 'settings') openSettings();
  else if (action === 'notifications') notificationsSettings();
  else if (action === 'telegram-alert') {
    const item = demo.searches.find((search) => search.id === id);
    if (item) telegramSearchSettings(item);
  }
  else if (action === 'notification-mode' && notificationModes.some(([mode]) => mode === id)) {
    demo.notifications = id;
    persist();
    notificationsSettings();
    modal.querySelector(`[data-action="notification-mode"][data-id="${id}"]`)?.focus();
  } else if (action === 'preview-alerts') checkDemoAlerts();
  else if (action === 'themes' || action === 'settings-themes') openThemes(action === 'settings-themes');
  else if (action === 'theme') {
    setTheme(id);
    modal.querySelectorAll('.palette-option').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
  } else if (action === 'calculator') openCalculator();
  else if (action === 'add-listing') openPurchase();
  else if (action === 'offer-buy') {
    const item = availableListings().find((entry) => entry.id === id);
    if (item) openPurchase(item, 'offer');
  } else if (action === 'purchase-edit') {
    const item = demo.purchases.find((entry) => entry.id === id);
    if (item) openPurchase(item, 'edit');
  } else if (action === 'purchase-receive') receivePurchase(id);
  else if (action === 'offer-calc' || action === 'product-calc') {
    const items = action === 'offer-calc' ? availableListings() : demo.products;
    const item = items.find((entry) => entry.id === id);
    if (item) openCalculator(item);
  } else if (action === 'run-search') {
    const item = demo.searches.find((entry) => entry.id === id);
    if (!item) return;
    marketSearch = { query: item.query, cap: item.cap, region: item.region };
    const form = page.querySelector('#market-form');
    for (const [name, value] of Object.entries(marketSearch)) form.elements[name].value = value || '';
    page.querySelector('#market-results').innerHTML = marketResults();
  }
  else if (action === 'search') {
    if (modal.open) modal.close();
    if (route() === 'warehouse') document.querySelector('#warehouse-search')?.focus();
    else {
      openStockSearch = true;
      location.hash = 'warehouse';
    }
  } else if (action === 'filter') {
    warehouseStatus = id;
    button.parentElement.querySelectorAll('button').forEach((filter) => {
      filter.setAttribute('aria-pressed', String(filter === button));
    });
    refreshWarehouse();
  } else if (action === 'analytics-period') {
    analyticsPeriod = id;
    page.querySelector('.page-content').innerHTML = analytics();
    page.querySelector(`[data-action="analytics-period"][aria-pressed="true"]`)?.focus({ preventScroll: true });
  } else if (action === 'chart-week' || action === 'chart-month') changePeriod(action, button);
  else if (action === 'chart-value') {
    const pressed = button.getAttribute('aria-pressed') === 'true';
    button.parentElement.querySelectorAll('button').forEach((item) => item.setAttribute('aria-pressed', String(!pressed && item === button)));
  }
  else if (action === 'close') modal.close();
  else if (action === 'product' || action === 'product-edit' || action === 'sell') {
    const product = demo.products.find((item) => item.id === id);
    if (!product) return;
    if (action === 'product') showProduct(product, button.querySelector('.product-img'));
    else if (action === 'product-edit' && product.status === 'stock') addProduct(product);
    else if (action === 'sell' && product.status === 'stock') openModal('Отметить продажу', form('sale', `<input type="hidden" name="id" value="${safe(id)}">` +
      field('Цена продажи, ₽', 'amount', { type: 'number', value: product.price || '', required: true, wide: true }) +
      expenseFields(product), 'Записать продажу'));
  } else if (action === 'add-search') {
    openModal('Новый поиск', form('search', field('Запрос', 'query', { placeholder: 'Nike Tech Fleece', value: marketSearch.query, required: true, wide: true }) +
      field('Регион', 'region', { placeholder: 'Вся Россия', value: marketSearch.region }) + field('Цена до, ₽', 'cap', { type: 'number', value: marketSearch.cap || '' }), 'Сохранить поиск'));
  } else if (action === 'remove-search') {
    demo.searches = demo.searches.filter((item) => item.id !== id);
    persist();
    render();
    notify('Поиск удалён');
  } else if (action === 'expense') {
    openModal('Новый расход', form('expense', field('Описание', 'title', { placeholder: 'Доставка или упаковка', required: true, wide: true }) +
      field('Сумма, ₽', 'amount', { type: 'number', required: true, wide: true }), 'Записать расход'));
  }
}

restoreTheme();
if (!Array.isArray(saved.products)) persist();
makeNav();
render(true);
window.addEventListener('hashchange', navigate);
document.addEventListener('click', handleAction);
document.addEventListener('keydown', handleCommandKeys);
document.querySelector('.skip-link').addEventListener('click', (event) => {
  event.preventDefault();
  page.focus();
});
modal.addEventListener('close', () => photoTransfer?.cancel());
modal.addEventListener('submit', saveForm);
modal.addEventListener('input', (event) => {
  if (event.target.id === 'command-query') refreshCommands(event.target.value);
  if (event.target.form?.id === 'profit-calculator') updateCalculator();
  if (event.target.form?.dataset.form === 'purchase') {
    if (event.target.name === 'url') event.target.setCustomValidity('');
    event.target.form.querySelector('.form-error').hidden = true;
    updatePurchaseEstimate();
  }
});
modal.addEventListener('click', (event) => {
  if (event.target.closest('a.command-option, a[data-close-modal]')) modal.close();
});
page.addEventListener('input', (event) => {
  if (event.target.id !== 'warehouse-search') return;
  warehouseQuery = event.target.value;
  refreshWarehouse();
});
page.addEventListener('change', (event) => {
  if (event.target.id !== 'warehouse-sort') return;
  warehouseSort = event.target.value;
  refreshWarehouse();
});
page.addEventListener('click', numberGame.action);
page.addEventListener('submit', (event) => {
  if (event.target.id !== 'market-form') return;
  event.preventDefault();
  const values = new FormData(event.target);
  marketSearch = { query: values.get('query').trim(), region: values.get('region').trim(), cap: Number(values.get('cap')) };
  page.querySelector('#market-results').innerHTML = marketResults();
});
