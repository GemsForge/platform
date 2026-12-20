/**
 * ============================================================================
 *  GemsForge · Personal Finance Dashboard for Google Sheets
 *  Sample template (fictional data) · v1.9.0 (changelog in Changelog.gs)
 * ============================================================================
 *  WHAT THIS BUILDS
 *    Dashboard     KPI tiles, accounts with logos, upcoming bills, budget bars, charts
 *    Transactions  Every dollar in and out (open the tracker and choose an action)
 *    Accounts      Checking, savings, cards, loans, IRA, IRS... balances + logos
 *    Services      Bills and subscriptions catalog (the original template, upgraded)
 *    Budget        Categories, monthly targets, live actuals
 *    Settings      Owner name, dropdown lists, thresholds
 *    Calc          Hidden helper tab that feeds the charts
 *
 *  PROJECT FILES (one job each; keep BudgetTracker.gs and Theme.gs first in the list)
 *    BudgetTracker.gs  Configuration, menu, bill status, entry points, sheet helpers
 *    Theme.gs          Palettes, Settings, and appearance
 *    Tabs.gs           Budget, Accounts, Services, Transactions, Calc, dropdowns
 *    SampleData.gs     Sample data and clearing
 *    EntryForms.gs     Tracker sidebar and the entry actions it saves
 *    WebApp.gs         Mobile dashboard (doGet) and its server actions
 *    WebCache.gs       Short-lived cache that makes the mobile dashboard open fast
 *    Booklet.gs        Monthly booklet PDF
 *    HelpNotes.gs      Hover notes
 *    Dashboard.gs      Dashboard layout and spending source
 *    Layout.gs         Tab pages and visual preferences
 *    Changelog.gs      Release history
 *    EntryPage.html    Sidebar and mobile dashboard page
 *    BookletFont*.html, BookletMark.html  Booklet assets, loaded only for a PDF
 *
 *  HOW TO INSTALL
 *    1. Open your Google Sheet, then choose Extensions > Apps Script.
 *    2. Add or replace every file listed above, keeping the names exactly.
 *       Save the project and reload the spreadsheet.
 *    3. For a blank sample sheet only, run setupBudgetTracker to build the template.
 *       For a sheet that already has the v1.7 layout, no setup or reset is required.
 *
 *  THE LOGO TRICK
 *    Each row gets a calculated "Logo URL" column:
 *      1) the Logo Override URL if one was pasted, otherwise
 *      2) Google's favicon service for the row's Website (or the Login Link's domain).
 *    The Logo column is simply  =IMAGE(Logo URL).  No uploads, no Drive sharing,
 *    and a new row gets its logo the moment the website is typed.
 *
 *  FONT
 *    Workbook and form palettes are defined in Theme.gs.
 * ============================================================================
 */

// ---------- Configuration ----------------------------------------------------
const S = {
  dash: 'Dashboard', tx: 'Transactions', acct: 'Accounts', svc: 'Services',
  budget: 'Budget', settings: 'Settings', calc: 'Calc'
};
const TABLE_HEADER = 11;
const TABLE_START = TABLE_HEADER + 1;
const ORDER = [S.dash, S.acct, S.svc, S.budget, S.tx, S.settings, S.calc];
const COMPACT_TABLES = new Set([S.acct, S.tx]);

function trackerTableHeader_(name) {
  return COMPACT_TABLES.has(name) ? 7 : TABLE_HEADER;
}

function trackerTableStart_(sheet) {
  return trackerTableHeader_(sheet.getName()) + 1;
}

function trackerTableRowToken_(name, token) {
  if (!COMPACT_TABLES.has(name)) return token;
  return token.replace(/^([$]?)(11|12)$/, (_, absolute, row) => absolute + (Number(row) - 4));
}
// Visible data tabs have a deliberately narrow blank column A for left padding.
// Dashboard and hidden Calc retain their original coordinates.
const TRACKER_SPACER_SHEETS = new Set([S.tx, S.acct, S.svc, S.budget, S.settings]);

function trackerColumnOffset_(sheet) {
  return sheet && TRACKER_SPACER_SHEETS.has(sheet.getName()) ? 1 : 0;
}

/** Route all script ranges through the spacer-aware coordinate mapper. */
function trackerGetRange_(sheet, ...args) {
  const offset = trackerColumnOffset_(sheet);
  if (offset && args.length === 1 && typeof args[0] === 'string') {
    args[0] = shiftTrackerA1_(args[0], offset, sheet.getName());
  } else if (offset && args.length >= 2 && typeof args[0] === 'number' && typeof args[1] === 'number') {
    args[1] += offset;
  }
  return sheet.getRange.apply(sheet, args);
}

function trackerGetRangeList_(sheet, a1Ranges) {
  const offset = trackerColumnOffset_(sheet);
  return sheet.getRangeList(offset ? a1Ranges.map(a1 => shiftTrackerA1_(a1, offset, sheet.getName())) : a1Ranges);
}

/** Shift A1 column tokens while preserving absolute markers and row numbers. */
function shiftTrackerA1_(a1, offset, name) {
  return String(a1).replace(/(^|[:,])(\$?)([A-Z]{1,3})(\$?\d*)(?=$|[:,])/g,
    (match, sep, abs, letters, row) => sep + abs +
      trackerColumnName_(trackerColumnNumber_(letters) + offset) + trackerTableRowToken_(name, row));
}

function trackerColumnNumber_(letters) {
  return letters.split('').reduce((n, letter) => n * 26 + letter.charCodeAt(0) - 64, 0);
}

function trackerColumnName_(number) {
  let out = '';
  while (number > 0) {
    const rem = (number - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    number = Math.floor((number - 1) / 26);
  }
  return out;
}

/**
 * Shift local formula references for a padded target and explicit references
 * to padded tabs for Dashboard/Calc formulas. Named references remain intact.
 */
function shiftTrackerFormula_(formula, targetSheet) {
  const localOffset = trackerColumnOffset_(targetSheet);
  const localName = targetSheet.getName();
  const paddedNames = new Set(TRACKER_SPACER_SHEETS);
  const ref = /(^|[^A-Za-z0-9_.])(?:(Dashboard|Transactions|Accounts|Services|Budget|Settings)!)?(\$?)([A-Z]{1,3})(\$?\d*)/g;
  let previousReferenceSheet = null;
  // Formula literals are opaque, except for the known INDIRECT reference to
  // the stale-balance preference (whose visible location moved from B7 to C7).
  let formulaText = String(formula).replace(/INDIRECT\((["'])Settings!B7\1\)/g, 'INDIRECT($1Settings!C7$1)');
  const literals = [];
  formulaText = formulaText.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, literal => {
    const index = literals.push(literal) - 1;
    return '\u0001' + index + '\u0002';
  });
  const shifted = formulaText.replace(ref, (m, prefix, tab, abs, col, row, index, source) => {
    const after = source[index + m.length] || '';
    const isCell = !!row || after === ':' || prefix.endsWith(':');
    if (!isCell || after === '(') return m;
    // A range end (":X") belongs to the sheet of the reference just before it,
    // including an unqualified local one; remembering only the last tab name
    // shifted "P19:P30" after a Budget! reference to "P19:Q30" (circular).
    const referenceSheet = tab || (prefix.endsWith(':') ? previousReferenceSheet : null);
    previousReferenceSheet = referenceSheet;
    const offset = referenceSheet ? (paddedNames.has(referenceSheet) ? 1 : 0) : localOffset;
    if (!offset) return m;
    return prefix + (tab ? tab + '!' : '') + abs +
      trackerColumnName_(trackerColumnNumber_(col) + offset) + trackerTableRowToken_(referenceSheet || localName, row);
  });
  return shifted.replace(/\u0001(\d+)\u0002/g, (_, index) => literals[Number(index)]);
}

function setTrackerFormula_(range, formula) {
  return range.setFormula(shiftTrackerFormula_(formula, range.getSheet()));
}

function setTrackerValues_(range, values) {
  const sheet = range.getSheet();
  const mapped = values.map(row => row.map(value =>
    typeof value === 'string' && value.startsWith('=')
      ? shiftTrackerFormula_(value, sheet)
      : value));
  return range.setValues(mapped);
}

const FMT = {
  money: '$#,##0.00;[Red]-$#,##0.00',
  money0: '$#,##0;[Red]-$#,##0',
  date: 'mmm d, yyyy',
  shortDate: 'mmm d',
  dueDate: 'ddd, mmm d',
  pct: '0%',
  days: '[=0]"Today";[=1]"Tomorrow";0" days"'
};

const STATUS = { active: '✅ Active', expiring: '⌛️ Expiring', paused: '⏸️ Paused', closed: '🚫 Closed' };

const BUDGET_CATEGORIES = [
  ['🏠 Home', 'Expense', 3800],
  ['⚡ Utilities', 'Expense', 280],
  ['🛒 Groceries', 'Expense', 600],
  ['🍽️ Dining', 'Expense', 250],
  ['🛞 Auto', 'Expense', 450],
  ['🏥 Medical', 'Expense', 150],
  ['💪 Health & Wellness', 'Expense', 100],
  ['💳 Finance', 'Expense', 450],
  ['📱 Subscription', 'Expense', 60],
  ['🛍️ Shopping', 'Expense', 200],
  ['🎉 Leisure', 'Expense', 150],
  ['🎁 Giving', 'Expense', 200],
  ['💼 Paycheck', 'Income', 6500],
  ['💵 Side Income', 'Income', 500],
  ['🔁 Transfer', 'Transfer', 0]
];

// ---------- Menu -------------------------------------------------------------
function onOpen() {
  const ui = SpreadsheetApp.getUi();
  const maintenance = ui.createMenu('Maintenance')
    .addItem(MENU.refresh, 'rebuildDashboard')
    .addItem(MENU.repair, 'rebuildFormatting')
    .addItem('Update appearance choices', 'updateAppearanceDropdown')
    .addSeparator()
    .addItem(MENU.sample, 'loadSampleData')
    .addItem(MENU.clear, 'clearAllData');
  const menu = ui.createMenu(MENU_NAME)
    .addItem(MENU.open, 'showTrackerSidebar')
    .addItem(MENU.pdf, 'showMonthlyPdfExport')
    .addItem(MENU.phone, 'connectTrackerWebApp')
    .addItem(MENU.howTo, 'showHowTo')
    .addSeparator()
    .addItem(MENU.look, 'applyTrackerAppearance')
    .addSubMenu(maintenance);
  if (trackerDeveloperMode_()) {
    menu.addSubMenu(ui.createMenu('Developer')
      .addItem(MENU.sample, 'loadSampleData')
      .addItem(MENU.reset, 'setupBudgetTracker')
      .addItem(MENU.formatServices, 'formatServicesSummary')
      .addItem(MENU.formatBudget, 'formatBudgetSummary')
      .addSeparator()
      .addItem('Turn off developer mode', 'disableDeveloperMode'));
  }
  menu.addToUi();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  try { if (ss) ensureServicesPayment_(ss); }
  catch (error) { console.warn('Payment columns were not added: ' + error.message); }
  try { if (ss) syncServicesPaidBoxes_(ss); }
  catch (error) { console.warn('Paid boxes were not synced: ' + error.message); }
  try { if (ss) ensureDashboardPaidRule_(ss); }
  catch (error) { console.warn('Dashboard paid color was not applied: ' + error.message); }
  try { if (ss) ensureBudgetCategories_(ss); }
  catch (error) { console.warn('Category notes were not added: ' + error.message); }
  try { if (ss) ensureDashboardBudgetSpent_(ss); }
  catch (error) { console.warn('Dashboard budget column was not repaired: ' + error.message); }
  const settings = ss && ss.getSheetByName(S.settings);
  if (settings && trackerGetRange_(settings, 'A10').getValue() === 'Appearance') {
    const mode = trackerGetRange_(settings, TRACKER_SETTINGS.appearance).getValue();
    if (trackerAppearanceIcon_(mode) !== mode) {
      try { updateAppearanceDropdown(); }
      catch (error) { console.warn('Appearance choices were not migrated: ' + error.message); }
    }
  }
}

// ---------- Bill payment status (Services S:U) ---------------------------------
// S "Mark paid" checkbox stamps T "Last paid"; U "Payment" is calculated:
// Paid (this cycle), Overdue, Due (within 7 days), or Current.
const PAYMENT = { paid: '✓ Paid', overdue: 'Overdue', due: 'Due', current: 'Current' };
const PAYMENT_LEAD_DAYS = 7;

const DASHBOARD_BUDGET_SPENT = '=ARRAYFORMULA(IF(P19:P30="", "", IFERROR(TEXT(VLOOKUP(P19:P30, Budget!A12:D, 4, FALSE), "$#,##0") & " of " & TEXT(VLOOKUP(P19:P30, Budget!A12:D, 3, FALSE), "$#,##0"), "")))';

/** Rewrites Dashboard Q19 when an older build saved it with a circular P19:Q30 range. */
function ensureDashboardBudgetSpent_(ss) {
  const sh = ss.getSheetByName(S.dash);
  if (!sh) return;
  const cell = trackerGetRange_(sh, 'Q19');
  const want = shiftTrackerFormula_(DASHBOARD_BUDGET_SPENT, sh);
  const have = cell.getFormula();
  if (have && have !== want && /P19:Q30/i.test(have)) cell.setFormula(want);
}

function servicesPaymentFormula_() {
  const lead = PAYMENT_LEAD_DAYS;
  return `={"Payment"; MAP(B12:B, F12:F, G12:G, P12:P, Q12:Q, T12:T, LAMBDA(svc, occ, status, nd, dl, lp, ` +
    `IF(OR(svc="", nd="", status="${STATUS.closed}", status="${STATUS.paused}"), "", ` +
    `LET(unit, IFERROR(VLOOKUP(occ, Occurrences, 3, FALSE), "M"), stepN, IFERROR(VLOOKUP(occ, Occurrences, 4, FALSE), 1), ` +
    `prev, IF(occ="One-time", nd, IF(unit="D", nd-stepN, EDATE(nd, -stepN))), ` +
    `IF(AND(lp<>"", lp>=nd-${lead}), "${PAYMENT.paid}", ` +
    `IF(dl<0, "${PAYMENT.overdue}", ` +
    `IF(AND(lp<>"", lp<prev-${lead}, prev<=TODAY(), occ<>"One-time"), "${PAYMENT.overdue}", ` +
    `IF(dl<=${lead}, "${PAYMENT.due}", ` +
    `IF(AND(lp<>"", lp>=prev-${lead}), "${PAYMENT.paid}", "${PAYMENT.current}")))))))))}`;
}

/** Adds the payment columns to Services without moving any existing column. Safe to run repeatedly. */
function ensureServicesPayment_(ss) {
  const sh = ss.getSheetByName(S.svc);
  if (!sh) return;
  const offset = trackerColumnOffset_(sh);
  const need = 21 + offset + 1;
  if (sh.getMaxColumns() < need) sh.insertColumnsAfter(sh.getMaxColumns(), need - sh.getMaxColumns());
  const header = trackerGetRange_(sh, 'S11:U11');
  const fresh = trackerGetRange_(sh, 'U11').getFormula() === '' ||
    trackerGetRange_(sh, 'U11').getFormula() !== shiftTrackerFormula_(servicesPaymentFormula_(), sh);
  if (trackerGetRange_(sh, 'S11').getValue() !== 'Mark paid') {
    trackerGetRange_(sh, 'D11').copyTo(header, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
    trackerGetRange_(sh, 'S11:T11').setValues([['Mark paid', 'Last paid']]);
    trackerGetRange_(sh, 'S11').setNote('Tick when you pay this bill; today goes in Last paid. Untick to undo. The tick clears itself when the next billing cycle starts.');
    trackerGetRange_(sh, 'T11').setNote('Date of the most recent payment. Edit it to correct a payment.');
    trackerGetRange_(sh, 'U11').setNote('Calculated. Paid = paid for this billing cycle · Due = due within ' +
      PAYMENT_LEAD_DAYS + ' days · Overdue = the last due date passed unpaid · Current = nothing due yet.');
    sh.setColumnWidth(19 + offset, 90);
    sh.setColumnWidth(20 + offset, 100);
    sh.setColumnWidth(21 + offset, 100);
  }
  if (!fresh && trackerGetRange_(sh, 'S11').getValue() === 'Mark paid' && trackerGetRange_(sh, 'S12').getDataValidation()) {
    styleServicesPayment_(ss);
    return;
  }
  setTrackerFormula_(trackerGetRange_(sh, 'U11'), servicesPaymentFormula_());
  const rows = sh.getMaxRows() - 11;
  const boxes = trackerGetRange_(sh, 12, 19, rows, 1);
  boxes.setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build()).setHorizontalAlignment('center');
  trackerGetRange_(sh, 12, 20, rows, 1).setNumberFormat('mmm d, yyyy').setHorizontalAlignment('right');
  trackerGetRange_(sh, 12, 21, rows, 1).setHorizontalAlignment('left').setFontWeight('bold');
  const marker = '$U12="' + PAYMENT.paid + '"';
  const rules = sh.getConditionalFormatRules().filter(rule => {
    const condition = rule.getBooleanCondition();
    return !(condition && String(condition.getCriteriaValues()[0] || '').includes(shiftTrackerA1_('$U12', offset, S.svc)));
  });
  const range = trackerGetRange_(sh, 'U12:U');
  rules.unshift(
    cfFormula_(marker, trackerGetRange_(sh, 'P12:P'), { bg: C.greenBg, color: C.green }),
    cfFormula_(marker, trackerGetRange_(sh, 'Q12:Q'), { bg: C.greenBg, color: C.green, strike: true }));
  rules.push(
    cfFormula_(marker, range, { bg: C.greenBg, color: C.green }),
    cfFormula_('=$U12="' + PAYMENT.overdue + '"', range, { bg: C.redBg, color: C.red }),
    cfFormula_('=$U12="' + PAYMENT.due + '"', range, { bg: C.amberBg, color: C.amber }),
    cfFormula_('=$U12="' + PAYMENT.current + '"', range, { color: C.muted }));
  sh.setConditionalFormatRules(rules);
  styleServicesPayment_(ss);
}

/**
 * Puts the payment columns beside the due dates: Website through Monthly Equiv. (J:O) and
 * Logo URL (R) go in collapsible "details" groups, collapsed once when first created.
 * Also extends the table's banding, heading band, and appearance colors to S:U.
 */
function styleServicesPayment_(ss) {
  const sh = ss.getSheetByName(S.svc);
  if (!sh || trackerGetRange_(sh, 'S11').getValue() !== 'Mark paid') return;
  const offset = trackerColumnOffset_(sh);
  const theme = currentTheme_(ss);
  const settings = ss.getSheetByName(S.settings);
  const dark = settings ? trackerUsesDarkAppearance_(settings) : false;
  const p = trackerAppearancePalette_(theme, dark);
  const g = theme.gem;

  // Collapsible detail groups (created once, so an expanded group stays expanded).
  [[10, 6], [18, 1]].forEach(([column, width]) => {
    const physical = column + offset;
    let grouped = false;
    try { grouped = sh.getColumnGroupDepth(physical) > 0; } catch (error) { grouped = false; }
    if (!grouped) {
      sh.getRange(1, physical, 1, width).shiftColumnGroupDepth(1);
      try { sh.getColumnGroup(physical, 1).collapse(); } catch (error) { console.warn(error.message); }
    }
  });
  sh.setColumnGroupControlPosition(SpreadsheetApp.GroupControlTogglePosition.AFTER);

  // Keep the payment columns readable (a formatting rebuild can narrow them).
  [[19, 96], [20, 110], [21, 100]].forEach(([column, width]) => {
    if (sh.getColumnWidth(column + offset) < width) sh.setColumnWidth(column + offset, width);
  });

  // Banding: widen the table band to include S:U.
  sh.getBandings().forEach(banding => {
    const range = banding.getRange();
    if (range.getRow() >= 12 && range.getColumn() === 1 + offset && range.getLastColumn() < 21 + offset) {
      banding.setRange(sh.getRange(range.getRow(), range.getColumn(), range.getNumRows(), 21));
    }
  });

  // Heading band and summary canvas continue across S:U; header cells match the table header.
  trackerGetRange_(sh, 'S1:U2').setBackground(g.ink);
  trackerGetRange_(sh, 'S3:U10').setBackground(p.canvas);
  trackerGetRange_(sh, 'S11:U11').setBackground(g.ink).setFontColor('#FFFFFF')
    .setFontFamily(theme.font).setFontWeight('bold');
  trackerGetRange_(sh, 'U11').setBackground(g.inkSoft).setFontColor(g.onInk);
  const body = trackerGetRange_(sh, 12, 19, sh.getMaxRows() - 11, 3);
  body.setFontFamily(theme.font).setFontColor(p.text);
  trackerGetRange_(sh, 12, 19, sh.getMaxRows() - 11, 1).setFontColor(p.muted);
}

/** Dashboard Upcoming bills list: plain service names so the logo lookup matches. */
function dashboardUpcomingFormula_() {
  return '=IFERROR(ARRAY_CONSTRAIN(SORT(FILTER({Services!B12:B, Services!P12:P, Services!D12:D}, ' +
    `Services!B12:B<>"", Services!P12:P<>"", Services!G12:G<>"${STATUS.closed}", Services!G12:G<>"${STATUS.paused}", ` +
    'Services!Q12:Q>=0, Services!Q12:Q<=UpcomingDays), 2, TRUE), 12, 3), "Nothing due in the next " & UpcomingDays & " days")';
}

/**
 * Dashboard Upcoming bills: due dates read the bill's Payment status from Services.
 * Paid = green, Overdue = red; these rules run before the due-soon colors.
 * Also restores plain names in L19 if an earlier build prefixed ✓ or ⚠ (which hid the logos).
 */
function ensureDashboardPaidRule_(ss) {
  const dash = ss.getSheetByName(S.dash);
  const services = ss.getSheetByName(S.svc);
  if (!dash || !services) return;
  // Budget this month: Category (P) fits Health & Wellness; Progress (R) gives up the space.
  if (dash.getColumnWidth(16) < 165) { dash.setColumnWidth(16, 165); dash.setColumnWidth(18, 100); }
  const l19 = trackerGetRange_(dash, 'L19');
  if (/✓ |⚠ /.test(l19.getFormula())) setTrackerFormula_(l19, dashboardUpcomingFormula_());
  const offset = trackerColumnOffset_(services);
  const col = n => trackerColumnName_(n + offset);
  const status = 'IFERROR(INDEX(INDIRECT("Services!' + col(21) + '12:' + col(21) + '"),MATCH($L19,INDIRECT("Services!' +
    col(2) + '12:' + col(2) + '"),0)),"")';
  const tag = 'INDIRECT("Services!' + col(21);
  const rules = dash.getConditionalFormatRules().filter(rule => {
    const condition = rule.getBooleanCondition();
    const text = String(condition && condition.getCriteriaValues()[0] || '');
    return !(text.includes(tag) || text.includes('LEFT($L19,1)'));
  });
  const range = trackerGetRange_(dash, 'M19:M30');
  rules.unshift(
    cfFormula_('=' + status + '="' + PAYMENT.paid + '"', range, { bg: C.greenBg, color: C.green }),
    cfFormula_('=' + status + '="' + PAYMENT.overdue + '"', range, { bg: C.redBg, color: C.red, bold: true }));
  dash.setConditionalFormatRules(rules);
}

/** Stamp Last paid for a service row (logical Services row number). */
function stampServicePaid_(sheet, row, date) {
  trackerGetRange_(sheet, row, 20).setValue(date);
  trackerGetRange_(sheet, row, 19).setValue(true);
}

/** Simple trigger: the Mark paid checkbox on Services stamps Last paid and clears itself. */
function onEdit(e) {
  try { trackerCacheClear_(e && e.source); } catch (_) {}
  try {
    const range = e && e.range;
    const cycleCell = range && range.getSheet().getName() === S.settings && e.source.getRangeByName('CycleDay');
    if (cycleCell && range.getA1Notation() === cycleCell.getA1Notation()) {
      applyTrackerCycleFormats_(e.source);
      return;
    }
    if (!range || range.getSheet().getName() !== S.svc) return;
    const sheet = range.getSheet();
    const offset = trackerColumnOffset_(sheet);
    const col = 19 + offset;
    if (range.getLastColumn() < col || range.getColumn() > col) return;
    const values = sheet.getRange(range.getRow(), col, range.getNumRows(), 1).getValues();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    values.forEach(([ticked], i) => {
      const row = range.getRow() + i;
      if (row < 12) return;
      const name = sheet.getRange(row, 2 + offset).getValue();
      const lastPaid = sheet.getRange(row, col + 1);
      if (!name) { if (ticked === true) sheet.getRange(row, col).setValue(false); return; }
      // Ticked: paid today (keep an existing date for this cycle). Unticked: undo the payment.
      if (ticked === true) {
        const status = sheet.getRange(row, col + 2).getValue();
        if (status !== PAYMENT.paid || !lastPaid.getValue()) lastPaid.setValue(today);
      } else {
        lastPaid.clearContent();
      }
    });
  } catch (error) {
    console.warn('Mark paid: ' + error.message);
  }
}

/**
 * Keeps each Paid box in step with the Payment status: ticked while the bill is paid
 * for the current cycle, cleared automatically once the next cycle starts.
 */
function syncServicesPaidBoxes_(ss) {
  const sh = ss.getSheetByName(S.svc);
  if (!sh || trackerGetRange_(sh, 'S11').getValue() !== 'Mark paid') return;
  SpreadsheetApp.flush();
  const last = Math.max(12, sh.getLastRow());
  const rows = trackerGetRange_(sh, 'B12:U' + last).getValues();
  const boxes = rows.map(row => [Boolean(row[0]) && row[19] === PAYMENT.paid]);
  const current = trackerGetRange_(sh, 'S12:S' + last).getValues();
  if (boxes.some(([value], i) => value !== (current[i][0] === true))) {
    trackerGetRange_(sh, 'S12:S' + last).setValues(boxes);
  }
}

// What belongs in each default category. Shown as a note on the Budget tab's Category cells.
const CATEGORY_NOTES = {
  '🏠 Home': 'Rent or mortgage, HOA dues, renters or home insurance, repairs and upkeep.',
  '⚡ Utilities': 'Electric, gas, water, trash, internet, and phone service.',
  '🛒 Groceries': 'Food and household staples bought at grocery stores.',
  '🍽️ Dining': 'Restaurants, takeout, delivery, and coffee shops.',
  '🛞 Auto': 'Car insurance, fuel, maintenance, registration, parking, and tolls. Car loan payments go in Finance.',
  '🏥 Medical': 'Doctor, dentist, and vision appointments, copays and fees, prescriptions, health insurance premiums, and medical bills.',
  '💪 Health & Wellness': 'Gym memberships, fitness classes, personal training, spa and massage, and wellness apps. Not usually a deductible medical expense.',
  '💳 Finance': 'Credit card and loan payments, bank fees, and interest.',
  '📱 Subscription': 'Streaming, software, and other automatic memberships. Gym memberships go in Health & Wellness.',
  '🛍️ Shopping': 'Clothing, household goods, electronics, and online orders.',
  '🎉 Leisure': 'Entertainment, hobbies, events, and travel.',
  '🎁 Giving': 'Gifts, donations, and tithes.',
  '💼 Paycheck': 'Take-home pay from your main job.',
  '💵 Side Income': 'Freelance work, resale, and other income.',
  '🔁 Transfer': 'Money moved between your own accounts. Not counted as income or spending.'
};
const TRACKER_NEW_CATEGORIES = [['💪 Health & Wellness', 'Expense', 100], ['🛍️ Shopping', 'Expense', 200]];
const TRACKER_CATEGORY_MIGRATION = 'GEMSFORGE_CATEGORIES_V186';

/** Adds category notes on Budget, and (once per workbook) appends the new default categories. */
function ensureBudgetCategories_(ss) {
  const sheet = ss.getSheetByName(S.budget);
  if (!sheet) return;
  const props = PropertiesService.getDocumentProperties();
  const last = Math.max(TABLE_START, sheet.getLastRow());
  const readNames = end => trackerGetRange_(sheet, TABLE_START, 1, end - TABLE_START + 1, 1)
    .getValues().map(([name]) => String(name));
  let names = readNames(last);
  if (props.getProperty(TRACKER_CATEGORY_MIGRATION) !== 'done') {
    const missing = TRACKER_NEW_CATEGORIES.filter(([name]) => !names.includes(name));
    if (missing.length) {
      const lastFilled = names.reduce((at, name, i) => name ? i : at, -1);
      const row = TABLE_START + lastFilled + 1;
      if (row + missing.length - 1 > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), missing.length);
      trackerGetRange_(sheet, row, 1, missing.length, 3).setValues(missing);
      names = readNames(Math.max(last, row + missing.length - 1));
    }
    props.setProperty(TRACKER_CATEGORY_MIGRATION, 'done');
  }
  const range = trackerGetRange_(sheet, TABLE_START, 1, names.length, 1);
  const current = range.getNotes();
  // Wide enough for the longest default name (Health & Wellness).
  const categoryColumn = 1 + trackerColumnOffset_(sheet);
  if (sheet.getColumnWidth(categoryColumn) < 175) sheet.setColumnWidth(categoryColumn, 175);
  // Keep any note the owner wrote on a custom category.
  range.setNotes(names.map((name, i) => [CATEGORY_NOTES[name] || current[i][0]]));
}

// ---------- Developer mode -----------------------------------------------------
// Template tools (sample data, full reset, mobile setup) appear only when developer mode is on.
// Turn it on or off from Extensions → Apps Script by running enableDeveloperMode / disableDeveloperMode.
const TRACKER_DEV_PROPERTY = 'GEMSFORGE_DEVELOPER_MODE';

function trackerDeveloperMode_() {
  try {
    return PropertiesService.getDocumentProperties().getProperty(TRACKER_DEV_PROPERTY) === 'on';
  } catch (error) {
    return false;
  }
}

function enableDeveloperMode() {
  PropertiesService.getDocumentProperties().setProperty(TRACKER_DEV_PROPERTY, 'on');
  try { onOpen(); SpreadsheetApp.getActive().toast('Developer menu is on. Reload if it does not appear.', MENU_NAME); } catch (error) {}
}

function disableDeveloperMode() {
  PropertiesService.getDocumentProperties().deleteProperty(TRACKER_DEV_PROPERTY);
  try { onOpen(); SpreadsheetApp.getActive().toast('Developer menu is off. Reload to refresh the menu.', MENU_NAME); } catch (error) {}
}

// ---------- Entry points -----------------------------------------------------
/** Builds the whole workbook from scratch and loads sample data. */
function setupBudgetTracker() {
  const ss = trackerSheetWorkbook_();
  if (ss.getSheetByName(S.acct)) {
    const ui = SpreadsheetApp.getUi();
    const ok = ui.alert('Reset the template?',
      'Full setup rebuilds every tab and replaces all data with sample data. ' +
      'To restyle without losing data, use ' + menuPath_(MENU.restyle) + '.',
      ui.ButtonSet.OK_CANCEL);
    if (ok !== ui.Button.OK) return;
  }
  trackerBusy_(ss, 'Setting up the tracker. This can take a minute…');
  withTrackerWriteLock_(() => {
    ensureSheets_(ss);
    buildAll_(ss, { wipe: true });
    loadSampleData_(ss);
    finish_(ss);
  });
  trackerDone_(ss, 'Setup complete.');
}

/** Re-applies headers, formulas, validation and styling without touching data. */
function rebuildFormatting() {
  const ss = trackerSheetWorkbook_();
  trackerBusy_(ss, 'Repairing formatting…');
  rebuildTrackerWorkbook_(ss, false);
  trackerDone_(ss, 'Formatting repaired.');
}

/** Rebuilds only the Dashboard and Calc tabs (no user data lives there). */
function rebuildDashboard() {
  const ss = trackerSheetWorkbook_();
  trackerBusy_(ss, 'Refreshing the dashboard…');
  rebuildTrackerWorkbook_(ss, true);
  trackerDone_(ss, 'Dashboard refreshed.');
}

function rebuildTrackerWorkbook_(ss, dashboardOnly) {
  withTrackerWriteLock_(() => {
    ensureSheets_(ss);
    if (dashboardOnly && trackerLayoutReady_(ss)) {
      loadTrackerTheme_(ss);
      buildCalc_(ss);
      buildDashboardV2_(ss);
      buildTabChartData_(ss);
    } else {
      buildAll_(ss, { wipe: false });
    }
    applyTrackerCycleFormats_(ss);
    finish_(ss);
  });
}

function buildAll_(ss, opts) {
  if (!opts.wipe) {
    // Validate Settings before any data tab is moved by the keep-data migration.
    validateTrackerSettingsLayout_(ss);
    migrateTrackerLayout_(ss);
    migrateTrackerSettings_(ss);
  }
  loadTrackerTheme_(ss, opts.wipe);
  buildSettings_(ss, opts);
  buildBudget_(ss, opts);
  buildAccounts_(ss, opts);
  buildServices_(ss, opts);
  buildTransactions_(ss, opts);
  buildCalc_(ss);
  buildDashboardV2_(ss);
  applyValidations_(ss);
  buildTrackerPages_(ss);
  applyTrackerLayoutDimensions_(ss);
}

function finish_(ss) {
  ORDER.forEach((name, i) => {
    const sh = ss.getSheetByName(name);
    ss.setActiveSheet(sh);
    ss.moveActiveSheet(i + 1);
  });
  ss.getSheetByName(S.calc).hideSheet();
  const dash = ss.getSheetByName(S.dash);
  ss.setActiveSheet(dash);
  dash.setActiveSelection('A1');
  addHowToNotes_(ss);
  dashNotesV2_(ss);
  configureTrackerSpendMode_(ss);
  applySpendMode_(ss);
  configureTrackerAppearance_(ss);
  buildDashboardNavigation_(ss);
  applyTrackerAppearance_(ss);
  ensureServicesPayment_(ss);
  ensureBudgetCategories_(ss);
  syncServicesPaidBoxes_(ss);
  ensureDashboardPaidRule_(ss);
  SpreadsheetApp.flush();
}

// ---------- Sheet helpers ----------------------------------------------------
/** Creates every tab first so cross-sheet formulas never point at a missing sheet. */
function ensureSheets_(ss) {
  ORDER.forEach(name => { if (!ss.getSheetByName(name)) ss.insertSheet(name); });
  ['Sheet1', 'Sheet 1'].forEach(n => {
    const sh = ss.getSheetByName(n);
    if (sh && ss.getSheets().length > 1) ss.deleteSheet(sh);
  });
}

/**
 * Clears a tab's styling (and optionally its contents) so builds are repeatable.
 * wipe=false keeps user-entered values, so formatting can be rebuilt safely.
 */
function resetSheet_(ss, name, tabColor, wipe) {
  const sh = ss.getSheetByName(name);
  sh.getCharts().forEach(c => sh.removeChart(c));
  sh.getBandings().forEach(b => b.remove());
  sh.clearConditionalFormatRules();
  const offset = trackerColumnOffset_(sh);
  const all = trackerGetRange_(sh, 1, 1, sh.getMaxRows(), sh.getMaxColumns() - offset);
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart();
  all.clearDataValidations();
  all.clearNote();
  if (wipe) sh.clear(); else all.clearFormat();
  sh.setFrozenRows(0);
  sh.setFrozenColumns(0);
  sh.setTabColor(tabColor);
  if (trackerColumnOffset_(sh)) sh.setColumnWidth(1, 18);
  all.setFontFamily(FONT).setFontSize(10).setVerticalAlignment('middle');
  return sh;
}

/** Creates or re-points a named range. */
function nameRange_(ss, name, range) {
  const existing = ss.getNamedRanges().filter(n => n.getName() === name)[0];
  if (existing) existing.setRange(range); else ss.setNamedRange(name, range);
}

/**
 * Lays out a data table. Each column spec:
 *   { h: header text, w: width px, f: array formula at the table header (calculated column),
 *     fmt: number format, align: 'center' | 'right' }
 * Calculated headers are slate-colored with a note telling the user not to type there.
 */
function buildTable_(sh, cols, rowHeight) {
  const maxRows = sh.getMaxRows();
  const first = trackerTableStart_(sh);
  const headerRow = first - 1;
  cols.forEach((c, i) => {
    const col = i + 1;
    const head = trackerGetRange_(sh, headerRow, col);
    if (c.f) setTrackerFormula_(head, c.f); else head.setValue(c.h);
    sh.setColumnWidth(col + trackerColumnOffset_(sh), c.w || 120);
    const body = trackerGetRange_(sh, first, col, maxRows - headerRow, 1);
    if (c.fmt) body.setNumberFormat(c.fmt);
    if (c.align) body.setHorizontalAlignment(c.align);
  });
  const header = trackerGetRange_(sh, headerRow, 1, 1, cols.length);
  header.setBackground(C.navy).setFontColor(C.white).setFontWeight('bold')
    .setWrap(true).setFontSize(10);
  cols.forEach((c, i) => {
    if (c.f) {
      trackerGetRange_(sh, headerRow, i + 1).setBackground(C.slate)
        .setNote('ƒ Calculated column. It fills itself in, so leave the cells below empty.');
      trackerGetRange_(sh, first, i + 1, maxRows - headerRow, 1).setFontColor(C.slate);
    }
  });
  sh.setRowHeight(headerRow, 36);
  sh.setRowHeights(first, maxRows - headerRow, rowHeight || 28);
  sh.setFrozenRows(2);
  trackerGetRange_(sh, first, 1, maxRows - headerRow, cols.length)
    .applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY, false, false);
}

/**
 * Logo URL formula: override URL wins; otherwise Google's favicon service for the
 * Website column, falling back to the domain inside the Login Link.
 * keyCol is the column whose emptiness means "no row here".
 */
function logoUrlFormula_(keyCol, siteCol, linkCol, overrideCol) {
  const r = col => `${col}12:${col}`;
  return `={"Logo URL"; ARRAYFORMULA(IF(${r(keyCol)}="", "", ` +
    `IF(${r(overrideCol)}<>"", ${r(overrideCol)}, ` +
    `IFERROR("https://www.google.com/s2/favicons?sz=128&domain=" & ` +
    `REGEXEXTRACT(IF(${r(siteCol)}<>"", ${r(siteCol)}, ${r(linkCol)}), ` +
    `"^(?:https?://)?(?:www\\.)?([^/?#:]+)"), ""))))}`;
}

/** Logo column: draws the image from the Logo URL column. */
function logoImageFormula_(urlCol) {
  return `={"Logo"; ARRAYFORMULA(IF(${urlCol}12:${urlCol}="", "", IMAGE(${urlCol}12:${urlCol})))}`;
}

function cfFormula_(formula, range, style) {
  let b = SpreadsheetApp.newConditionalFormatRule()
    .whenFormulaSatisfied(shiftTrackerFormula_(formula, range.getSheet())).setRanges([range]);
  if (style.bg) b = b.setBackground(style.bg);
  if (style.color) b = b.setFontColor(style.color);
  if (style.bold) b = b.setBold(true);
  if (style.strike) b = b.setStrikethrough(true);
  return b.build();
}


function setTrackerViewingMonth_(ss, monthKey) {
  if (typeof monthKey !== 'string' || !/^\d{4}-\d{2}$/.test(monthKey)) {
    throw new Error('Choose a valid month.');
  }
  const [year, month] = monthKey.split('-').map(Number);
  if (month < 1 || month > 12 || year < 2000 || year > 2100) throw new Error('Choose a valid month.');
  const dashboard = ss.getSheetByName(S.dash);
  withTrackerWriteLock_(() => {
    // Pick the billing cycle that starts in the chosen month.
    const cycle = ss.getRangeByName('CycleDay');
    const day = Math.min(28, Math.max(1, Number(cycle && cycle.getValue()) || 1));
    const date = Utilities.parseDate(monthKey + '-' + String(day).padStart(2, '0'), ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd');
    trackerGetRange_(dashboard, 'B6').setValue(date).setNumberFormat(trackerCycleFormat_(ss));
  });
  SpreadsheetApp.flush();
  return trackerWebOverview_(ss);
}

/** Apps Script exposes document locks in Sheets. Share a project lock across Sheets and web. */
function withTrackerWriteLock_(action) {
  const projectLock = LockService.getScriptLock();
  projectLock.waitLock(10000);
  try {
    const documentLock = LockService.getDocumentLock();
    if (documentLock) documentLock.waitLock(10000);
    try {
      return action();
    } finally {
      trackerCacheClear_(SpreadsheetApp.getActive());
      try {
        SpreadsheetApp.flush();
      } finally {
        if (documentLock) documentLock.releaseLock();
      }
    }
  } finally {
    projectLock.releaseLock();
  }
}
