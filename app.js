'use strict';

const sections = {
  overview: 'РћР±Р·РѕСЂ', warehouse: 'РЎРєР»Р°Рґ', avito: 'Avito',
  finance: 'Р¤РёРЅР°РЅСЃС‹', analytics: 'РђРЅР°Р»РёС‚РёРєР°', plan: 'РўР°СЂРёС„С‹',
};
const baseProducts = [
  { id: 'demo-1', name: 'Nike Tech Fleece', brand: 'Nike', category: 'РҐСѓРґРё', size: 'L', condition: 'РћС‚Р»РёС‡РЅРѕРµ', cost: 4100, price: 7900, photo: 'hoodie', status: 'stock' },
  { id: 'demo-2', name: 'New Balance 2002R', brand: 'New Balance', category: 'РћР±СѓРІСЊ', size: '43', condition: 'РҐРѕСЂРѕС€РµРµ', cost: 6900, price: 12500, photo: 'shoe', status: 'stock' },
  { id: 'demo-3', name: 'Salomon Technical Shell', brand: 'Salomon', category: 'Р’РµСЂС…РЅСЏСЏ РѕРґРµР¶РґР°', size: 'M', condition: 'РћС‚Р»РёС‡РЅРѕРµ', cost: 5250, price: 9600, photo: 'shell', status: 'stock' },
  { id: 'demo-4', name: 'LeviвЂ™s 501 Vintage', brand: 'LeviвЂ™s', category: 'Р”Р¶РёРЅСЃС‹', size: 'W32', condition: 'РҐРѕСЂРѕС€РµРµ', cost: 2500, price: 5400, photo: 'denim', status: 'stock' },
];
const demoSales = [4100, 6200, 3900, 7500, 5400, 8300, 10800];
const demoTurnover = demoSales.reduce((a, b) => a + b, 0);
const previousWeeks = [43300, 39100, 36200];
const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });
const number = new Intl.NumberFormat('ru-RU');
const STORAGE_KEY = 'archive-hunter-demo-v1';
const themes = {
  ember: ['РћРіРѕРЅСЊ', '#280905'],
  north: ['РЎРµРІРµСЂ', '#101524'],
  amber: ['РЇРЅС‚Р°СЂСЊ', '#211519'],
  jade: ['РќРµС„СЂРёС‚', '#e7eee8'],
  mono: ['Р§С‘СЂРЅРѕ-Р±РµР»С‹Р№', '#141414'],
};
const page = document.querySelector('#content');
const modal = document.querySelector('#modal');
const toast = document.querySelector('#toast');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const usesMobileNav = matchMedia('(max-width: 800px)');
let toastTimer;
let chartPeriod = 'week';
let warehouseStatus = 'all';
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
  searches: Array.isArray(saved.searches) ? saved.searches : [{ id: 'sample-search', query: 'Nike Tech Fleece', region: 'Р’СЃСЏ Р РѕСЃСЃРёСЏ', cap: 6000 }],
  expenses: Array.isArray(saved.expenses) ? saved.expenses : [{ title: 'РЈРїР°РєРѕРІРєР° Рё РґРѕСЃС‚Р°РІРєР°', amount: 1250 }],
};

const demoListings = baseProducts.map((item, index) => ({
  ...item,
  id: `offer-${index + 1}`,
  cost: [4800, 6200, 5600, 2800][index],
  region: ['РђСЃС‚СЂР°С…Р°РЅСЊ', 'РњРѕСЃРєРІР°', 'РЎР°РЅРєС‚-РџРµС‚РµСЂР±СѓСЂРі', 'РљР°Р·Р°РЅСЊ'][index],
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
function subtext(product) { return [product.brand, product.size && `Р Р°Р·РјРµСЂ ${product.size}`].filter(Boolean).join(' В· '); }
function revenue() { return demoTurnover + demo.products.filter((p) => p.status === 'sold').reduce((sum, p) => sum + p.soldFor, 0); }
function profit() {
  const sold = demo.products.filter((p) => p.status === 'sold');
  return 18400 + sold.reduce((sum, p) => sum + p.soldFor - p.cost, 0) - demo.expenses.reduce((sum, e) => sum + e.amount, 0);
}

const botURL = 'https://t.me/ArchiveHunter_Astrakhan_bot';
const navigation = [...document.querySelectorAll('#desktop-nav, #mobile-nav')];
const warehouseFilters = [['all', 'Р’СЃРµ С‚РѕРІР°СЂС‹'], ['stock', 'Р’ РЅР°Р»РёС‡РёРё'], ['sold', 'РџСЂРѕРґР°РЅС‹']];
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
  mobile.innerHTML = entries.map(([id, label]) => {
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

function displayAmount(value) {
  return safe(value).replace(/\s*в‚Ѕ$/, '&#8239;<span class="currency">в‚Ѕ</span>');
}

function metric(label, value, accent = false) {
  return `<div class="metric${accent ? ' accent' : ''}"><dt>${label}</dt><dd>${displayAmount(value)}</dd></div>`;
}

function chart() {
  const currentRevenue = revenue();
  const weekly = chartPeriod === 'week';
  const values = weekly ? [...demoSales.slice(0, -1), demoSales.at(-1) + currentRevenue - demoTurnover] : [...previousWeeks, currentRevenue];
  const labels = weekly ? ['Р’СЃ', 'РџРЅ', 'Р’С‚', 'РЎСЂ', 'Р§С‚', 'РџС‚', 'РЎР±'] : ['3 РЅРµРґРµР»Рё', '2 РЅРµРґРµР»Рё', 'РќРµРґРµР»СЏ', 'РЎРµР№С‡Р°СЃ'];
  const period = weekly ? '7' : '30';
  const amounts = values.map((value, index) => `${labels[index]}: ${formatMoney(value)}`);
  const peak = Math.max(...values);
  return `<section class="plot" aria-label="Р’С‹СЂСѓС‡РєР° Р·Р° ${period} РґРЅРµР№">
    <div class="plot-head"><h2>Р’С‹СЂСѓС‡РєР°</h2><div class="segmented" aria-label="РџРµСЂРёРѕРґ">
      <button type="button" data-action="chart-week" aria-pressed="${weekly}">7 РґРЅРµР№</button>
      <button type="button" data-action="chart-month" aria-pressed="${!weekly}">30 РґРЅРµР№</button></div></div>
    <div class="plot-total"><strong>${displayAmount(formatMoney(values.reduce((sum, value) => sum + value, 0)))}</strong><span>Р·Р° ${period} РґРЅРµР№</span></div>
    <div class="chart" style="--columns:${values.length}" role="group" aria-label="Р—РЅР°С‡РµРЅРёСЏ РІС‹СЂСѓС‡РєРё">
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
  return `<button type="button" class="product-card" data-action="product" data-id="${safe(product.id)}" style="--i:${index % 8}">
    ${productImage(product)}
    <span class="product-info"><strong class="product-title">${safe(product.name)}</strong>
    <span class="product-meta">${safe(subtext(product) || product.category || 'РўРѕРІР°СЂ')}${sold ? ' В· РџСЂРѕРґР°РЅ' : ''}</span><b class="product-price">${productPrice(product)}</b></span></button>`;
}

function cards(products) {
  if (!products.length) return '<div class="empty"><h3>РўРѕРІР°СЂРѕРІ РЅРµ РЅР°Р№РґРµРЅРѕ</h3><p>РџРѕРїСЂРѕР±СѓР№ РёР·РјРµРЅРёС‚СЊ Р·Р°РїСЂРѕСЃ РёР»Рё С„РёР»СЊС‚СЂ.</p></div>';
  return `<div class="inventory-grid">${products.map(card).join('')}</div>`;
}

function overview() {
  const stock = demo.products.filter((product) => product.status === 'stock');
  const soldCount = 7 + demo.products.length - stock.length;
  const invested = stock.reduce((sum, product) => sum + product.cost, 0);
  return `<header class="dashboard-head page-title"><h1>РћР±Р·РѕСЂ</h1></header>
    <div class="dashboard">
      <section class="balance-card" aria-labelledby="balance-title">
        <canvas class="balance-wave" aria-hidden="true"></canvas>
        <h2 id="balance-title">РџСЂРёР±С‹Р»СЊ</h2>
        <strong class="balance-amount">${displayAmount(formatMoney(profit()))}</strong>
        <dl class="balance-breakdown"><div><dt>Р’С‹СЂСѓС‡РєР°</dt><dd>${formatMoney(revenue())}</dd></div><div><dt>Р’Р»РѕР¶РµРЅРѕ РІ СЃРєР»Р°Рґ</dt><dd>${formatMoney(invested)}</dd></div></dl>
      </section>
      <section class="quick-panel" aria-label="Р‘С‹СЃС‚СЂС‹Рµ РґРµР№СЃС‚РІРёСЏ"><div class="quick-grid">
        <button type="button" class="quick-action" data-action="add"><span>Р”РѕР±Р°РІРёС‚СЊ С‚РѕРІР°СЂ</span></button>
        <a class="quick-action" href="#avito"><span>РџРѕРёСЃРє Avito</span></a>
        <button type="button" class="quick-action" data-action="calculator"><span>РљР°Р»СЊРєСѓР»СЏС‚РѕСЂ</span></button>
        <button type="button" class="quick-action" data-action="expense"><span>РќРѕРІС‹Р№ СЂР°СЃС…РѕРґ</span></button>
      </div></section>
      <dl class="kpis stock-kpis" aria-label="РЎРєР»Р°Рґ">
        ${metric('Р’ РЅР°Р»РёС‡РёРё', `${number.format(stock.length)} С€С‚.`)}
        ${metric('РџСЂРѕРґР°РЅРѕ', `${number.format(soldCount)} С€С‚.`)}
      </dl>
      <section class="recent" aria-labelledby="recent-title"><div class="section-head"><h2 id="recent-title">РџРѕСЃР»РµРґРЅРёРµ С‚РѕРІР°СЂС‹</h2><a href="#warehouse">Р’РµСЃСЊ СЃРєР»Р°Рґ</a></div>${cards(demo.products.slice(0, 4))}</section>
      ${chart()}
    </div>`;
}

function visibleProducts() {
  const query = warehouseQuery.trim().toLocaleLowerCase('ru');
  return demo.products.filter((product) => (warehouseStatus === 'all' || product.status === warehouseStatus) &&
    [product.name, product.brand, product.category, product.size].some((value) => String(value ?? '').toLocaleLowerCase('ru').includes(query)));
}

function warehouse() {
  return `${pageHead('РЎРєР»Р°Рґ', actionButton('add', 'Р”РѕР±Р°РІРёС‚СЊ С‚РѕРІР°СЂ'))}
    <div class="warehouse-tools"><div class="stock-filters" aria-label="РЎС‚Р°С‚СѓСЃ С‚РѕРІР°СЂР°">${warehouseFilters.map(([id, label]) =>
      `<button class="filter" type="button" data-action="filter" data-id="${id}" aria-pressed="${warehouseStatus === id}">${label}</button>`).join('')}</div>
    <label class="search-field"><input id="warehouse-search" type="search" value="${safe(warehouseQuery)}" placeholder="РџРѕРёСЃРє РїРѕ СЃРєР»Р°РґСѓ" aria-label="РџРѕРёСЃРє РїРѕ СЃРєР»Р°РґСѓ"></label></div>
    <p id="warehouse-count" class="result-count" aria-live="polite">${number.format(visibleProducts().length)} РІ СЃРїРёСЃРєРµ</p>
    <section id="warehouse-results" aria-label="РўРѕРІР°СЂС‹">${cards(visibleProducts())}</section>`;
}

function refreshWarehouse() {
  const products = visibleProducts();
  document.querySelector('#warehouse-count').textContent = `${number.format(products.length)} РІ СЃРїРёСЃРєРµ`;
  document.querySelector('#warehouse-results').innerHTML = cards(products);
}

function avito() {
  const items = demo.searches.map((item, index) => `<li class="record" style="--i:${index % 8}">
    <div><h3>${safe(item.query)}</h3><p>${safe(item.region)}${item.cap ? ` В· РґРѕ ${formatMoney(item.cap)}` : ''}</p></div>
    <div class="record-actions"><button class="icon-button" type="button" data-action="run-search" data-id="${safe(item.id)}" aria-label="Р—Р°РїСѓСЃС‚РёС‚СЊ РїРѕРёСЃРє ${safe(item.query)}">Р—Р°РїСѓСЃС‚РёС‚СЊ</button>
    <button class="icon-button" type="button" data-action="remove-search" data-id="${safe(item.id)}" aria-label="РЈРґР°Р»РёС‚СЊ РїРѕРёСЃРє ${safe(item.query)}">РЈРґР°Р»РёС‚СЊ</button></div></li>`).join('');
  return `${pageHead('Avito', actionButton('add-search', 'РЎРѕС…СЂР°РЅРёС‚СЊ РїРѕРёСЃРє'))}
    <section class="panel market-panel"><h2>Р”РµРјРѕ-РїРѕРёСЃРє</h2><form id="market-form" class="market-form">
    <label class="field">РўРѕРІР°СЂ<input name="query" type="search" value="${safe(marketSearch.query)}" placeholder="РќР°РїСЂРёРјРµСЂ, New Balance" maxlength="100"></label>
    <label class="field">Р РµРіРёРѕРЅ<input name="region" value="${safe(marketSearch.region)}" placeholder="Р’СЃСЏ Р РѕСЃСЃРёСЏ" maxlength="100"></label>
    <label class="field">Р¦РµРЅР° РґРѕ, в‚Ѕ<input name="cap" type="number" min="1" max="100000000" value="${marketSearch.cap || ''}" inputmode="numeric" placeholder="6 000"></label>
    <button class="button primary" type="submit">РќР°Р№С‚Рё</button></form></section>
    <div class="split-layout market-layout"><section class="panel records-panel" id="market-results" aria-live="polite">${marketResults()}</section>
    <section class="panel records-panel"><div class="section-head"><h2>РЎРѕС…СЂР°РЅС‘РЅРЅС‹Рµ РїРѕРёСЃРєРё</h2><span class="count">${demo.searches.length}</span></div>
    ${items ? `<ul class="records">${items}</ul>` : '<p>РЎРѕС…СЂР°РЅРё Р·Р°РїСЂРѕСЃ, С‡С‚РѕР±С‹ Р·Р°РїСѓСЃРєР°С‚СЊ РµРіРѕ СЃРЅРѕРІР°.</p>'}
    <div class="market-bot">${botLink('РђРєС‚СѓР°Р»СЊРЅС‹Рµ РѕР±СЉСЏРІР»РµРЅРёСЏ РІ Р±РѕС‚Рµ')}</div></section></div>`;
}

function marketResults() {
  const terms = marketSearch.query.toLocaleLowerCase('ru').split(/\s+/).filter(Boolean);
  const region = marketSearch.region.toLocaleLowerCase('ru');
  const listings = demoListings.filter((item) => {
    const text = `${item.name} ${item.category}`.toLocaleLowerCase('ru');
    return terms.every((term) => text.includes(term)) && (!marketSearch.cap || item.cost <= marketSearch.cap) &&
      (!region || region === 'РІСЃСЏ СЂРѕСЃСЃРёСЏ' || item.region.toLocaleLowerCase('ru').includes(region));
  });
  return `<div class="section-head"><h2>РџСЂРёРјРµСЂС‹ РѕР±СЉСЏРІР»РµРЅРёР№</h2><span class="count">${listings.length}</span></div>${listings.length ? `<ul class="records">
    ${listings.map((item) => `<li class="record listing">${productImage(item)}<div><h3>${safe(item.name)}</h3><p>${item.region} В· ${formatMoney(item.cost)}</p></div>
    <button type="button" class="icon-button" data-action="offer-calc" data-id="${item.id}" aria-label="Р Р°СЃСЃС‡РёС‚Р°С‚СЊ РїСЂРёР±С‹Р»СЊ РґР»СЏ ${safe(item.name)}">Р Р°СЃСЃС‡РёС‚Р°С‚СЊ</button></li>`).join('')}
    </ul>` : '<p>РџРѕ СЌС‚РёРј РїР°СЂР°РјРµС‚СЂР°Рј РїСЂРёРјРµСЂРѕРІ РЅРµС‚.</p>'}`;
}

function finance() {
  const sales = demo.products.filter((product) => product.status === 'sold');
  const expenses = demo.expenses.reduce((sum, item) => sum + item.amount, 0);
  return `${pageHead('Р¤РёРЅР°РЅСЃС‹', `<div class="head-actions">${actionButton('calculator', 'РљР°Р»СЊРєСѓР»СЏС‚РѕСЂ', 'secondary')}${actionButton('expense', 'РќРѕРІС‹Р№ СЂР°СЃС…РѕРґ')}</div>`)}
    <dl class="kpis" aria-label="РџРѕРєР°Р·Р°С‚РµР»Рё">
      ${metric('Р’С‹СЂСѓС‡РєР°', formatMoney(revenue()))}${metric('Р Р°СЃС…РѕРґС‹', formatMoney(expenses))}
      ${metric('РџСЂРёР±С‹Р»СЊ', formatMoney(profit()), true)}</dl>
    <div class="split-layout finance-layout">${chart()}<section class="panel records-panel"><div class="section-head"><h2>РћРїРµСЂР°С†РёРё</h2></div><ul class="records">
      ${demo.expenses.map((expense, index) => `<li class="record" style="--i:${index % 8}"><div><h3>${safe(expense.title)}</h3><p>Р Р°СЃС…РѕРґ</p></div><b>в€’${formatMoney(expense.amount)}</b></li>`).join('')}
      ${sales.map((product) => `<li class="record"><div><h3>${safe(product.name)}</h3><p>РџСЂРѕРґР°Р¶Р°</p></div><b class="positive">+${formatMoney(product.soldFor)}</b></li>`).join('')}
      <li class="record"><div><h3>Р”РµРјРѕ-РїСЂРѕРґР°Р¶Р°</h3></div><b class="positive">+${formatMoney(demoSales.at(-1))}</b></li></ul></section></div>`;
}

function analytics() {
  const saleCount = 7 + demo.products.filter((product) => product.status === 'sold').length;
  return `${pageHead('РђРЅР°Р»РёС‚РёРєР°')}
    <dl class="kpis" aria-label="РџРѕРєР°Р·Р°С‚РµР»Рё">${metric('РџСЂРѕРґР°Р¶Рё', `${number.format(saleCount)} С€С‚.`)}
    ${metric('РЎСЂРµРґРЅРёР№ С‡РµРє', formatMoney(revenue() / saleCount))}${metric('Р”РѕР»СЏ РїСЂРёР±С‹Р»Рё', `${number.format(Math.round(profit() / revenue() * 100))}%`, true)}</dl>
    <div class="split-layout finance-layout">${chart()}<section class="panel feature-panel">
      <h2>РђРЅР°Р»РёС‚РёРєР° MAX</h2><a class="button secondary" href="#plan">РџРѕСЃРјРѕС‚СЂРµС‚СЊ С‚Р°СЂРёС„С‹</a></section></div>`;
}

function plan() {
  return `${pageHead('РўР°СЂРёС„С‹', botLink('РћС‚РєСЂС‹С‚СЊ С‚Р°СЂРёС„С‹ РІ Р±РѕС‚Рµ', 'primary'))}
    <div class="plans">
      <section class="plan-card"><div class="section-head"><h2>FREE</h2><span class="plan-current">РўРµРєСѓС‰РёР№ С‚Р°СЂРёС„</span></div><p class="plan-price">0 <span>Stars</span></p>
      <ul><li>РЎРєР»Р°Рґ Рё С„РёРЅР°РЅСЃС‹</li><li>РЎРѕС…СЂР°РЅС‘РЅРЅС‹Рµ РїРѕРёСЃРєРё Avito</li></ul></section>
      <section class="plan-card"><h2>PRO</h2><p class="plan-price">299 <span>Stars / 30 РґРЅРµР№</span></p>
      <ul><li>РђРІС‚РѕРјР°С‚РёС‡РµСЃРєРёР№ РїРѕРёСЃРє РЅР° Avito</li><li>РђРЅР°Р»РёР· СЂС‹РЅРєР°</li></ul></section>
      <section class="plan-card plan-max"><h2>MAX</h2><p class="plan-price">599 <span>Stars / 30 РґРЅРµР№</span></p>
      <p class="plan-short">99 Stars Р·Р° 24 С‡Р°СЃР°</p><ul><li>Р Р°СЃС€РёСЂРµРЅРЅР°СЏ Р°РЅР°Р»РёС‚РёРєР°</li><li>РРЅСЃС‚СЂСѓРјРµРЅС‚С‹ AI</li></ul></section>
    </div>`;
}

const pages = { overview, warehouse, avito, finance, analytics, plan };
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
  document.title = `Archive Hunter Max вЂ” ${sections[id]}`;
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

function field(label, name, { type = 'text', placeholder = '', value = '', required = false, wide = false } = {}) {
  const spec = type === 'number' ? 'min="1" max="100000000" step="1" inputmode="numeric"' : 'maxlength="100"';
  return `<label class="field${wide ? ' wide' : ''}">${label}<input name="${name}" type="${type}" value="${safe(value)}" placeholder="${placeholder}" ${spec} ${required ? 'required' : ''}></label>`;
}

function openModal(title, body, origin, mode) {
  photoTransfer?.cancel();
  const originRect = origin?.getBoundingClientRect();
  const transfer = Boolean(originRect?.width && originRect.height && !reducedMotion.matches && origin.animate);
  modal.classList.toggle('product-dialog', Boolean(origin));
  modal.classList.toggle('transferring', transfer);
  modal.classList.toggle('command-dialog', mode === 'commands');
  modal.innerHTML = `<div class="dialog-body"><div class="dialog-head"><h2 id="modal-title">${safe(title)}</h2><button type="button" class="icon-button" data-action="close" aria-label="Р—Р°РєСЂС‹С‚СЊ">Р—Р°РєСЂС‹С‚СЊ</button></div>${body}</div>`;
  if (!modal.open) modal.showModal();
  const firstControl = modal.querySelector('input:not([type="hidden"])') || modal.querySelector('[data-action="close"]');
  firstControl.focus({ preventScroll: true });
  if (transfer) animateProductPhoto(originRect, modal.querySelector('.detail-img'));
}

const quickActions = [
  ['Р”РѕР±Р°РІРёС‚СЊ С‚РѕРІР°СЂ', 'add'],
  ['РџРѕРёСЃРє РїРѕ СЃРєР»Р°РґСѓ', 'search'],
  ['РќРѕРІС‹Р№ СЂР°СЃС…РѕРґ', 'expense'],
  ['РЎРѕС…СЂР°РЅРёС‚СЊ РїРѕРёСЃРє Avito', 'add-search'],
  ['РљР°Р»СЊРєСѓР»СЏС‚РѕСЂ РїСЂРёР±С‹Р»Рё', 'calculator'],
  ['РџР°Р»РёС‚СЂР°', 'themes'],
];

function openThemes() {
  const active = document.documentElement.dataset.theme;
  openModal('РџР°Р»РёС‚СЂР°', `<div class="palette-options">${Object.entries(themes).map(([id, [title]]) =>
    `<button type="button" class="palette-option" data-action="theme" data-id="${id}" aria-pressed="${active === id}">
    <span class="palette-swatch" data-swatch="${id}" aria-hidden="true"><i></i><i></i><i></i></span>
    <strong>${title}</strong></button>`).join('')}</div>`);
}

function openCalculator(item) {
  const input = (label, name, value, max, placeholder) => `<label class="field">${label}<input name="${name}" type="number" min="0" max="${max}" step="any" inputmode="decimal" value="${value ?? ''}" placeholder="${placeholder}"></label>`;
  openModal('РљР°Р»СЊРєСѓР»СЏС‚РѕСЂ РїСЂРёР±С‹Р»Рё', `<form class="form-grid" id="profit-calculator">
    ${input('Р—Р°РєСѓРїРєР°, в‚Ѕ', 'cost', item?.cost, 100000000, '4 800')}${input('РџСЂРѕРґР°Р¶Р°, в‚Ѕ', 'price', item?.price || undefined, 100000000, '7 900')}
    ${input('Р”РѕСЃС‚Р°РІРєР° Рё РїСЂРѕС‡РµРµ, в‚Ѕ', 'extra', 0, 100000000, '0')}${input('РљРѕРјРёСЃСЃРёСЏ, %', 'fee', 0, 99.99, '0')}
    <div class="calc-result field wide" id="calc-result" aria-live="polite"></div></form>`);
  updateCalculator();
}

function updateCalculator() {
  const form = modal.querySelector('#profit-calculator');
  const { cost, price, extra, fee } = form.elements;
  const valid = [cost, price, extra, fee].every((input) => input.validity.valid);
  const invested = Number(cost.value) + Number(extra.value);
  const rate = Number(fee.value) / 100;
  const margin = Number(price.value) * (1 - rate) - invested;
  const breakEven = Math.ceil(invested / (1 - rate));
  modal.querySelector('#calc-result').innerHTML = `<span>РћР¶РёРґР°РµРјР°СЏ РїСЂРёР±С‹Р»СЊ</span><strong>${valid && cost.value && price.value ? formatMoney(margin) : 'вЂ”'}</strong>
    <span>Р¦РµРЅР° Р±РµР· СѓР±С‹С‚РєР° ${valid && cost.value ? formatMoney(breakEven) : 'вЂ”'}</span>`;
}

function refreshCommands(query = '') {
  const terms = query.toLocaleLowerCase('ru').trim().split(/\s+/).filter(Boolean);
  const matches = (content) => terms.every((term) => content.toLocaleLowerCase('ru').includes(term));
  const categories = [
    ['РўРѕРІР°СЂС‹', terms.length ? demo.products.filter((item) => matches([item.name, item.brand, item.category, item.size].filter(Boolean).join(' '))).slice(0, 6).map((item) =>
      `<button class="command-option" type="button" data-action="product" data-id="${safe(item.id)}">${productImage(item)}<span>${safe(item.name)}</span><small>${productPrice(item)}</small></button>`) : []],
    ['Р”РµР№СЃС‚РІРёСЏ', quickActions.filter(([label]) => matches(label)).map(([label, action]) =>
      `<button class="command-option" type="button" data-action="${action}"><span>${label}</span></button>`)],
    ['Р Р°Р·РґРµР»С‹', Object.entries(sections).filter(([, label]) => matches(label)).map(([id, label]) =>
      `<a class="command-option" href="#${id}"><span>${label}</span></a>`)],
  ];
  modal.querySelector('#command-results').innerHTML = categories.filter(([, items]) => items.length).map(([label, items]) =>
    `<section class="command-group"><h3>${label}</h3>${items.join('')}</section>`).join('') || '<p class="command-empty">РќРёС‡РµРіРѕ РЅРµ РЅР°Р№РґРµРЅРѕ</p>';
}

function openCommands() {
  if (modal.open) return;
  openModal('Р‘С‹СЃС‚СЂС‹Р№ РїРѕРёСЃРє', `<label class="search-field command-field">
    <input id="command-query" type="search" aria-label="РџРѕРёСЃРє С‚РѕРІР°СЂРѕРІ, СЂР°Р·РґРµР»РѕРІ Рё РґРµР№СЃС‚РІРёР№" placeholder="РўРѕРІР°СЂ, СЂР°Р·РґРµР» РёР»Рё РґРµР№СЃС‚РІРёРµ" autocomplete="off"></label>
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
  return `<form class="form-grid" data-form="${type}">${body}<div class="form-footer"><button type="button" data-action="close" class="button secondary">РћС‚РјРµРЅР°</button><button type="submit" class="button primary">${label}</button></div></form>`;
}

function addProduct() {
  openModal('Р”РѕР±Р°РІРёС‚СЊ С‚РѕРІР°СЂ', form('product',
    field('РќР°Р·РІР°РЅРёРµ', 'name', { placeholder: 'Nike Tech Fleece', required: true, wide: true }) +
    field('Р‘СЂРµРЅРґ', 'brand', { placeholder: 'Nike' }) + field('РљР°С‚РµРіРѕСЂРёСЏ', 'category', { placeholder: 'РҐСѓРґРё' }) +
    field('Р Р°Р·РјРµСЂ', 'size', { placeholder: 'L' }) + field('РЎРѕСЃС‚РѕСЏРЅРёРµ', 'condition', { placeholder: 'РћС‚Р»РёС‡РЅРѕРµ' }) +
    field('Р—Р°РєСѓРїРєР°, в‚Ѕ', 'cost', { type: 'number', required: true }) + field('РџР»Р°РЅ РїСЂРѕРґР°Р¶Рё, в‚Ѕ', 'price', { type: 'number' }), 'РЎРѕС…СЂР°РЅРёС‚СЊ С‚РѕРІР°СЂ'));
}

function showProduct(product, origin) {
  const sold = product.status === 'sold';
  const price = sold ? formatMoney(product.soldFor) : product.price ? formatMoney(product.price) : 'РќРµ СѓРєР°Р·Р°РЅР°';
  const details = [product.brand, product.category, product.size].filter(Boolean).join(' В· ');
  openModal(product.name, `${productImage(product, 'detail-img')}<div class="detail-body">
    <div class="detail-heading"><span class="item-state">${sold ? 'РџСЂРѕРґР°РЅ' : 'Р’ РЅР°Р»РёС‡РёРё'}</span>${details ? `<p>${safe(details)}</p>` : ''}</div>
    <dl class="detail-values"><div><dt>Р—Р°РєСѓРїРєР°</dt><dd>${formatMoney(product.cost)}</dd></div>
    <div><dt>${sold ? 'Р¦РµРЅР° РїСЂРѕРґР°Р¶Рё' : 'РџР»Р°РЅ РїСЂРѕРґР°Р¶Рё'}</dt><dd>${price}</dd></div>
    ${product.condition ? `<div><dt>РЎРѕСЃС‚РѕСЏРЅРёРµ</dt><dd>${safe(product.condition)}</dd></div>` : ''}</dl>
    ${!sold ? `<div class="form-footer"><button class="button secondary" type="button" data-action="product-calc" data-id="${safe(product.id)}">Р Р°СЃСЃС‡РёС‚Р°С‚СЊ РїСЂРёР±С‹Р»СЊ</button><button class="button primary" type="button" data-action="sell" data-id="${safe(product.id)}">РћС‚РјРµС‚РёС‚СЊ РїСЂРѕРґР°Р¶Сѓ</button></div>` : ''}</div>`, origin);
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
  const fields = Object.fromEntries([...new FormData(element)].map(([key, value]) => [key, String(value).trim()]));
  let message;
  if (type === 'product') {
    if (!fields.name) { element.elements.name.focus(); return; }
    demo.products = [{ ...fields, id: makeID(), cost: Number(fields.cost), price: Number(fields.price), status: 'stock' }, ...demo.products];
    warehouseQuery = '';
    warehouseStatus = 'all';
    message = 'РўРѕРІР°СЂ РґРѕР±Р°РІР»РµРЅ РЅР° РґРµРјРѕ-СЃРєР»Р°Рґ';
  } else if (type === 'sale') {
    const product = demo.products.find((item) => item.id === fields.id);
    if (!product || product.status !== 'stock') return;
    product.status = 'sold';
    product.soldFor = Number(fields.amount);
    message = 'РџСЂРѕРґР°Р¶Р° Р·Р°РїРёСЃР°РЅР°';
  } else if (type === 'search') {
    if (!fields.query) { element.elements.query.focus(); return; }
    demo.searches.unshift({ id: makeID(), query: fields.query, region: fields.region || 'Р’СЃСЏ Р РѕСЃСЃРёСЏ', cap: Number(fields.cap) });
    message = 'РџРѕРёСЃРє СЃРѕС…СЂР°РЅС‘РЅ';
  } else if (type === 'expense') {
    if (!fields.title) { element.elements.title.focus(); return; }
    demo.expenses.unshift({ title: fields.title, amount: Number(fields.amount) });
    message = 'Р Р°СЃС…РѕРґ Р·Р°РїРёСЃР°РЅ';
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

function handleAction(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const { action, id } = button.dataset;
  if (action === 'add') addProduct();
  else if (action === 'commands') openCommands();
  else if (action === 'themes') openThemes();
  else if (action === 'theme') {
    setTheme(id);
    modal.querySelectorAll('.palette-option').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
  } else if (action === 'calculator') openCalculator();
  else if (action === 'offer-calc' || action === 'product-calc') {
    const items = action === 'offer-calc' ? demoListings : demo.products;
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
  } else if (action === 'chart-week' || action === 'chart-month') changePeriod(action, button);
  else if (action === 'chart-value') {
    const pressed = button.getAttribute('aria-pressed') === 'true';
    button.parentElement.querySelectorAll('button').forEach((item) => item.setAttribute('aria-pressed', String(!pressed && item === button)));
  }
  else if (action === 'close') modal.close();
  else if (action === 'product' || action === 'sell') {
    const product = demo.products.find((item) => item.id === id);
    if (!product) return;
    if (action === 'product') showProduct(product, button.querySelector('.product-img'));
    else openModal('РћС‚РјРµС‚РёС‚СЊ РїСЂРѕРґР°Р¶Сѓ', form('sale', `<input type="hidden" name="id" value="${safe(id)}">` +
      field('Р¦РµРЅР° РїСЂРѕРґР°Р¶Рё, в‚Ѕ', 'amount', { type: 'number', required: true, wide: true }), 'Р—Р°РїРёСЃР°С‚СЊ РїСЂРѕРґР°Р¶Сѓ'));
  } else if (action === 'add-search') {
    openModal('РќРѕРІС‹Р№ РїРѕРёСЃРє', form('search', field('Р—Р°РїСЂРѕСЃ', 'query', { placeholder: 'Nike Tech Fleece', value: marketSearch.query, required: true, wide: true }) +
      field('Р РµРіРёРѕРЅ', 'region', { placeholder: 'Р’СЃСЏ Р РѕСЃСЃРёСЏ', value: marketSearch.region }) + field('Р¦РµРЅР° РґРѕ, в‚Ѕ', 'cap', { type: 'number', value: marketSearch.cap || '' }), 'РЎРѕС…СЂР°РЅРёС‚СЊ РїРѕРёСЃРє'));
  } else if (action === 'remove-search') {
    demo.searches = demo.searches.filter((item) => item.id !== id);
    persist();
    render();
    notify('РџРѕРёСЃРє СѓРґР°Р»С‘РЅ');
  } else if (action === 'expense') {
    openModal('РќРѕРІС‹Р№ СЂР°СЃС…РѕРґ', form('expense', field('РћРїРёСЃР°РЅРёРµ', 'title', { placeholder: 'Р”РѕСЃС‚Р°РІРєР° РёР»Рё СѓРїР°РєРѕРІРєР°', required: true, wide: true }) +
      field('РЎСѓРјРјР°, в‚Ѕ', 'amount', { type: 'number', required: true, wide: true }), 'Р—Р°РїРёСЃР°С‚СЊ СЂР°СЃС…РѕРґ'));
  }
}

restoreTheme();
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
});
modal.addEventListener('click', (event) => {
  if (event.target.closest('a.command-option')) modal.close();
});
page.addEventListener('input', (event) => {
  if (event.target.id !== 'warehouse-search') return;
  warehouseQuery = event.target.value;
  refreshWarehouse();
});
page.addEventListener('submit', (event) => {
  if (event.target.id !== 'market-form') return;
  event.preventDefault();
  const values = new FormData(event.target);
  marketSearch = { query: values.get('query').trim(), region: values.get('region').trim(), cap: Number(values.get('cap')) };
  page.querySelector('#market-results').innerHTML = marketResults();
});
