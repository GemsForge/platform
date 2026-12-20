/**
 * GemsForge Budget Dashboard v1.9.0 · Monthly booklet
 * Part of the BudgetTracker project. All .gs files share one global scope.
 */
// ---------- Monthly booklet (themed, print-ready) ------------------------------
/**
 * Builds the booklet as a themed half-letter HTML document from the same data the
 * Dashboard shows, then opens it in a new tab with the print dialog.
 * Choose "Save as PDF" for a file, or Booklet printing on duplex US Letter paper.
 */
function showMonthlyPdfExport() {
  const ui = SpreadsheetApp.getUi();
  try {
    const ss = trackerSheetWorkbook_();
    trackerBusy_(ss, 'Building your monthly overview…');
    const overview = buildTrackerBookletHtml_(ss);
    const html = HtmlService.createHtmlOutput(trackerDialogHtml_(ss,
      '<p><strong>' + escapeTrackerHtml_(overview.month) + '</strong> · ' + escapeTrackerHtml_(overview.themeName) + ' theme</p>' +
      '<button id="open">Open overview &amp; save as PDF</button><div id="note" class="note"></div>' +
      '<small style="margin-top:12px">In the print window choose <b>Save as PDF</b>. Paper size is set to 5.5 × 8.5 in.</small>',
      'const doc=' + JSON.stringify(overview.html).replace(/<\//g, '<\\/') + ';' +
      'document.getElementById("open").onclick=()=>{const w=window.open("","_blank");' +
      'if(!w){document.getElementById("note").textContent="Your browser blocked the new tab. Allow pop-ups for docs.google.com and try again.";return;}' +
      'w.document.open();w.document.write(doc);w.document.close();};'
    )).setWidth(400).setHeight(200);
    trackerDone_(ss, 'Overview ready.');
    ui.showModalDialog(html, 'Monthly overview');
  } catch (error) {
    console.error(error.stack || error.message);
    ui.alert('Could not create the overview', error.message, ui.ButtonSet.OK);
  }
}

function buildTrackerBookletHtml_(ss) {
  requireTrackerLayout_(ss);
  const overview = trackerWebOverview_(ss, true);
  if (!overview.monthKey) throw new Error('Choose a viewing month on the Dashboard, then open the overview again.');
  const calc = ss.getSheetByName(S.calc);
  const comparisons = calc && calc.getRange('U2:V3').getValues();
  if (!comparisons || comparisons.flat().some(v => typeof v !== 'number' || !Number.isFinite(v))) {
    throw new Error('The Dashboard is missing its expected and actual totals. Refresh the dashboard and try again.');
  }
  const settings = ss.getSheetByName(S.settings);
  const dashboard = ss.getSheetByName(S.dash);
  const windowDays = Number(trackerGetRange_(settings, TRACKER_SETTINGS.upcomingDays).getValue()) || 30;
  const themeName = String(trackerGetRange_(settings, TRACKER_SETTINGS.palette).getValue() || 'Gems');
  const theme = currentTheme_(ss);
  const data = {
    ...overview,
    comparisons,
    billWindow: windowDays,
    upcomingBills: overview.upcomingBills.filter(bill => bill.days <= windowDays),
    owner: trackerGetRange_(settings, TRACKER_SETTINGS.owner).getDisplayValue() || TRACKER_DEFAULT_OWNER,
    oldestBalance: trackerGetRange_(dashboard, 'B10').getDisplayValue(),
    generated: Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'MMM d, yyyy')
  };
  return { html: renderTrackerBookletHtml_(data, theme), month: data.month, themeName, ink: theme.gem.ink };
}

function renderTrackerBookletHtml_(d, theme) {
  const g = theme.gem, v = theme.v2;
  const e = escapeTrackerHtml_;
  const fmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  // Accounting style: negatives in parentheses.
  const money = n => { n = Number(n) || 0; return n < 0 ? '(' + fmt.format(-n) + ')' : fmt.format(n); };
  const plain = s => String(s ?? '').replace(/^[\p{Extended_Pictographic}\p{Emoji_Presentation}️‍\s]+/u, '');
  const [[planIn, logIn], [planOut, logOut]] = d.comparisons;
  const bills = d.mode === 'Bills';
  const neg = n => n < 0 ? ` style="color:${g.garnet}"` : '';

  // Expected vs logged bars (dashboard comparison colors).
  const maxBar = Math.max(planIn, logIn, planOut, logOut, 1);
  const bar = (label, plan, actual) => `
    <div class="cmp"><div class="cmp-l">${label}</div>
      <div class="cmp-b"><span style="width:${(plan / maxBar * 100).toFixed(1)}%;background:${theme.bars[0]}"></span></div>
      <div class="cmp-b"><span style="width:${(actual / maxBar * 100).toFixed(1)}%;background:${theme.bars[1]}"></span></div></div>`;

  // Spending by category donut.
  const slices = d.budgets.filter(b => b.actual > 0).sort((a, b) => b.actual - a.actual);
  const total = slices.reduce((s, b) => s + b.actual, 0);
  let angle = 0;
  const arcs = slices.map((b, i) => {
    const color = theme.pie[i % theme.pie.length];
    const share = b.actual / total;
    const seg = `<circle r="15.915" cx="21" cy="21" fill="none" stroke="${color}" stroke-width="6"
      stroke-dasharray="${(share * 100).toFixed(2)} ${(100 - share * 100).toFixed(2)}" stroke-dashoffset="${(25 - angle).toFixed(2)}"/>`;
    angle += share * 100;
    return { seg, color, b, share };
  });
  const donut = total ? `
    <div class="donut"><svg viewBox="0 0 42 42">${arcs.map(a => a.seg).join('')}
      <text x="21" y="20" class="dt">${bills ? 'Committed' : 'Spent'}</text><text x="21" y="24.5" class="dv">${e(money(total))}</text></svg>
      <ul>${arcs.map(a => `<li><i style="background:${a.color}"></i>${e(plain(a.b.category))}<span class="n">${money(a.b.actual)}</span><b>${Math.round(a.share * 100)}%</b></li>`).join('')}</ul></div>`
    : '<p class="empty">No spending is recorded for this month.</p>';

  // Category progress (75% amber, 85% red, like Budget alerts) with a totals row.
  let tPlan = 0, tAct = 0;
  const progress = d.budgets.map(b => {
    tPlan += b.planned; tAct += b.actual;
    const pct = b.planned ? b.actual / b.planned : 0;
    const color = pct >= 0.85 ? g.garnet : pct >= 0.75 ? g.citrine : g.emerald;
    return `<tr><td>${e(plain(b.category))}</td><td class="n">${money(b.planned)}</td><td class="n">${money(b.actual)}</td>
      <td class="n"${neg(b.remaining)}>${money(b.remaining)}</td>
      <td class="pb"><span><i style="width:${Math.min(100, pct * 100).toFixed(0)}%;background:${color}"></i></span><b style="color:${color}">${Math.round(pct * 100)}%</b></td></tr>`;
  }).join('');
  const progressTotal = `<tr class="tot"><td>Total</td><td class="n">${money(tPlan)}</td><td class="n">${money(tAct)}</td>
    <td class="n"${neg(tPlan - tAct)}>${money(tPlan - tAct)}</td><td class="pb">${tPlan ? Math.round(tAct / tPlan * 100) + '%' : ''}</td></tr>`;

  let billTotal = 0;
  const billRows = d.upcomingBills.map(b => {
    billTotal += b.amount;
    const pc = /Paid/.test(b.payment) ? g.emerald : b.payment === 'Overdue' ? g.garnet : b.payment === 'Due' ? g.citrine : g.muted;
    return `<tr><td class="date">${e(b.dueShort || b.due)}</td><td>${e(b.name)}</td><td style="color:${pc};font-weight:700">${e(b.payment || '')}</td><td class="n">${money(b.amount)}</td></tr>`;
  }).join('');

  let txIn = 0, txOut = 0;
  const txRows = d.recentTransactions.map(t => {
    const amt = t.kind === 'Expense' ? -t.amount : t.amount;
    if (t.kind === 'Expense') txOut += t.amount; else if (t.kind === 'Income') txIn += t.amount;
    return `<tr><td class="date">${e(t.dateShort || t.date)}</td><td>${e(t.description)}</td><td>${e(plain(t.category))}</td>
      <td class="n"${neg(amt)}>${money(amt)}</td></tr>`;
  }).join('');

  const header = (kicker, title) => `<header class="hd"><div class="k">${e(kicker)}</div><h1>${e(title)}</h1></header>`;
  const footer = n => `<footer><span>${e(d.owner)} · ${e(d.month)} overview</span><span>${n}</span></footer>`;
  // Variance is colored red only when unfavorable (income short, spending over).
  const row = (label, plan, actual, expense) => `<tr><td>${label}</td><td class="n">${money(plan)}</td><td class="n">${money(actual)}</td><td class="n"${neg(expense ? plan - actual : actual - plan)}>${money(actual - plan)}</td></tr>`;

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${e(d.owner)} · ${e(d.month)} overview</title>
<link href="https://fonts.googleapis.com/css2?family=Caveat:wght@700&family=Comfortaa:wght@400;600;700&display=swap" rel="stylesheet">
<style>
  @page{size:5.5in 8.5in;margin:0}
  *{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  html,body{margin:0;background:#999}
  body{font:7pt/1.4 Comfortaa,'${theme.font}',system-ui,sans-serif;color:${g.ink}}
  .page{width:5.5in;min-height:8.5in;margin:12px auto;background:#fff;position:relative;page-break-after:always;break-after:page;padding:.35in .4in .55in}
  @media print{html,body{background:#fff}.page{margin:0}}
  .hd{border-bottom:2px solid ${v.gold};padding-bottom:6px;margin-bottom:10px}
  .hd .k{font-size:5.5pt;letter-spacing:.14em;text-transform:uppercase;color:${g.muted}}
  .hd h1{font:700 20pt/1 Caveat,cursive;margin:2px 0 0;color:${g.ink}}
  .owner{font:700 12pt/1 Caveat,cursive;color:${g.ink};float:right;margin-top:-26px;padding-right:2px}
  h2{font-size:7.5pt;margin:12px 0 5px;color:${g.ink};text-transform:uppercase;letter-spacing:.08em}
  .card{border:1px solid ${g.line};border-radius:6px;padding:7px 9px}
  .tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
  .tile .l{font-size:5.5pt;color:${g.muted};text-transform:uppercase;letter-spacing:.06em}
  .tile .v{font:700 10pt/1.3 Comfortaa,sans-serif;color:${g.ink};white-space:nowrap}
  .tile .s{font-size:5.5pt;color:${g.muted}}
  .tile.key{border-color:${g.ink};border-width:1.5px}
  .cmp{display:grid;grid-template-columns:44px 1fr;gap:2px 6px;margin-bottom:5px}
  .cmp-l{grid-row:span 2;font-weight:700;align-self:center}
  .cmp-b{height:7px}.cmp-b span{display:block;height:7px;border-radius:2px;min-width:2px}
  .legend{font-size:5.5pt;color:${g.muted}}.legend i{display:inline-block;width:7px;height:7px;border-radius:2px;margin:0 3px 0 6px;vertical-align:-1px}
  .donut{display:flex;gap:12px;align-items:center}
  .donut svg{width:1.35in;height:1.35in;flex:none}
  .dt{font-size:2.6px;fill:${g.muted};text-anchor:middle}.dv{font:700 3.4px Comfortaa,sans-serif;fill:${g.ink};text-anchor:middle}
  .donut ul{list-style:none;margin:0;padding:0;flex:1}
  .donut li{display:flex;align-items:center;gap:5px;padding:1.5px 0;border-bottom:1px solid ${g.line}}
  .donut li i{width:7px;height:7px;border-radius:2px;flex:none}.donut li .n{margin-left:auto}.donut li b{width:26px;text-align:right}
  table{width:100%;border-collapse:collapse}
  thead{display:table-header-group}
  th{text-align:left;font-size:5.5pt;padding:3px 5px;font-weight:700;color:${g.muted};text-transform:uppercase;letter-spacing:.06em;border-bottom:1.5px solid ${g.ink}}
  td{padding:2.5px 5px;border-bottom:1px solid ${g.line}}
  tr{break-inside:avoid}
  .tot td{font-weight:700;border-top:1.5px solid ${g.ink};border-bottom:3px double ${g.ink}}
  .n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
  .pb{width:64px;white-space:nowrap;text-align:right}.pb span{display:inline-block;width:34px;height:5px;background:${g.line};border-radius:3px;vertical-align:middle;margin-right:4px}
  .pb i{display:block;height:5px;border-radius:3px}
  .date{color:${v.gold === '#E2B54A' ? '#B8891A' : g.emerald};font-weight:700;white-space:nowrap;width:42px}
  .empty{color:${g.muted};font-style:italic}
  .sub{color:${g.muted};margin:0 0 6px}
  footer{position:absolute;left:.4in;right:.4in;bottom:.25in;display:flex;justify-content:space-between;font-size:5.5pt;color:${g.muted};border-top:1px solid ${g.line};padding-top:4px}
</style></head><body>

<section class="page">
  ${header('Monthly overview', d.month)}
  <div class="owner">${e(d.owner)}</div>
  <div class="tiles">
    <div class="card tile key"><div class="l">Net worth</div><div class="v">${e(d.netWorth)}</div></div>
    <div class="card tile"><div class="l">${e(d.incomeLabel)}</div><div class="v">${e(d.income)}</div></div>
    <div class="card tile"><div class="l">${e(d.spendingLabel)}</div><div class="v">${e(d.spending)}</div></div>
    <div class="card tile"><div class="l">Left to spend</div><div class="v"${neg(planOut - logOut)}>${money(planOut - logOut)}</div></div>
  </div>
  <p class="sub" style="margin-top:4px">${e(d.oldestBalance || 'Net worth is based on balances in Accounts')} · Spending source: ${bills ? 'Services &amp; bills' : 'Transactions'}</p>

  <h2>Income and spending</h2>
  <table><thead><tr><th></th><th class="n">Expected</th><th class="n">${bills ? 'Committed' : 'Logged'}</th><th class="n">Variance</th></tr></thead><tbody>
    ${row('Income', planIn, logIn)}${row('Spending', planOut, logOut, true)}
    <tr class="tot"><td>Net cash flow</td><td class="n"${neg(planIn - planOut)}>${money(planIn - planOut)}</td><td class="n"${neg(logIn - logOut)}>${money(logIn - logOut)}</td><td class="n"${neg((logIn - logOut) - (planIn - planOut))}>${money((logIn - logOut) - (planIn - planOut))}</td></tr>
  </tbody></table>
  <div class="card" style="margin-top:8px">${bar('Income', planIn, logIn)}${bar('Spending', planOut, logOut)}
    <div class="legend"><i style="background:${theme.bars[0]}"></i>Expected<i style="background:${theme.bars[1]}"></i>${bills ? 'Committed' : 'Logged'}</div></div>

  <h2>Spending by category</h2>
  <div class="card">${donut}</div>
  ${footer('Prepared ' + e(d.generated) + ' · 1')}
</section>

<section class="page">
  ${header('Budget', 'Category progress')}
  <p class="sub">Monthly targets compared with ${bills ? 'Services &amp; bills commitments' : 'logged spending'}. Amber at 75% used, red at 85%.</p>
  ${progress ? `<table><thead><tr><th>Category</th><th class="n">Target</th><th class="n">${bills ? 'Committed' : 'Logged'}</th><th class="n">Left</th><th class="n">Used</th></tr></thead><tbody>${progress}${progressTotal}</tbody></table>`
    : '<p class="empty">No expense categories are configured.</p>'}

  <h2 style="margin-top:16px">Upcoming bills</h2>
  <p class="sub">Next ${d.billWindow} days from ${e(d.generated)}</p>
  ${billRows ? `<table><thead><tr><th>Due</th><th>Service or bill</th><th>Payment</th><th class="n">Amount</th></tr></thead><tbody>${billRows}
    <tr class="tot"><td colspan="3">Total due</td><td class="n">${money(billTotal)}</td></tr></tbody></table>`
    : '<p class="empty">No bills are due in this window.</p>'}
  ${footer('2')}
</section>

<section class="page">
  ${header('Activity', 'Transactions')}
  <p class="sub">${e(d.month)} · transfers are excluded from totals</p>
  ${txRows ? `<table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th class="n">Amount</th></tr></thead><tbody>${txRows}
    <tr class="tot"><td colspan="3">Income ${money(txIn)} · Expenses ${money(-txOut)} · Net</td><td class="n"${neg(txIn - txOut)}>${money(txIn - txOut)}</td></tr></tbody></table>`
    : '<p class="empty">No transactions are logged for this month.</p>'}
  ${footer('3')}
</section>
<script>document.fonts.ready.then(() => setTimeout(() => window.print(), 300));</script>
</body></html>`;
}

function createMonthlySummaryPdf() {
  return createMonthlySummaryPdf_(trackerSheetWorkbook_());
}

/** Preserve the Drive-file response expected by the previously deployed mobile app. */
function createMonthlySummaryPdf_(ss) {
  const booklet = buildTrackerBooklet_(ss);
  const file = DriveApp.createFile(Utilities.newBlob(booklet.pdf, 'application/pdf', booklet.name));
  return { url: file.getUrl(), name: file.getName() };
}

function buildTrackerBooklet_(ss) {
  requireTrackerLayout_(ss);
  const overview = trackerWebOverview_(ss, true);
  if (!overview.monthKey) throw new Error('Choose a viewing month on the Dashboard, then open the overview again.');
  const calc = ss.getSheetByName(S.calc);
  const comparisons = calc && calc.getRange('U2:V3').getValues();
  if (!comparisons || comparisons.flat().some(value => typeof value !== 'number' || !Number.isFinite(value))) {
    throw new Error('The Dashboard is missing its expected and actual totals. Refresh the dashboard and try again.');
  }
  const dashboard = ss.getSheetByName(S.dash);
  const settings = ss.getSheetByName(S.settings);
  const window = Number(trackerGetRange_(settings, TRACKER_SETTINGS.upcomingDays).getValue()) || 30;
  overview.upcomingBills = overview.upcomingBills.filter(bill => bill.days <= window);
  const data = {
    ...overview,
    comparisons,
    billWindow: window,
    owner: trackerGetRange_(settings, TRACKER_SETTINGS.owner).getDisplayValue(),
    oldestBalance: trackerGetRange_(dashboard, 'B10').getDisplayValue(),
    generated: Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'MMM d, yyyy')
  };
  const report = renderTrackerBooklet_(data);
  return { ...report, month: data.month, name: 'GemsForge Budget Booklet - ' + data.monthKey + '.pdf' };
}

/** Keep the content stream ASCII so PDF offsets remain byte-accurate in Apps Script. */
function trackerPdfText_(value) {
  const winAnsi = { '€': 128, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '…': 133 };
  return [...String(value ?? '').replace(/\s+/g, ' ').trim()].map(character => {
    const code = character.charCodeAt(0);
    if (code >= 32 && code <= 126) return /[\\()]/.test(character) ? '\\' + character : character;
    if (winAnsi[character] || (code >= 160 && code <= 255)) {
      return '\\' + (winAnsi[character] || code).toString(8).padStart(3, '0');
    }
    return '?';
  }).join('');
}


function renderTrackerBooklet_(data) {
  const width = 396, height = 612, left = 32, right = 364;
  const navy = '0.09 0.13 0.24', green = '0.04 0.42 0.33', muted = '0.30 0.35 0.44';
  const paper = '0.93 0.94 0.97', line = '0.84 0.87 0.89', white = '1 1 1', gold = '0.88 0.69 0.24';
  const pages = [];
  let drawing;
  const box = (x, top, w, h, color) => drawing.push(`${color} rg ${x} ${height - top - h} ${w} ${h} re f`);
  const text = (value, x, top, size, color = navy, font = 'F1') => {
    drawing.push(`BT /${font} ${size} Tf ${color} rg 1 0 0 1 ${x} ${height - top} Tm (${trackerPdfText_(value)}) Tj ET`);
  };
  const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const currency = value => money.format(value);
  const label = value => String(value ?? '').replace(/^[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0F\u200D\s]+/u, '');
  const clip = (value, n) => {
    const characters = [...label(value)];
    return characters.length > n ? characters.slice(0, n - 1).join('') + '…' : characters.join('');
  };
  function openPage(section, title, detail) {
    drawing = [];
    pages.push(drawing);
    box(0, 0, width, height, paper);
    box(left, 27, right - left, 4, gold);
    text('GEMSFORGE  /  ' + section, left, 47, 7.5, green, 'F2');
    text(title, left, 82, 21, navy, 'F2');
    text(detail, left, 100, 8, muted);
  }
  function table(top, columns, rows, step = 21) {
    box(left, top, right - left, 24, navy);
    columns.forEach(([heading, x]) => text(heading, x, top + 15, 7, white, 'F2'));
    rows.forEach((row, i) => {
      const y = top + 24 + step * i;
      if (i % 2 === 0) box(left, y, right - left, step, white);
      box(left, y + step - 0.5, right - left, 0.5, line);
      row.forEach((value, j) => {
        const [, x, characters] = columns[j];
        const available = (columns[j + 1]?.[1] ?? right) - x - 4;
        drawing.push(`q ${x} ${height - y - step} ${available} ${step} re W n`);
        text(clip(value, characters), x, y + 12, 7.4);
        drawing.push('Q');
      });
    });
  }
  function section(name, title, detail, columns, rows, empty) {
    const pageSize = 22;
    for (let i = 0; i < Math.max(1, rows.length); i += pageSize) {
      openPage(name, i ? title + ' (cont.)' : title, detail);
      if (rows.length) table(125, columns, rows.slice(i, i + pageSize), 18);
      else text(empty, left, 150, 8, muted);
    }
  }

  const bills = data.mode === 'Bills';
  const [[plannedIncome, loggedIncome], [spendingBudget, loggedSpending]] = data.comparisons;
  openPage('MONTHLY BOOKLET', data.month, 'Monthly budget review');
  box(left, 116, right - left, 38, white);
  drawing.push('q 32 '+(height-120-30)+' 30 30 re W n 30 0 0 30 32 '+(height-120-30)+' cm /Im1 Do Q');
  text('DIAMOND BROWN', 72, 130, 10, navy, 'F2');
  text('GemsForge', 72, 143, 7.5, muted);
  box(left, 168, right - left, 103, navy);
  text('CURRENT NET WORTH', 48, 189, 7.5, white, 'F2');
  text(data.netWorth, 48, 226, 23, white, 'F2');
  text(clip(data.oldestBalance || 'Based on balances in Accounts', 57), 48, 249, 7.5, white);
  text('Income and spending', left, 297, 13, navy, 'F2');
  table(309, [['Measure', 40, 22], ['Expected', 159, 18], ['Logged', 257, 18]], [
    ['Income', currency(plannedIncome), currency(loggedIncome)],
    ['Spending', currency(spendingBudget), currency(loggedSpending)],
    ['Net cash flow', currency(plannedIncome - spendingBudget), currency(loggedIncome - loggedSpending)]
  ], 22);
  box(left, 421, right - left, 73, white);
  text('SPENDING SOURCE  /  ' + (bills ? 'SERVICES & BILLS' : 'TRANSACTIONS'), 44, 440, 7, green, 'F2');
  text((bills ? 'Monthly commitments' : 'Logged spending') + '  ' + data.spending, 44, 461, 9, navy, 'F2');
  text(clip(data.leftToSpend || 'No spending budget set', 60), 44, 480, 7.5, muted);
  text('Prepared ' + data.generated, left, 528, 7.5, muted);

  section('BUDGET', 'Category progress', bills ? 'Monthly targets compared with Services & bills commitments.' :
    'Monthly targets compared with logged spending.', [['Category', 40, 19], ['Target', 150, 14],
      [bills ? 'Committed' : 'Logged', 218, 14], ['Left / over', 289, 14]],
    data.budgets.map(row => [row.category, currency(row.planned), currency(row.actual), currency(row.remaining)]),
    'No expense categories are configured.');

  section('BILLS', 'Upcoming payments', 'Next ' + data.billWindow + ' days from ' + data.generated + ' · current schedule',
    [['Due', 40, 15], ['Service or bill', 126, 29], ['Amount', 293, 14]],
    data.upcomingBills.map(row => [row.due, row.name, currency(row.amount)]), 'No bills are due in this window.');

  section('ACTIVITY', 'Logged transactions', data.month + ' · transfers are excluded from the overview totals',
    [['Date', 40, 14], ['Description', 111, 20], ['Category', 225, 13], ['Amount', 301, 12]],
    data.recentTransactions.map(row => [row.date, row.description, row.category,
      currency(row.kind === 'Expense' ? -row.amount : row.amount)]), 'No transactions are logged for this month.');

  // Booklet printing places four logical pages on each duplex sheet.
  while (pages.length % 4) pages.push([]);
  pages.forEach((page, i) => {
    if (!page.length) return;
    drawing = page;
    box(left, 559, right - left, 0.7, line);
    text('GEMSFORGE    /    ' + data.month, left, 575, 7, muted, 'F2');
    text((i + 1) + ' / ' + pages.length, 327, 575, 7, muted);
  });
  return { pdf: serializeTrackerPdf_(pages, width, height), pages: pages.length };
}

function serializeTrackerPdf_(pages, width, height) {
  const imageObjectId = 6 + pages.length * 2;
  const regularDescriptorId = imageObjectId + 1;
  const boldDescriptorId = imageObjectId + 3;
  const font = (name, descriptorId, metrics) =>
    '<< /Type /Font /Subtype /TrueType /Encoding /WinAnsiEncoding /BaseFont /' + name +
    ' /FirstChar 32 /LastChar 126 /Widths [' + metrics[1] + '] /FontDescriptor ' + descriptorId + ' 0 R >>';
  const fonts = [
    font('AvenirNext-Regular', regularDescriptorId, trackerBookletAsset_('BookletFontRegular')),
    font('AvenirNext-DemiBold', boldDescriptorId, trackerBookletAsset_('BookletFontDemiBold')),
    font('AvenirNext-Regular', regularDescriptorId, trackerBookletAsset_('BookletFontRegular'))
  ];
  const kids = pages.map((_, i) => (6 + i * 2) + ' 0 R').join(' ');
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${kids}] >>`, ...fonts];
  pages.forEach((page, i) => {
    const stream = page.join('\n') + '\n';
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> /XObject << /Im1 ${imageObjectId} 0 R >> >> /Contents ${7 + i * 2} 0 R >>`);
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
  });
  objects.push(`<< /Type /XObject /Subtype /Image /Width 96 /Height 96 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${trackerBookletAsset_('BookletMark').length + 2} >>\nstream\n${trackerBookletAsset_('BookletMark')}>\nendstream`);
  const fontDescriptor = (name, streamId) =>
    '<< /Type /FontDescriptor /FontName /' + name +
    ' /Flags 32 /FontBBox [-500 -300 1200 1000] /ItalicAngle 0 /Ascent 1000 /Descent -300' +
    ' /CapHeight 750 /StemV 80 /FontFile2 ' + streamId + ' 0 R >>';
  const fontStream = metrics =>
    '<< /Length ' + (metrics[2].length + 2) + ' /Length1 ' + metrics[0] +
    ' /Filter [/ASCIIHexDecode /FlateDecode] >>\nstream\n' + metrics[2] + '>\nendstream';
  objects.push(fontDescriptor('AvenirNext-Regular', regularDescriptorId + 1));
  objects.push(fontStream(trackerBookletAsset_('BookletFontRegular')));
  objects.push(fontDescriptor('AvenirNext-DemiBold', boldDescriptorId + 1));
  objects.push(fontStream(trackerBookletAsset_('BookletFontDemiBold')));
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((object, i) => {
    const offset = pdf.length;
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return String(offset).padStart(10, '0') + ' 00000 n \n';
  });
  return pdf + `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` + offsets.join('') +
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF\n`;
}


/**
 * Booklet fonts and the mark are stored as JSON in HTML files so they load only
 * when a PDF is built, instead of on every tracker and mobile dashboard request.
 */
const TRACKER_BOOKLET_ASSETS = {};
function trackerBookletAsset_(name) {
  if (!(name in TRACKER_BOOKLET_ASSETS)) {
    TRACKER_BOOKLET_ASSETS[name] = JSON.parse(HtmlService.createHtmlOutputFromFile(name).getContent());
  }
  return TRACKER_BOOKLET_ASSETS[name];
}
