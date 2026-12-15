'use strict';

const dayMs = 86_400_000;
const stockAgeLimit = 30;

function daysBetween(start, end = Date.now()) {
  if (!start || !end) return null;
  const days = (Number(end) - Number(start)) / dayMs;
  return Number.isFinite(days) && days >= 0 ? Math.floor(days) : null;
}

function itemEconomics(item, salePrice) {
  const cost = Number(item.cost) || 0;
  const overhead = (Number(item.delivery) || 0) + (Number(item.packing) || 0);
  const commissionRate = (Number(item.fee) || 0) / 100;
  const net = Math.round(salePrice * (1 - commissionRate) * 100) / 100;
  return {
    expenses: salePrice - net + overhead,
    profit: Math.round((net - overhead - cost) * 100) / 100,
    maxCost: Math.floor(Math.round((net - overhead - (Number(item.targetProfit) || 0)) * 100) / 100),
    breakEven: Math.ceil((cost + overhead) / (1 - commissionRate)),
  };
}

function avitoListingUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !['avito.ru', 'www.avito.ru', 'm.avito.ru'].includes(url.hostname) ||
        url.username || url.password || url.port || url.pathname === '/') return '';
    url.hostname = 'www.avito.ru';
    url.hash = '';
    url.search = '';
    return url.href;
  } catch {
    return '';
  }
}

function matchesSearch(item, search) {
  const words = String(search.query || '').toLocaleLowerCase('ru').trim().split(/\s+/).filter(Boolean);
  const name = `${item.name} ${item.brand || ''} ${item.category || ''}`.toLocaleLowerCase('ru');
  const region = String(search.region || '').toLocaleLowerCase('ru').trim();
  return words.every((word) => name.includes(word)) &&
    (!search.cap || item.cost <= search.cap) &&
    (!region || region === 'вся россия' || String(item.region || '').toLocaleLowerCase('ru').includes(region));
}

function saleGroups(sales, key, fallback) {
  const groups = new Map();
  for (const item of sales) {
    const label = String(item[key] || '').trim() || fallback;
    const groupKey = label.toLocaleLowerCase('ru');
    let group = groups.get(groupKey);
    if (!group) {
      group = { label, count: 0, revenue: 0, profit: 0, datedSales: 0, days: 0 };
      groups.set(groupKey, group);
    }
    group.count++;
    group.revenue += Number(item.soldFor);
    group.profit += itemEconomics(item, item.soldFor).profit;
    const days = daysBetween(item.purchasedAt, item.soldAt);
    if (days !== null) {
      group.datedSales++;
      group.days += days;
    }
  }
  return [...groups.values()].sort((a, b) => b.profit - a.profit || b.count - a.count);
}
