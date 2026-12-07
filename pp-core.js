window.PP = (function () {
  const C = { navy: '#1F3A5F', terra: '#B5533C', sage: '#5E8C6A', ochre: '#C49A2C', slate: '#7A8794', ink: '#1D1D1F', mut: '#7A7568', rule: '#D9D2C1', grid: '#E7E0CF' };
  const inr = (v) => {
    if (v == null || isNaN(v)) return '—';
    const a = Math.abs(v), s = v < 0 ? '−' : '';
    if (a >= 1e7) return s + '₹' + (a / 1e7).toFixed(2) + ' Cr';
    if (a >= 1e5) return s + '₹' + (a / 1e5).toFixed(2) + ' L';
    return s + '₹' + Math.round(a).toLocaleString('en-IN');
  };
  const int = (v) => (v == null || isNaN(v) ? '—' : Math.round(v).toLocaleString('en-IN'));
  const pct = (v) => (v == null || isNaN(v) ? '—' : (+v).toFixed(1) + '%');
  const chg = (v) => (v == null || isNaN(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + '%');
  const dec3 = (v) => (v == null || isNaN(v) ? '—' : (+v).toFixed(3));
  const dec2 = (v) => (v == null || isNaN(v) ? '—' : (+v).toFixed(2));
  const pval = (v) => (v == null || isNaN(v) ? '—' : v < 0.001 ? '< 0.001' : (+v).toFixed(3));
  const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
  const fmts = { inr, int, pct, chg, dec3, dec2, pval, raw: (v) => (v == null ? '—' : String(v)) };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthLab = (m) => MON[+m.slice(5, 7) - 1] + ' ' + m.slice(2, 4);
  const scope = (o, p, skip) => (skip === 'year' || !p.year || o.year === String(p.year)) && (skip === 'cat' || !p.category || o.cat === p.category) && (skip === 'region' || !p.region || o.region === p.region);
  function group(rows, keyFn) {
    const m = new Map();
    rows.forEach((o) => { const k = keyFn(o); let g = m.get(k); if (!g) { g = { name: k, sales: 0, profit: 0, orders: 0, disc: 0 }; m.set(k, g); } g.sales += o.sales; g.profit += o.profit; g.orders += 1; g.disc += o.disc; });
    const tot = [...m.values()].reduce((s, g) => s + g.sales, 0);
    return [...m.values()].map((g) => ({ name: g.name, sales: g.sales, profit: r2(g.profit), orders: g.orders, margin_pct: g.sales ? r2((g.profit / g.sales) * 100) : 0, share_pct: tot ? r1((g.sales / tot) * 100) : 0 })).sort((a, b) => b.sales - a.sales);
  }
  function quadrants(rows) {
    if (!rows.length) return rows;
    const ms = d3.median(rows, (r) => r.sales), mm = d3.median(rows, (r) => r.margin_pct);
    return rows.map((r) => ({ ...r, quadrant: r.sales >= ms ? (r.margin_pct >= mm ? 'Stars' : 'Volume traps') : (r.margin_pct >= mm ? 'Margin gems' : 'Watch list'), median_sales: ms, median_margin: mm }));
  }
  function tip(el) {
    let t = el.querySelector(':scope > .pp-tip');
    if (!t) { t = document.createElement('div'); t.className = 'pp-tip'; el.appendChild(t); }
    return {
      show(lines, ev) {
        t.replaceChildren(...lines.map(([a, b]) => { const d = document.createElement('div'); const s1 = document.createElement('span'); s1.textContent = a; const s2 = document.createElement('span'); s2.textContent = b == null ? '' : b; d.append(s1, s2); return d; }));
        t.style.display = 'block';
        const r = el.getBoundingClientRect();
        let x = ev.clientX - r.left + 14, y = ev.clientY - r.top + 14;
        if (x + t.offsetWidth > r.width) x = Math.max(0, ev.clientX - r.left - t.offsetWidth - 14);
        if (y + t.offsetHeight > r.height + 40) y = Math.max(0, ev.clientY - r.top - t.offsetHeight - 10);
        t.style.left = x + 'px'; t.style.top = y + 'px';
      },
      hide() { t.style.display = 'none'; },
    };
  }
  function measure(svg, texts, cls) { const g = svg.append('g'); let w = 0; texts.forEach((s) => { const t = g.append('text').attr('class', cls || '').text(s); w = Math.max(w, t.node().getComputedTextLength() || String(s).length * 6.5); }); g.remove(); return w; }
  function notReady(el, d) {
    if (d.status === 'ok') return false;
    if (d.status === 'loading') { el.classList.add('dash-skeleton'); return true; }
    el.classList.remove('dash-skeleton');
    if (d.status === 'error' || d.status === 'missing') { const p = document.createElement('p'); p.className = 'pp-fail'; p.textContent = 'This chart failed to load.'; el.replaceChildren(p); }
    else el.replaceChildren(document.createTextNode('—'));
    return true;
  }
  function legend(el, series) { const lg = document.createElement('div'); lg.className = 'pp-legend'; series.forEach((s) => { const sp = document.createElement('span'); const i = document.createElement('i'); i.style.background = s.color; if (s.line) i.className = 'ln'; sp.append(i, document.createTextNode(s.name)); lg.append(sp); }); el.append(lg); }
  return { C, inr, int, pct, chg, dec3, pval, r1, r2, fmts, MON, monthLab, scope, group, quadrants, tip, measure, notReady, legend };
})();

/* ---------- Calculations ---------- */
dash.calc('orders', { inputs: ['raw'], title: 'Orders, typed',
  fn: (raw) => raw.map((r) => ({ id: r['Order ID'], customer: r['Customer Name'], cat: r.Category, sub: r['Sub Category'], city: r.City, region: r.Region, state: r.State, date: r.Order_Date_ISO, year: String(r.Order_Date_ISO).slice(0, 4), month: String(r.Order_Date_ISO).slice(0, 7), sales: +r.Sales, disc: +r.Discount, profit: +r.Profit })) });

dash.calc('profile', { inputs: ['orders'], title: 'Dataset profile',
  fn: (orders) => {
    const u = (f) => new Set(orders.map(f)).size;
    const cityRegions = d3.rollup(orders, (v) => new Set(v.map((o) => o.region)).size, (o) => o.city);
    return [{ orders: orders.length, cities: u((o) => o.city), north_rows: orders.filter((o) => o.region === 'North').length, cities_multi_region: [...cityRegions.values()].filter((n) => n > 1).length, min_profit: d3.min(orders, (o) => o.profit) }];
  } });

dash.calc('overview', { inputs: ['orders'], title: 'Full-sample totals',
  fn: (orders) => { const s = d3.sum(orders, (o) => o.sales), p = d3.sum(orders, (o) => o.profit); return [{ sales: s, profit: PP.r2(p), margin_pct: PP.r1((p / s) * 100), orders: orders.length }]; } });

dash.calc('kpi', { inputs: ['orders'], title: 'Headline figures',
  fn: (orders) => {
    const p = dash.params(); const r = orders.filter((o) => PP.scope(o, p));
    const s = d3.sum(r, (o) => o.sales), pr = d3.sum(r, (o) => o.profit);
    return [{ sales: s, profit: PP.r2(pr), margin_pct: s ? PP.r1((pr / s) * 100) : 0, orders: r.length, aov: r.length ? PP.r2(s / r.length) : 0, avg_disc_pct: r.length ? PP.r1((d3.sum(r, (o) => o.disc) / r.length) * 100) : 0 }];
  } });

dash.calc('annual', { inputs: ['orders'], title: 'Annual sales and growth',
  fn: (orders) => {
    const p = dash.params(); const r = orders.filter((o) => PP.scope(o, p, 'year'));
    const g = d3.rollups(r, (v) => ({ sales: d3.sum(v, (o) => o.sales), profit: d3.sum(v, (o) => o.profit) }), (o) => o.year).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    return g.map(([y, v], i) => ({ year: y, sales: v.sales, profit: PP.r2(v.profit), growth_pct: i ? PP.r1(((v.sales - g[i - 1][1].sales) / g[i - 1][1].sales) * 100) : null }));
  } });

dash.calc('cagr', { inputs: ['annual'], title: 'CAGR in view',
  fn: (annual) => (annual.length > 1 ? PP.r1((Math.pow(annual[annual.length - 1].sales / annual[0].sales, 1 / (annual.length - 1)) - 1) * 100) : null) });

dash.calc('cagr_all', { inputs: ['stats'], title: 'CAGR, full sample (%)',
  fn: (stats) => { const r = stats.find((x) => x.statistic === 'CAGR of annual sales 2015 to 2018'); return r ? Math.round(r.value * 1000) / 10 : null; } });

dash.calc('monthly', { inputs: ['orders'], title: 'Monthly sales with linear trend',
  fn: (orders) => {
    const p = dash.params(); const r = orders.filter((o) => PP.scope(o, p));
    const g = d3.rollups(r, (v) => d3.sum(v, (o) => o.sales), (o) => o.month).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const n = g.length, xs = d3.range(n), ys = g.map((d) => d[1]);
    const mx = d3.mean(xs), my = d3.mean(ys);
    const b = n > 1 ? d3.sum(xs, (x, i) => (x - mx) * (ys[i] - my)) / d3.sum(xs, (x) => (x - mx) ** 2) : 0;
    return g.map(([m, s], i) => ({ month: m, sales: s, trend: Math.round(my + b * (i - mx)) }));
  } });

dash.calc('season', { inputs: ['orders'], title: 'Seasonality index',
  fn: (orders) => {
    const p = dash.params(); const r = orders.filter((o) => PP.scope(o, p));
    const s = d3.range(1, 13).map((m) => d3.sum(r.filter((o) => +o.month.slice(5, 7) === m), (o) => o.sales));
    const avg = d3.mean(s) || 1;
    return s.map((v, i) => ({ month: PP.MON[i], sales: v, index: Math.round((v / avg) * 100) }));
  } });

dash.calc('by_cat', { inputs: ['orders'], title: 'Categories',
  fn: (orders) => { const p = dash.params(); return PP.group(orders.filter((o) => PP.scope(o, p, 'cat')), (o) => o.cat).map((g) => ({ category: g.name, sales: g.sales, profit: g.profit, margin_pct: g.margin_pct, share_pct: g.share_pct, orders: g.orders })); } });

dash.calc('hhi_cat', { inputs: ['by_cat'], title: 'Category HHI', fn: (by_cat) => { const t = d3.sum(by_cat, (r) => r.sales); return t ? Math.round(d3.sum(by_cat, (r) => ((r.sales / t) * 100) ** 2)) : null; } });

dash.calc('by_region', { inputs: ['orders'], title: 'Regions',
  fn: (orders) => { const p = dash.params(); return PP.group(orders.filter((o) => PP.scope(o, p, 'region')), (o) => o.region).map((g) => ({ region: g.name, sales: g.sales, profit: g.profit, margin_pct: g.margin_pct, share_pct: g.share_pct, orders: g.orders })); } });

dash.calc('subcats', { inputs: ['orders'], title: 'Sub-categories with quadrant',
  fn: (orders) => {
    const p = dash.params(); const r = orders.filter((o) => PP.scope(o, p));
    const cat = new Map(orders.map((o) => [o.sub, o.cat]));
    return PP.quadrants(PP.group(r, (o) => o.sub)).map((g) => ({ subcategory: g.name, category: cat.get(g.name), sales: g.sales, profit: g.profit, margin_pct: g.margin_pct, share_pct: g.share_pct, orders: g.orders, quadrant: g.quadrant, median_sales: g.median_sales, median_margin: g.median_margin }));
  } });

dash.calc('by_city', { inputs: ['orders'], title: 'Cities with quadrant',
  fn: (orders) => { const p = dash.params(); return PP.quadrants(PP.group(orders.filter((o) => PP.scope(o, p)), (o) => o.city)).map((g) => ({ city: g.name, sales: g.sales, profit: g.profit, margin_pct: g.margin_pct, share_pct: g.share_pct, orders: g.orders, quadrant: g.quadrant, median_sales: g.median_sales, median_margin: g.median_margin })); } });

dash.calc('city_gini', { inputs: ['by_city'], title: 'City Gini',
  fn: (by_city) => { const x = by_city.map((r) => r.sales).sort((a, b) => a - b); const n = x.length, s = d3.sum(x); return n && s ? Math.round((d3.sum(x, (v, i) => (2 * (i + 1) - n - 1) * v) / (n * s)) * 1000) / 1000 : null; } });

dash.calc('margin_spread', { inputs: ['by_city'], title: 'City margin spread',
  fn: (by_city) => [{ min_margin: d3.min(by_city, (r) => r.margin_pct), max_margin: d3.max(by_city, (r) => r.margin_pct), spread_pts: PP.r2(d3.max(by_city, (r) => r.margin_pct) - d3.min(by_city, (r) => r.margin_pct)) }] });

dash.calc('disc_grid', { inputs: ['orders'], title: 'Discount by margin grid',
  fn: (orders) => {
    const p = dash.params(); const m = new Map();
    orders.filter((o) => PP.scope(o, p)).forEach((o) => { const d = Math.round(o.disc * 100); const b = Math.floor(((o.profit / o.sales) * 100) / 2.5) * 2.5; const k = d + '|' + b; m.set(k, (m.get(k) || 0) + 1); });
    return [...m].map(([k, n]) => ({ disc_pct: +k.split('|')[0], margin_band: +k.split('|')[1], orders: n }));
  } });

dash.calc('disc_bands', { inputs: ['orders'], title: 'Discount bands',
  fn: (orders) => {
    const p = dash.params(); const r = orders.filter((o) => PP.scope(o, p));
    const bands = [['10–15%', 0.1, 0.15], ['16–20%', 0.16, 0.2], ['21–25%', 0.21, 0.25], ['26–30%', 0.26, 0.3], ['31–35%', 0.31, 0.35]];
    return bands.map(([lab, lo, hi]) => { const v = r.filter((o) => o.disc >= lo - 1e-9 && o.disc <= hi + 1e-9); const s = d3.sum(v, (o) => o.sales), pr = d3.sum(v, (o) => o.profit); return { band: lab, orders: v.length, sales: s, margin_pct: s ? PP.r2((pr / s) * 100) : null, avg_profit: v.length ? PP.r2(pr / v.length) : null }; });
  } });

dash.calc('disc_r', { inputs: ['orders'], title: 'Discount vs profit correlation in view',
  fn: (orders) => {
    const p = dash.params(); const r = orders.filter((o) => PP.scope(o, p));
    const mx = d3.mean(r, (o) => o.disc), my = d3.mean(r, (o) => o.profit);
    const sxy = d3.sum(r, (o) => (o.disc - mx) * (o.profit - my)), sxx = d3.sum(r, (o) => (o.disc - mx) ** 2), syy = d3.sum(r, (o) => (o.profit - my) ** 2);
    return sxx && syy ? Math.round((sxy / Math.sqrt(sxx * syy)) * 1000) / 1000 : null;
  } });
