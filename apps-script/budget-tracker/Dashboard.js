/**
 * GemsForge Budget Dashboard v1.9.0 · Dashboard and spending source
 * Part of the BudgetTracker project. All .gs files share one global scope.
 */
// ---------- Dashboard v2 (side panel layout) --------------------------------
// Dashboard v2: ink side panel (A:D), KPI strip, 3 charts, 3 tables.
// Columns: A pad | B-C panel | D pad | E gutter | F-I accounts | J gap | K-N bills | O gap | P-R budget
// Render geometry from the shared reference tracker. The last width is the right gutter.
const TRACKER_LAYOUT_DIMENSIONS = {
  [S.dash]: [[14,52,199,14,18,36,150,95,80,16,36,140,90,85,16,165,120,100,18],
    [14,48,40,20,14,23,23,23,36,23,23,23,23,23,23,26,30,22,30,30,30,30,30,14,26,30,30,30,30,30,12,44]],
  [S.acct]: [[18,48,150,160,170,60,120,137,150,243,180,160,80,100,120,567,125,165,170,18], [42,34,24,24,24,24,36]],
  [S.svc]: [[18,48,174,125,100,70,124,124,150,120,150,243,140,180,160,110,120,90,567,90,100,100,18], [42,34,24,24,24,24,24,24,24,24,36]],
  [S.budget]: [[18,175,100,130,130,120,80,130,18], [42,34,24,24,24,24,24,24,24,24,36]],
  [S.tx]: [[18,110,220,150,160,110,180,200,90,18], [42,48,24,24,24,24,36]],
  [S.settings]: [[18,270,190,120,24,180,110,90,100,24,155,24,210,31], [42,34,18,34,56,66,56,56,56,66,28,28,36,32,32]]
};

function applyTrackerLayoutDimensions_(ss, names = Object.keys(TRACKER_LAYOUT_DIMENSIONS)) {
  names.forEach(name => {
    const sheet = ss.getSheetByName(name);
    const [widths, heights] = TRACKER_LAYOUT_DIMENSIONS[name];
    widths.forEach((width, i) => sheet.setColumnWidth(i + 1, width));
    heights.forEach((height, i) => sheet.setRowHeight(i + 1, height));
  });
}
const DASHBOARD_MONTH_TRANSACTIONS = 'Transactions!A12:A, ">="&MonthStart, Transactions!A12:A, "<="&CycleEnd';
// Start of the billing cycle that contains date d (CycleDay 1 = calendar month).
const TRACKER_CYCLE_START = d => `IF(DAY(${d})>=CycleDay,DATE(YEAR(${d}),MONTH(${d}),CycleDay),DATE(YEAR(${d}),MONTH(${d})-1,CycleDay))`;
const TRACKER_SPENDING_SOURCE = '=IF(SpendMode="Transactions","Spending source: Transactions","Spending source: Services & bills")';
const TRACKER_SPENDING_LABEL = '=IF(SpendMode="Transactions","Logged spending","Monthly commitments")';
const TRACKER_OLDEST_BALANCE = '=IFERROR("Oldest balance: "&TEXT(MIN(FILTER(Accounts!G12:G,Accounts!C12:C<>"",ISNUMBER(Accounts!G12:G))),"mmm d, yyyy"),"No balance dates recorded")';

function buildDashboardV2_(ss) {
configureTrackerCycle_(ss);
const selected = ss.getRangeByName('SelectedMonth');
const selectedMonth = selected && (selected.getFormula() || selected.getValue());
const sh = resetSheet_(ss, S.dash, GEM.ink, true);
const calc = ss.getSheetByName(S.calc);
sh.setHiddenGridlines(true);
if (sh.getMaxColumns() < 20) sh.insertColumnsAfter(sh.getMaxColumns(), 20 - sh.getMaxColumns());
const spent = `IF(SpendMode="Transactions", SUMIFS(Transactions!E12:E, Transactions!H12:H, "Expense", ${DASHBOARD_MONTH_TRANSACTIONS}), ${SPEND.bills})`;
const income = `IF(SpendMode="Transactions", SUMIFS(Transactions!E12:E, Transactions!H12:H, "Income", ${DASHBOARD_MONTH_TRANSACTIONS}), ${SPEND.income})`;
const budget = 'SUMIFS(Budget!C12:C, Budget!B12:B, "Expense")';

// Row heights
sh.setRowHeight(1, 14);
[[2, 22], [3, 40], [4, 20], [5, 14]].forEach(([r, h]) => sh.setRowHeight(r, h));
sh.setRowHeights(6, 10, 23);
sh.setRowHeight(16, 14);
sh.setRowHeight(17, 30);
sh.setRowHeight(18, 22);
sh.setRowHeights(19, 12, 30);
sh.setRowHeight(31, 14);

// ---- Side panel ----
const panel = trackerGetRange_(sh, 1, 1, 31, 4);
panel.setBackground(GEM.ink).setFontColor(GEM.white);
const lbl = (r, text) => trackerGetRange_(sh, r, 2, 1, 2).merge().setValue(text).setFontColor(GEM.onInk).setFontSize(9);
setTrackerFormula_(trackerGetRange_(sh, 'B2:C2').merge(), '=TEXT(MonthStart, "mmmm")').setFontSize(24).setFontWeight('bold');
setTrackerFormula_(trackerGetRange_(sh, 'B3:C3').merge(), '=OwnerName & "\'s budget"').setFontColor(GEM.onInk).setFontSize(11)
.setVerticalAlignment('top');
// Bills mode uses the same monthly plan every period, so the picker is locked to the current period.
setTrackerFormula_(lbl(5, ''), '=IF(SpendMode<>"Transactions","Current "&IF(CycleDay=1,"month","cycle")&" · Bills plan",IF(CycleDay=1,"Viewing month","Billing cycle: "&TEXT(MonthStart,"mmm d")&" – "&TEXT(CycleEnd,"mmm d")))');
trackerGetRange_(sh, 'B6:C6').merge().setValue(selectedMonth || '=DATE(YEAR(TODAY()), MONTH(TODAY()), 1)')
.setNumberFormat(trackerCycleFormat_(ss)).setBackground(GEM.inkSoft).setFontWeight('bold').setHorizontalAlignment('center')
.setBorder(true, true, true, true, null, null, GEM.citrine, SpreadsheetApp.BorderStyle.SOLID);
const monthCell = trackerGetRange_(sh, 'B6');
nameRange_(ss, 'SelectedMonth', monthCell);
if (calc.getMaxColumns() < 36) calc.insertColumnsAfter(calc.getMaxColumns(), 36 - calc.getMaxColumns());
trackerGetRange_(calc, 'AJ1').setValue('Cycles with transactions');
setTrackerFormula_(trackerGetRange_(calc, 'AJ2'),
  '=IFNA(SORT(UNIQUE(ARRAYFORMULA(LET(d,FILTER(Transactions!A12:A,ISNUMBER(Transactions!A12:A)),' + TRACKER_CYCLE_START('d') + '))),1,FALSE),"")');
const monthChoices = trackerGetRange_(calc, 'AJ2:AJ').setNumberFormat(trackerCycleFormat_(ss));
monthCell.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInRange(monthChoices, true)
  .setAllowInvalid(true).setHelpText('Choose a billing cycle with logged transactions. In Bills mode the dashboard always shows the current period.').build());
setTrackerFormula_(trackerGetRange_(calc, 'L2'),
  '=LET(d,IF(AND(SpendMode="Transactions",ISNUMBER(Dashboard!B6)),Dashboard!B6,TODAY()),' + TRACKER_CYCLE_START('d') + ')');
trackerGetRange_(calc, 'AL1').setValue('Cycle end');
setTrackerFormula_(trackerGetRange_(calc, 'AL2'), '=EDATE(MonthStart,1)-1');
nameRange_(ss, 'CycleEnd', trackerGetRange_(calc, 'AL2'));

lbl(8, 'Net worth');
setTrackerFormula_(trackerGetRange_(sh, 'B9:C9').merge(), '=SUM(Accounts!N12:N)').setNumberFormat(FMT.money0)
.setFontSize(22).setFontWeight('bold').setFontColor(V2.gold);
sh.setRowHeight(9, 36);

lbl(11, 'Left to spend');
setTrackerFormula_(trackerGetRange_(sh, 'B12:C12').merge(), `=SPARKLINE({MIN(${spent}, ${budget}), MAX(0, ${budget}-${spent})}, ` +
`{"charttype","bar"; "color1","${V2.gold}"; "color2","${V2.track}"})`);
setTrackerFormula_(trackerGetRange_(sh, 'B13:C13').merge(), `=TEXT(${budget}-${spent}, "$#,##0;-$#,##0") & " left of " & TEXT(${budget}, "$#,##0")`)
.setFontColor(GEM.onInk).setFontSize(10);

setTrackerFormula_(trackerGetRange_(sh, 'B10:C10').merge(), TRACKER_OLDEST_BALANCE)
  .setFontColor(GEM.onInk).setFontSize(8).setWrap(true);
setTrackerFormula_(lbl(15, ''), '=IF(SpendMode="Transactions","Logged cash flow","Projected cash flow")');
trackerGetRange_(sh, 'B16').setValue('In').setFontColor(GEM.onInk);
trackerGetRange_(sh, 'B17').setValue('Out').setFontColor(GEM.onInk);
setTrackerFormula_(trackerGetRange_(sh, 'C16'), `=SPARKLINE(${income}, {"charttype","bar"; "max",MAX(1, ${income}, ${spent}); "color1","${V2.inLight}"})`);
setTrackerFormula_(trackerGetRange_(sh, 'C17'), `=SPARKLINE(${spent}, {"charttype","bar"; "max",MAX(1, ${income}, ${spent}); "color1","${V2.outLight}"})`);
setTrackerFormula_(trackerGetRange_(sh, 'B18:C18').merge(),
  '=IF(SpendMode="Transactions","Logged net: ",IF(P3>=Q3,"Projected surplus: ","Projected shortfall: "))' +
  '&TEXT(IF(SpendMode="Transactions",P3-Q3,ABS(P3-Q3)),"$#,##0;-$#,##0")')
.setFontColor(GEM.onInk).setFontSize(10);

lbl(20, 'Next bills');
setTrackerFormula_(trackerGetRange_(sh, 'B21'), 
'=IFERROR(ARRAY_CONSTRAIN(SORT(FILTER({Services!P12:P, Services!B12:B}, Services!B12:B<>"", Services!P12:P<>"", ' +
`Services!G12:G<>"${STATUS.closed}", Services!G12:G<>"${STATUS.paused}", Services!Q12:Q>=0), 1, TRUE), 3, 2), "")`);
trackerGetRange_(sh, 'B21:B23').setNumberFormat('mmm d').setFontColor(V2.gold).setFontSize(10);
trackerGetRange_(sh, 'C21:C23').setFontSize(10).setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP);
trackerGetRange_(sh, 'B30:C30').merge().setValue(MENU_NAME).setFontColor(GEM.onInk).setFontSize(9);
panel.setFontFamily(FONT).setHorizontalAlignment('left');

// App canvas: grey ground, white cards, dark chart cards
trackerGetRange_(sh, 1, 5, 31, 14).setBackground(V2.canvas);
[[6, 4], [11, 4], [16, 3]].forEach(([c, n]) => trackerGetRange_(sh, 17, c, 14, n).setBackground(V2.card));

// ---- KPI strip (rows 2-4) ----
const tile = (col, span, label, value, sub, gem) => {
trackerGetRange_(sh, 2, col, 3, span).setBackground(V2.card).setHorizontalAlignment('left');
const head = trackerGetRange_(sh, 2, col, 1, span);
if (span > 1) head.merge();
if (label.startsWith('=')) setTrackerFormula_(head, label); else head.setValue(label);
head.setFontColor(GEM.muted).setFontSize(10)
.setBorder(true, null, null, null, null, null, gem, SpreadsheetApp.BorderStyle.SOLID_THICK);
const val = trackerGetRange_(sh, 3, col, 1, span);
if (span > 1) val.merge();
setTrackerFormula_(val, value).setNumberFormat(FMT.money0).setFontSize(20).setFontWeight('bold').setFontColor(gem);
const cap = trackerGetRange_(sh, 4, col, 1, span);
if (span > 1) cap.merge();
setTrackerFormula_(cap, sub).setFontColor(GEM.muted).setFontSize(9);
};
tile(6, 2, 'Cash on hand', '=SUMIFS(Accounts!F12:F, Accounts!M12:M, "Cash")', '="Checking and savings"', GEM.emerald);
tile(8, 2, 'Invested', '=SUMIFS(Accounts!F12:F, Accounts!M12:M, "Investments") + SUMIFS(Accounts!F12:F, Accounts!M12:M, "Retirement")', '="Brokerage, IRA, HSA"', GEM.sapphire);
tile(11, 2, 'Debt and taxes', '=SUMIFS(Accounts!F12:F, Accounts!L12:L, "Liability")', '="Cards, loans, IRS"', GEM.garnet);
tile(13, 2, 'Fixed bills / month', `=SUMIFS(Services!O12:O, Services!B12:B, "<>", Services!G12:G, "<>${STATUS.closed}", Services!G12:G, "<>${STATUS.paused}")`,
`=COUNTIF(Services!G12:G, "${STATUS.active}") & " active"`, GEM.ink);
tile(16, 1, '=IF(SpendMode="Transactions","Logged income","Planned income")', `=${income}`, '=TEXT(MonthStart, "mmmm")', GEM.emerald);
tile(17, 2, TRACKER_SPENDING_LABEL, `=${spent}`, TRACKER_SPENDING_SOURCE, GEM.garnet);

// ---- Section titles and headers (rows 17-18) ----
const section = (col, span, title) => trackerGetRange_(sh, 17, col, 1, span).merge().setValue(title)
.setFontSize(13).setFontWeight('bold').setFontColor(GEM.ink)
.setBorder(null, null, true, null, null, null, GEM.citrine, SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
section(6, 4, 'Accounts');
section(11, 4, 'Upcoming bills');
section(16, 3, 'Budget this month');
const header = (col, labels) => trackerGetRange_(sh, 18, col, 1, labels.length).setValues([labels])
.setBackground(V2.head).setFontColor(GEM.muted).setFontSize(9).setFontWeight('bold');
header(6, ['', 'Account', 'Balance', 'Status']);
header(11, ['', 'Service', 'Due', 'Amount']);
header(16, ['Category', 'Spent of budget', 'Progress']);

// ---- Accounts table ----
setTrackerFormula_(trackerGetRange_(sh, 'G19'), '=IFERROR(ARRAY_CONSTRAIN(SORT(FILTER({Accounts!C12:C, Accounts!N12:N, Accounts!M12:M}, ' +
'Accounts!C12:C<>""), 3, TRUE, 2, FALSE), 12, 2), "Open ' + menuPath_(MENU.open) + ' and choose Add account")');
setTrackerFormula_(trackerGetRange_(sh, 'F19'), '=ARRAYFORMULA(IF(G19:G30="", "", IFERROR(IMAGE(VLOOKUP(G19:G30, {Accounts!C12:C, Accounts!O12:O}, 2, FALSE)), "")))');
setTrackerFormula_(trackerGetRange_(sh, 'I19'), '=ARRAYFORMULA(IF(H19:H30="", "", IFERROR(IF(TODAY()-VLOOKUP(G19:G30, {Accounts!C12:C, Accounts!G12:G}, 2, FALSE)>StaleDays, "⚠️ Update", "✓ Fresh"), "")))');
trackerGetRange_(sh, 'H19:H30').setNumberFormat(FMT.money0).setHorizontalAlignment('right');

// ---- Upcoming bills table ----
setTrackerFormula_(trackerGetRange_(sh, 'L19'), dashboardUpcomingFormula_());
setTrackerFormula_(trackerGetRange_(sh, 'K19'), '=ARRAYFORMULA(IF(L19:L30="", "", IFERROR(IMAGE(VLOOKUP(L19:L30, {Services!B12:B, Services!R12:R}, 2, FALSE)), "")))');
trackerGetRange_(sh, 'M19:M30').setNumberFormat(FMT.dueDate);
trackerGetRange_(sh, 'N19:N30').setNumberFormat(FMT.money0).setHorizontalAlignment('right');

// ---- Budget table ----
setTrackerFormula_(trackerGetRange_(sh, 'P19'), '=IFERROR(ARRAY_CONSTRAIN(FILTER(Budget!A12:A, Budget!B12:B="Expense", Budget!A12:A<>""), 12, 1), "Add categories on the Budget tab")');
setTrackerFormula_(trackerGetRange_(sh, 'Q19'), DASHBOARD_BUDGET_SPENT);
for (let r = 19; r <= 30; r++) {
const pct = `IFERROR(VLOOKUP(P${r}, Budget!A12:F, 6, FALSE), 0)`;
setTrackerFormula_(trackerGetRange_(sh, r, 18), `=IF(P${r}="", "", SPARKLINE(MIN(1, ${pct}), {"charttype","bar"; "max",1; ` +
`"color1", IF(${pct}>=0.85, "${GEM.garnet}", IF(${pct}>=0.75, "${GEM.citrine}", "${GEM.emerald}"))}))`);
}
trackerGetRange_(sh, 'Q19:Q30').setHorizontalAlignment('right').setFontColor(GEM.muted);

// Row lines and conditional colours
[[6, 4], [11, 4], [16, 3]].forEach(([c, n]) => trackerGetRange_(sh, 19, c, 12, n)
.setBorder(null, null, null, null, null, true, GEM.line, SpreadsheetApp.BorderStyle.SOLID));
sh.setConditionalFormatRules([
cfFormula_('=AND(ISNUMBER($M19), $M19-TODAY()<=3)', trackerGetRange_(sh, 'M19:M30'), { bg: C.redBg, color: GEM.garnet, bold: true }),
cfFormula_('=AND(ISNUMBER($M19), $M19-TODAY()<=7)', trackerGetRange_(sh, 'M19:M30'), { bg: C.amberBg, color: GEM.citrine }),
cfFormula_('=$H19<0', trackerGetRange_(sh, 'H19:H30'), { color: GEM.garnet }),
cfFormula_('=ISNUMBER(SEARCH("Update", $I19))', trackerGetRange_(sh, 'I19:I30'), { color: GEM.citrine, bold: true }),
cfFormula_('=ISNUMBER(SEARCH("Fresh", $I19))', trackerGetRange_(sh, 'I19:I30'), { color: GEM.emerald }),
// Bills mode: the viewing month has no effect, so dim and strike it.
cfFormula_('=LEFT($B$5,8)="Current "', trackerGetRange_(sh, 'B6:C6'), { color: GEM.onInk, strike: true })
]);

// ---- Chart data on Calc ----
trackerGetRange_(calc, 'N1:O1').setValues([['Category', 'Spent']]);
setTrackerFormula_(trackerGetRange_(calc, 'N2'), '=IFERROR(ARRAY_CONSTRAIN(SORT(FILTER({Budget!A12:A, Budget!D12:D}, Budget!B12:B="Expense", Budget!D12:D>0), 2, FALSE), 5, 2), {"No spending yet", 0})');
trackerGetRange_(calc, 'N7').setValue('Other');
setTrackerFormula_(trackerGetRange_(calc, 'O7'), '=MAX(0, SUMIFS(Budget!D12:D, Budget!B12:B, "Expense") - SUM(O2:O6))');
trackerGetRange_(calc, 'Q1:R1').setValues([['Group', 'Amount']]);
trackerGetRange_(calc, 'Q2:Q5').setValues([['Cash'], ['Investments'], ['Retirement'], ['Debt and taxes']]);
setTrackerFormula_(trackerGetRange_(calc, 'R2'), '=SUMIFS(Accounts!F12:F, Accounts!M12:M, "Cash")');
setTrackerFormula_(trackerGetRange_(calc, 'R3'), '=SUMIFS(Accounts!F12:F, Accounts!M12:M, "Investments")');
setTrackerFormula_(trackerGetRange_(calc, 'R4'), '=SUMIFS(Accounts!F12:F, Accounts!M12:M, "Retirement")');
setTrackerFormula_(trackerGetRange_(calc, 'R5'), '=SUMIFS(Accounts!F12:F, Accounts!L12:L, "Liability")');

setTrackerValues_(trackerGetRange_(calc, 'T1:V3'), [
  ['Category', 'Expected', 'Actual'],
  ['Income', '=SUMIF(Budget!B12:B,"Income",Budget!C12:C)',
    '=SUMIFS(Transactions!E12:E,Transactions!H12:H,"Income",' + DASHBOARD_MONTH_TRANSACTIONS + ')'],
  ['Spending', '=SUMIF(Budget!B12:B,"Expense",Budget!C12:C)',
    '=SUMIFS(Transactions!E12:E,Transactions!H12:H,"Expense",' + DASHBOARD_MONTH_TRANSACTIONS + ')']
]);
trackerGetRangeList_(calc, ['O2:O7', 'R2:R5', 'U2:V3']).setNumberFormat('$#,##0.00');

// ---- Dashboard charts (row 6) ----
const chart = (type, range, title, col, width, extra) => {
let b = sh.newChart().setChartType(type).addRange(range).setNumHeaders(1)
.setHiddenDimensionStrategy(Charts.ChartHiddenDimensionStrategy.SHOW_BOTH)
.setPosition(6, col, 0, 0)
.setOption('title', title)
.setOption('titleTextStyle', { color: '#FFFFFF', fontSize: 13, bold: true, fontName: FONT })
.setOption('fontName', FONT)
.setOption('legend', { position: 'right', textStyle: { color: V2.chartText, fontName: FONT, fontSize: 10 } })
.setOption('width', width).setOption('height', 228)
.setOption('backgroundColor', GEM.ink);
Object.keys(extra).forEach(k => { b = b.setOption(k, extra[k]); });
sh.insertChart(b.build());
};
chart(Charts.ChartType.PIE, trackerGetRange_(calc, 'N1:O7'), 'Where the money went', 6, 360, {
pieHole: 0.6, pieSliceBorderColor: GEM.ink, pieSliceText: 'none'
});
chart(Charts.ChartType.PIE, trackerGetRange_(calc, 'Q1:R5'), 'What you own and owe', 11, 346, {
pieHole: 0.6, pieSliceBorderColor: GEM.ink, pieSliceText: 'none'
});
chart(Charts.ChartType.BAR, trackerGetRange_(calc, 'T1:V3'), 'Expected vs. actual', 16, 380, {
  isStacked: false,
  colors: ['#C8D1E3', '#E2B54A'],
  legend: { position: 'top', textStyle: { color: V2.chartText, fontName: FONT, fontSize: 10 } },
  hAxis: { format: '$#,##0', textStyle: { color: V2.chartMuted, fontName: FONT, fontSize: 9 } },
  vAxis: { textStyle: { color: V2.chartText, fontName: FONT, fontSize: 10 } }
});
trackerGetRange_(sh, 1, 5, 31, 14).setFontFamily(FONT);
sh.setFrozenRows(0);
applyTrackerLayoutDimensions_(ss, [S.dash]);
}

/** Hover notes for the v2 dashboard (replaces the v1 dashboard notes). */
function dashNotesV2_(ss) {
const sh = ss.getSheetByName(S.dash);
if (!sh) return;
trackerGetRange_(sh, 1, 1, sh.getMaxRows(), sh.getMaxColumns()).clearNote();
const n = {
B2: howToStart_(ss),
B6: '📅 VIEWING MONTH\nChoose a billing cycle with logged transactions. The cycle (set on Settings) filters logged income and spending. One cycle applies to the whole tracker; start days are limited to 1–28. In Bills mode the dashboard always shows the current period; switch Settings to Transactions to browse past ones. Account balances and the recurring bill plan use the latest entries.',
B9: '🧮 NET WORTH\nEverything you own minus everything you owe, from the Accounts tab.',
B12: '🎯 LEFT TO SPEND\nGold = spent so far this month. Dark = what\'s left of your total Expense budget.',
B15: "CASH FLOW\nBills mode uses planned income and monthly commitments. Transactions mode uses logged income and expenses. Transfers are excluded.",
B20: '📅 NEXT BILLS\nThe 3 bills due soonest, from the Services tab.',
F2: '💵 CASH ON HAND\nChecking, savings and money market balances on the Accounts tab.',
H2: '📈 INVESTED\nBrokerage, IRA / 401k and HSA balances on the Accounts tab.',
K2: '💳 DEBT AND TAXES\nCredit cards, loans and taxes owed on the Accounts tab. Type those balances as positive numbers.',
M2: '🧾 FIXED BILLS / MONTH\nWhat your bills and subscriptions cost per month (Services tab). Paused and Closed are left out.',
P2: "INCOME\nBills mode uses Budget income targets. Transactions mode uses logged income for the viewing month.",
Q2: "SPENDING\nBills mode shows monthly commitments from Services & bills. Transactions mode shows logged expenses for the viewing month.",
F17: '🏦 ACCOUNTS\nEvery account from the Accounts tab, biggest balances first. Edit them on the Accounts tab.',
I18: 'STATUS\n✓ Fresh = updated recently. ⚠️ Update = older than Settings C7 days.',
K17: '📅 UPCOMING BILLS\nBills due within Settings C6 days, soonest first. Red = within 3 days, orange = within 7.',
P17: '🎯 BUDGET THIS MONTH\nEach Expense category: spent vs. budget. Green = on track, gold = 75% used, red = 85% or more.\nChange amounts on the Budget tab.'
};
Object.keys(n).forEach(a1 => trackerGetRange_(sh, a1).setNote(n[a1]));
}
// ---------- Spending source (Bills or Transactions) -------------------------
// Spending source (v1.3): "Bills (Services tab)" uses planned monthly bills; "Transactions" uses logged purchases.
const SPEND = {
bills: `SUMIFS(Services!O12:O, Services!B12:B, "<>", Services!G12:G, "<>${STATUS.closed}", Services!G12:G, "<>${STATUS.paused}")`,
income: 'SUMIFS(Budget!C12:C, Budget!B12:B, "Income")'
};

function applySpendMode_(ss) {
// Budget "Actual (month)": bills per category in Bills mode, logged transactions otherwise
const tx = 'SUMIFS(Transactions!E12:E, Transactions!C12:C, cat, Transactions!A12:A, ">="&MonthStart, Transactions!A12:A, "<="&CycleEnd)';
const bills = `SUMIFS(Services!O12:O, Services!C12:C, cat, Services!G12:G, "<>${STATUS.closed}", Services!G12:G, "<>${STATUS.paused}")`;
const bud = ss.getSheetByName(S.budget);
setTrackerFormula_(trackerGetRange_(bud, 'D11'), `={IF(SpendMode="Transactions","Logged (month)","Planned / committed"); MAP(A12:A, B12:B, C12:C, LAMBDA(cat, kind, plan, IF(cat="", "", ` +
`IF(SpendMode="Transactions", ${tx}, IF(kind="Income", plan, IF(kind="Transfer", 0, ${bills}))))))}`);
trackerGetRange_(bud, 'D11').setNote('Bills mode shows monthly bill equivalents for expenses and the planned income target. Transactions mode shows logged amounts for the viewing month.');
}

function buildDashboardNavigation_(ss) {
  const dash = ss.getSheetByName(S.dash);
  const theme = currentTheme_(ss);
  trackerGetRange_(dash, 'B24:C32').breakApart().clearContent();
  trackerGetRange_(dash, 'B24:C32').setBackground(theme.gem.ink).setFontFamily(theme.font)
    .setFontColor('#FFFFFF').setFontSize(11).setFontStyle('normal');
  dash.setRowHeight(24, 14);
  dash.setRowHeight(25, 26);
  trackerGetRange_(dash, 'B25:C25').merge().setValue('Go to').setFontColor(theme.gem.onInk)
    .setFontSize(9).setBorder(true, false, false, false, false, false,
      theme.gem.onInk, SpreadsheetApp.BorderStyle.SOLID);
  [['Bills', S.svc], ['Budget', S.budget], ['Accounts', S.acct], ['Transactions', S.tx], ['Settings', S.settings]]
    .forEach(([label, name], index) => {
      const target = ss.getSheetByName(name);
      if (!target) return;
      setTrackerFormula_(trackerGetRange_(dash, 26 + index, 2, 1, 2).merge(), '=HYPERLINK("#gid=' + target.getSheetId() + '", "◆  ' + label + '")')
        .setFontColor('#FFFFFF').setFontLine('none');
      dash.setRowHeight(26 + index, 30);
    });
  dash.setRowHeight(31, 12);
  dash.setRowHeight(32, 44);
  trackerGetRange_(dash, 'B32:C32').merge().setValue('Get Organized · Get Productive · Get Ahead')
    .setFontColor(theme.gem.onInk).setFontSize(8).setFontStyle('italic')
    .setWrap(true).setVerticalAlignment('middle');
}
