(function () {
  const { C, inr, int, pct, fmts, monthLab, tip, measure, notReady, legend } = PP;
  const QC = { Stars: C.navy, 'Volume traps': C.terra, 'Margin gems': C.sage, 'Watch list': C.slate };

  function pickRow(el, rows) {
    if (el.dataset.row != null) return rows[+el.dataset.row];
    if (el.dataset.where) { const conds = el.dataset.where.split('&').map((c) => c.split('=').map(decodeURIComponent)); return rows.find((r) => conds.every(([k, v]) => String(r[k]) === v)); }
    return rows[0];
  }
  dash.draw('kv', (el) => {
    const d = dash.data(el.dataset.source);
    if (d.status === 'loading') { el.classList.add('dash-skeleton'); return; }
    el.classList.remove('dash-skeleton');
    if (d.status !== 'ok' || d.data == null) { el.textContent = '—'; return; }
    let v = d.data;
    if (el.dataset.field) { const row = Array.isArray(v) ? pickRow(el, v) : v; v = row ? row[el.dataset.field] : null; }
    el.textContent = (fmts[el.dataset.fmt] || fmts.raw)(v);
  });
  dash.draw('scope', (el) => { const p = dash.params(); el.textContent = 'Figures in view: ' + (p.year || 'all years (2015–2018)') + ' · ' + (p.category || 'all categories') + ' · ' + (p.region ? p.region + ' region' : 'all regions'); });

  function svgFor(el, H, aria) { const W = Math.max(260, el.clientWidth); return { W, svg: d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', aria) }; }
  function yAxis(svg, y, ticks, x0, x1, fmt) { ticks.forEach((t) => { svg.append('line').attr('x1', x0).attr('x2', x1).attr('y1', y(t)).attr('y2', y(t)).style('stroke', C.grid); svg.append('text').attr('x', x0 - 8).attr('y', y(t)).attr('text-anchor', 'end').attr('dominant-baseline', 'middle').text(fmt(t)); }); }

  function vbar(el, rows, o) {
    el.replaceChildren(); el.classList.remove('dash-skeleton');
    const T = tip(el); const H = o.height || 240;
    const { W, svg } = svgFor(el, H, o.aria);
    const y0 = d3.scaleLinear().domain([0, (d3.max(rows, (r) => r[o.key]) || 1) * 1.12]).nice(4);
    const m = { l: measure(svg, y0.ticks(4).map(o.fmt || inr)) + 12, r: 8, t: o.ref != null ? 30 : 16, b: 24 };
    const x = d3.scaleBand().domain(rows.map((r) => r[o.label])).range([m.l, W - m.r]).padding(0.28);
    const y = y0.range([H - m.b, m.t]);
    yAxis(svg, y, y0.ticks(4), m.l, W - m.r, o.fmt || inr);
    if (o.ref != null) { svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(o.ref)).attr('y2', y(o.ref)).style('stroke', C.ink).style('stroke-dasharray', '4 3'); svg.append('text').attr('class', 'note').attr('x', W - m.r).attr('y', 10).attr('text-anchor', 'end').text('Dashed line: ' + o.refLabel); }
    rows.forEach((r) => {
      svg.append('rect').attr('x', x(r[o.label])).attr('y', y(r[o.key])).attr('width', x.bandwidth()).attr('height', Math.max(1, y(0) - y(r[o.key]))).style('fill', o.color ? o.color(r) : C.navy)
        .on('mousemove', (ev) => T.show(o.tip(r), ev)).on('mouseleave', T.hide);
      const lab = o.top ? o.top(r) : null;
      if (lab && x.bandwidth() > 22) svg.append('text').attr('class', 'v').attr('x', x(r[o.label]) + x.bandwidth() / 2).attr('y', y(r[o.key]) - 5).attr('text-anchor', 'middle').text(lab);
      svg.append('text').attr('x', x(r[o.label]) + x.bandwidth() / 2).attr('y', H - 6).attr('text-anchor', 'middle').text(r[o.label]);
    });
  }

  function hbar(el, rows, o) {
    el.replaceChildren(); el.classList.remove('dash-skeleton');
    const T = tip(el); const W = Math.max(260, el.clientWidth); const rowH = 22;
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', rows.length * rowH + 4).attr('role', 'img').attr('aria-label', o.aria);
    const lw = Math.min(measure(svg, rows.map((r) => String(r[o.label]))) + 12, W * 0.4);
    const vw = measure(svg, rows.map((r) => o.valText(r)), 'v') + 10;
    const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => r[o.key]) || 1]).range([0, Math.max(40, W - lw - vw)]);
    rows.forEach((r, i) => {
      const g = svg.append('g').attr('transform', 'translate(0,' + (i * rowH + 2) + ')');
      const dim = o.dim && o.dim(r);
      g.append('text').attr('class', o.hl && o.hl(r) ? 'hl' : '').attr('x', lw - 8).attr('y', 8).attr('text-anchor', 'end').attr('dominant-baseline', 'middle').text(r[o.label]);
      const w = Math.max(1, x(r[o.key]));
      g.append('rect').attr('x', lw).attr('y', 1).attr('width', w).attr('height', 14).style('fill', o.color ? o.color(r) : C.navy).style('opacity', dim ? 0.3 : 1).on('mousemove', (ev) => T.show(o.tip(r), ev)).on('mouseleave', T.hide);
      g.append('text').attr('class', 'v').attr('x', lw + w + 5).attr('y', 8).attr('dominant-baseline', 'middle').text(o.valText(r));
    });
  }

  dash.draw('ch_annual', (el) => {
    const d = dash.data('annual'); if (notReady(el, d)) return;
    vbar(el, d.data, { label: 'year', key: 'sales', aria: 'Annual sales with year-on-year growth', top: (r) => inr(r.sales) + (r.growth_pct != null ? '  (' + PP.chg(r.growth_pct) + ')' : ''), tip: (r) => [[r.year, ''], ['Sales', inr(r.sales)], ['Profit', inr(r.profit)], ['Growth vs prior year', r.growth_pct == null ? 'n/a' : PP.chg(r.growth_pct)]] });
  });

  dash.draw('ch_monthly', (el) => {
    const d = dash.data('monthly'); if (notReady(el, d)) return;
    const rows = d.data;
    el.replaceChildren(); el.classList.remove('dash-skeleton');
    const T = tip(el);
    legend(el, [{ name: 'Monthly sales', color: C.navy, line: true }, { name: 'Linear trend', color: C.terra, line: true }]);
    const H = 250; const { W, svg } = svgFor(el, H, 'Monthly sales with a fitted linear trend');
    const y0 = d3.scaleLinear().domain([0, d3.max(rows, (r) => Math.max(r.sales, r.trend)) * 1.05]).nice(4);
    const m = { l: measure(svg, y0.ticks(4).map(inr)) + 12, r: 10, t: 8, b: 24 };
    const x = d3.scalePoint().domain(rows.map((r) => r.month)).range([m.l, W - m.r]).padding(0.3);
    const y = y0.range([H - m.b, m.t]);
    yAxis(svg, y, y0.ticks(4), m.l, W - m.r, inr);
    const step = Math.max(1, Math.ceil(rows.length / Math.max(2, Math.floor((W - m.l - m.r) / 52))));
    rows.forEach((r, i) => { if (i % step === 0) svg.append('text').attr('x', x(r.month)).attr('y', H - 6).attr('text-anchor', 'middle').text(monthLab(r.month)); });
    svg.append('path').datum(rows).attr('d', d3.line().x((r) => x(r.month)).y((r) => y(r.sales))).style('fill', 'none').style('stroke', C.navy).style('stroke-width', 2);
    svg.selectAll(null).data(rows).enter().append('circle').attr('cx', (r) => x(r.month)).attr('cy', (r) => y(r.sales)).attr('r', 2.4).style('fill', C.navy);
    svg.append('path').datum(rows).attr('d', d3.line().x((r) => x(r.month)).y((r) => y(r.trend))).style('fill', 'none').style('stroke', C.terra).style('stroke-width', 2).style('stroke-dasharray', '6 4');
    const rule = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).style('stroke', C.mut).style('stroke-dasharray', '2 3').style('opacity', 0);
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', Math.max(0, W - m.l - m.r)).attr('height', H - m.t - m.b).style('fill', 'transparent')
      .on('mousemove', (ev) => { const [px] = d3.pointer(ev); let b = rows[0], bd = Infinity; rows.forEach((r) => { const dd = Math.abs(x(r.month) - px); if (dd < bd) { bd = dd; b = r; } }); rule.attr('x1', x(b.month)).attr('x2', x(b.month)).style('opacity', 1); T.show([[monthLab(b.month), ''], ['Sales', inr(b.sales)], ['Trend', inr(b.trend)]], ev); })
      .on('mouseleave', () => { rule.style('opacity', 0); T.hide(); });
  });

  dash.draw('ch_season', (el) => {
    const d = dash.data('season'); if (notReady(el, d)) return;
    vbar(el, d.data, { label: 'month', key: 'index', fmt: (v) => String(v), aria: 'Seasonality index by calendar month', ref: 100, refLabel: '100 = average month', color: (r) => (r.index >= 120 ? C.terra : r.index < 80 ? C.slate : C.navy), top: (r) => String(r.index), tip: (r) => [[r.month, ''], ['Index', String(r.index)], ['Sales', inr(r.sales)]] });
  });

  const catDim = (r) => { const c = dash.params().category; return c && r.category !== c; };
  dash.draw('ch_cat', (el) => { const d = dash.data('by_cat'); if (notReady(el, d)) return; hbar(el, d.data, { label: 'category', key: 'sales', aria: 'Sales and share by category', dim: catDim, hl: (r) => dash.params().category === r.category, valText: (r) => inr(r.sales) + '  ·  ' + pct(r.share_pct), tip: (r) => [[r.category, ''], ['Sales', inr(r.sales)], ['Share', pct(r.share_pct)], ['Profit', inr(r.profit)], ['Margin', pct(r.margin_pct)]] }); });
  dash.draw('ch_region', (el) => { const d = dash.data('by_region'); if (notReady(el, d)) return; hbar(el, d.data, { label: 'region', key: 'sales', aria: 'Sales by region', dim: (r) => { const g = dash.params().region; return g && r.region !== g; }, color: (r) => (r.region === 'North' ? C.slate : C.navy), valText: (r) => inr(r.sales) + '  ·  ' + pct(r.share_pct), tip: (r) => [[r.region, ''], ['Sales', inr(r.sales)], ['Share', pct(r.share_pct)], ['Orders', int(r.orders)], ['Margin', pct(r.margin_pct)]] }); });
  dash.draw('ch_catprofit', (el) => { const d = dash.data('by_cat'); if (notReady(el, d)) return; hbar(el, [...d.data].sort((a, b) => b.profit - a.profit), { label: 'category', key: 'profit', aria: 'Profit by category', dim: catDim, color: () => C.sage, valText: (r) => inr(r.profit) + '  ·  ' + pct(r.margin_pct), tip: (r) => [[r.category, ''], ['Profit', inr(r.profit)], ['Margin', pct(r.margin_pct)]] }); });
  dash.draw('ch_regprofit', (el) => { const d = dash.data('by_region'); if (notReady(el, d)) return; hbar(el, [...d.data].sort((a, b) => b.profit - a.profit), { label: 'region', key: 'profit', aria: 'Profit by region', color: (r) => (r.region === 'North' ? C.slate : C.sage), valText: (r) => inr(r.profit) + '  ·  ' + pct(r.margin_pct), tip: (r) => [[r.region, ''], ['Profit', inr(r.profit)], ['Margin', pct(r.margin_pct)]] }); });
  dash.draw('ch_subcat', (el) => { const d = dash.data('subcats'); if (notReady(el, d)) return; hbar(el, d.data, { label: 'subcategory', key: 'sales', aria: 'Sales by sub-category', color: (r) => QC[r.quadrant], valText: (r) => inr(r.sales), tip: (r) => [[r.subcategory, ''], ['Category', r.category], ['Sales', inr(r.sales)], ['Margin', pct(r.margin_pct)], ['Quadrant', r.quadrant]] }); });
  dash.draw('ch_city', (el) => { const d = dash.data('by_city'); if (notReady(el, d)) return; hbar(el, d.data, { label: 'city', key: 'sales', aria: 'Sales by city', color: (r) => QC[r.quadrant], valText: (r) => inr(r.sales) + '  ·  ' + pct(r.margin_pct), tip: (r) => [[r.city, ''], ['Sales', inr(r.sales)], ['Margin', pct(r.margin_pct)], ['Orders', int(r.orders)], ['Quadrant', r.quadrant]] }); });

  function quad(el, rows, labelKey, aria) {
    el.replaceChildren(); el.classList.remove('dash-skeleton');
    const T = tip(el);
    legend(el, Object.entries(QC).map(([k, c]) => ({ name: k, color: c })));
    const H = 330; const { W, svg } = svgFor(el, H, aria);
    const xs = d3.extent(rows, (r) => r.sales), ys = d3.extent(rows, (r) => r.margin_pct);
    const xpad = (xs[1] - xs[0]) * 0.08 || 1, ypad = (ys[1] - ys[0]) * 0.12 || 0.5;
    const y0 = d3.scaleLinear().domain([ys[0] - ypad, ys[1] + ypad]).nice(5);
    const x0 = d3.scaleLinear().domain([xs[0] - xpad, xs[1] + xpad]).nice(5);
    const m = { l: measure(svg, y0.ticks(5).map((t) => t.toFixed(1) + '%')) + 30, r: 14, t: 10, b: 40 };
    const x = x0.range([m.l, W - m.r]), y = y0.range([H - m.b, m.t]);
    yAxis(svg, y, y0.ticks(5), m.l, W - m.r, (t) => t.toFixed(1) + '%');
    x0.ticks(Math.max(2, Math.floor((W - m.l) / 90))).forEach((t) => svg.append('text').attr('x', x(t)).attr('y', H - 24).attr('text-anchor', 'middle').text(inr(t)));
    svg.append('text').attr('x', (m.l + W - m.r) / 2).attr('y', H - 4).attr('text-anchor', 'middle').attr('class', 'note').text('Sales →');
    svg.append('text').attr('transform', 'translate(12,' + (m.t + (H - m.b - m.t) / 2) + ') rotate(-90)').attr('text-anchor', 'middle').attr('class', 'note').text('Profit margin →');
    const ms = rows[0].median_sales, mm = rows[0].median_margin;
    svg.append('line').attr('x1', x(ms)).attr('x2', x(ms)).attr('y1', m.t).attr('y2', H - m.b).style('stroke', C.ink).style('stroke-dasharray', '4 3');
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(mm)).attr('y2', y(mm)).style('stroke', C.ink).style('stroke-dasharray', '4 3');
    [['Stars', W - m.r - 4, m.t + 12, 'end'], ['Volume traps', W - m.r - 4, H - m.b - 6, 'end'], ['Margin gems', m.l + 4, m.t + 12, 'start'], ['Watch list', m.l + 4, H - m.b - 6, 'start']].forEach(([t, xx, yy, a]) => svg.append('text').attr('x', xx).attr('y', yy).attr('text-anchor', a).style('fill', QC[t]).style('font-weight', 700).style('opacity', 0.75).text(t.toUpperCase()));
    rows.forEach((r) => {
      svg.append('circle').attr('cx', x(r.sales)).attr('cy', y(r.margin_pct)).attr('r', 6).style('fill', QC[r.quadrant]).style('fill-opacity', 0.85).style('stroke', '#fff')
        .on('mousemove', (ev) => T.show([[r[labelKey], ''], ['Sales', inr(r.sales)], ['Profit', inr(r.profit)], ['Margin', pct(r.margin_pct)], ['Quadrant', r.quadrant]], ev)).on('mouseleave', T.hide);
      if (W > 520) svg.append('text').attr('x', x(r.sales) + 8).attr('y', y(r.margin_pct) + 3).style('font-size', '10px').text(r[labelKey]);
    });
  }
  dash.draw('ch_quad_sub', (el) => { const d = dash.data('subcats'); if (notReady(el, d)) return; if (!d.data.length) { el.replaceChildren(document.createTextNode('No orders in view.')); return; } quad(el, d.data, 'subcategory', 'Sub-categories by sales and margin'); });
  dash.draw('ch_quad_city', (el) => { const d = dash.data('by_city'); if (notReady(el, d)) return; if (!d.data.length) { el.replaceChildren(document.createTextNode('No orders in view.')); return; } quad(el, d.data, 'city', 'Cities by sales and margin'); });

  dash.draw('ch_heat', (el) => {
    const d = dash.data('disc_grid'); if (notReady(el, d)) return;
    const rows = d.data;
    el.replaceChildren(); el.classList.remove('dash-skeleton');
    const T = tip(el);
    const H = 300; const { W, svg } = svgFor(el, H, 'Heat map of orders by discount and profit margin');
    const discs = d3.range(10, 36), bands = [...new Set(rows.map((r) => r.margin_band))].sort((a, b) => a - b);
    const m = { l: 52, r: 10, t: 8, b: 38 };
    const x = d3.scaleBand().domain(discs).range([m.l, W - m.r]).padding(0.04);
    const y = d3.scaleBand().domain(bands).range([H - m.b, m.t]).padding(0.04);
    const col = d3.scaleSequential(d3.interpolateRgb('#F3EEE2', '#1F3A5F')).domain([0, d3.max(rows, (r) => r.orders) || 1]);
    rows.forEach((r) => svg.append('rect').attr('x', x(r.disc_pct)).attr('y', y(r.margin_band)).attr('width', x.bandwidth()).attr('height', y.bandwidth()).style('fill', col(r.orders))
      .on('mousemove', (ev) => T.show([['Discount ' + r.disc_pct + '%', ''], ['Margin band', r.margin_band + '% to ' + (r.margin_band + 2.5) + '%'], ['Orders', int(r.orders)]], ev)).on('mouseleave', T.hide));
    discs.forEach((v) => { if (v % 5 === 0) svg.append('text').attr('x', x(v) + x.bandwidth() / 2).attr('y', H - 22).attr('text-anchor', 'middle').text(v + '%'); });
    bands.forEach((b, i) => { if (i % 2 === 0) svg.append('text').attr('x', m.l - 6).attr('y', y(b) + y.bandwidth() / 2).attr('text-anchor', 'end').attr('dominant-baseline', 'middle').text(b + '%'); });
    svg.append('text').attr('class', 'note').attr('x', (m.l + W) / 2).attr('y', H - 4).attr('text-anchor', 'middle').text('Discount given →');
    svg.append('text').attr('class', 'note').attr('transform', 'translate(10,' + (H - m.b) / 2 + ') rotate(-90)').attr('text-anchor', 'middle').text('Profit margin →');
  });

  dash.draw('ch_lorenz', (el) => {
    const d = dash.data('by_city'); if (notReady(el, d)) return;
    const xs = d.data.map((r) => r.sales).sort((a, b) => a - b); const n = xs.length, tot = d3.sum(xs);
    let run = 0; const pts = [[0, 0]].concat(xs.map((v, i) => { run += v; return [(i + 1) / n, run / tot]; }));
    el.replaceChildren(); el.classList.remove('dash-skeleton');
    legend(el, [{ name: 'Actual (Lorenz curve)', color: C.terra, line: true }, { name: 'Perfect equality', color: C.ink, line: true }]);
    const S = Math.min(Math.max(240, el.clientWidth), 340);
    const svg = d3.select(el).append('svg').attr('width', S).attr('height', S).attr('role', 'img').attr('aria-label', 'Lorenz curve of sales across cities');
    const m = { l: 40, r: 10, t: 8, b: 32 };
    const x = d3.scaleLinear().domain([0, 1]).range([m.l, S - m.r]), y = d3.scaleLinear().domain([0, 1]).range([S - m.b, m.t]);
    [0, 0.25, 0.5, 0.75, 1].forEach((t) => { svg.append('line').attr('x1', m.l).attr('x2', S - m.r).attr('y1', y(t)).attr('y2', y(t)).style('stroke', C.grid); svg.append('text').attr('x', m.l - 6).attr('y', y(t)).attr('text-anchor', 'end').attr('dominant-baseline', 'middle').text(t * 100 + '%'); svg.append('text').attr('x', x(t)).attr('y', S - m.b + 14).attr('text-anchor', 'middle').text(t * 100 + '%'); });
    svg.append('text').attr('class', 'note').attr('x', (m.l + S) / 2).attr('y', S - 2).attr('text-anchor', 'middle').text('Share of cities (smallest first)');
    svg.append('line').attr('x1', x(0)).attr('y1', y(0)).attr('x2', x(1)).attr('y2', y(1)).style('stroke', C.ink).style('stroke-dasharray', '4 3');
    svg.append('path').datum(pts).attr('d', d3.line().x((p) => x(p[0])).y((p) => y(p[1]))).style('fill', 'rgba(181,83,60,0.08)').style('stroke', C.terra).style('stroke-width', 2.2);
  });

  function td(text, cls) { const c = document.createElement('td'); if (cls) c.className = cls; c.textContent = text; return c; }
  function emptyBody(tb, d, cols) { if (d.status === 'ok') return false; const tr = document.createElement('tr'); const c = td(d.status === 'loading' ? 'Loading…' : d.status === 'error' ? 'This table failed to load.' : '—'); c.colSpan = cols; tr.append(c); tb.replaceChildren(tr); return true; }
  function noRows(tb, cols, msg) { const tr = document.createElement('tr'); const c = td(msg); c.colSpan = cols; tr.append(c); tb.replaceChildren(tr); }
  dash.draw('tb_tests', (tb) => {
    const d = dash.data('stats'); if (emptyBody(tb, d, 6)) return;
    tb.replaceChildren(...d.data.map((r) => { const tr = document.createElement('tr'); const v = td(r.verdict); v.className = 'pp-verdict'; tr.append(td(r.test), td(r.statistic), td(r.value == null ? '—' : /HHI|slope/.test(r.statistic) ? int(r.value) : PP.dec3(r.value), 'n'), td(r.ci_low == null ? '—' : PP.dec3(r.ci_low) + ' to ' + PP.dec3(r.ci_high), 'n'), td(PP.pval(r.p_value), 'n'), v); return tr; }));
  });
  dash.draw('tb_bands', (tb) => {
    const d = dash.data('disc_bands'); if (emptyBody(tb, d, 5)) return;
    tb.replaceChildren(...d.data.map((r) => { const tr = document.createElement('tr'); tr.append(td(r.band), td(int(r.orders), 'n'), td(inr(r.sales), 'n'), td(pct(r.margin_pct), 'n'), td(inr(r.avg_profit), 'n')); return tr; }));
  });
  dash.draw('tb_traps', (tb) => {
    const d = dash.data('subcats'); if (emptyBody(tb, d, 5)) return;
    const rows = d.data.filter((r) => r.quadrant === 'Volume traps');
    if (!rows.length) return noRows(tb, 5, 'No sub-category in view is a volume trap.');
    tb.replaceChildren(...rows.map((r) => { const tr = document.createElement('tr'); tr.append(td(r.subcategory), td(r.category), td(inr(r.sales), 'n'), td(pct(r.margin_pct), 'n'), td(inr(r.profit), 'n')); return tr; }));
  });
  dash.draw('tb_citytraps', (tb) => {
    const d = dash.data('by_city'); if (emptyBody(tb, d, 4)) return;
    const rows = d.data.filter((r) => r.quadrant === 'Volume traps');
    if (!rows.length) return noRows(tb, 4, 'No city in view is a volume trap.');
    tb.replaceChildren(...rows.map((r) => { const tr = document.createElement('tr'); tr.append(td(r.city), td(inr(r.sales), 'n'), td(pct(r.margin_pct), 'n'), td(inr(r.profit), 'n')); return tr; }));
  });

  document.querySelectorAll('[data-param]').forEach((sel) => sel.addEventListener('change', () => dash.setParams({ [sel.dataset.param]: sel.value || null })));
  document.querySelectorAll('[data-reset]').forEach((b) => b.addEventListener('click', () => dash.resetParams()));
  document.querySelectorAll('[data-goto]').forEach((b) => b.addEventListener('click', () => { const t = document.getElementById(b.dataset.goto); if (t) { t.scrollIntoView({ behavior: 'smooth', block: 'start' }); dash.setLink(b.dataset.goto); } }));
  dash.onData(() => { const p = dash.params(); document.querySelectorAll('[data-param]').forEach((sel) => { if (document.activeElement !== sel) sel.value = p[sel.dataset.param] || ''; }); });
})();
