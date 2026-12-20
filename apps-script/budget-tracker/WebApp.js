/**
 * GemsForge Budget Dashboard v1.9.0 · Mobile dashboard
 * Part of the BudgetTracker project. All .gs files share one global scope.
 */
// ---------- Mobile web app --------------------------------------------------
/** Resolves the spreadsheet from its bound editor or its Sheets menu. */
function trackerSheetWorkbook_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Open the tracker in Google Sheets, then choose Extensions → Apps Script to run this action.');
  return ss;
}

function trackerWebProperty_() {
  // A copied project gets a new script ID, so it cannot inherit a working connection.
  return 'trackerWebWorkbook:' + ScriptApp.getScriptId();
}

function connectTrackerWebApp() {
  const ss = trackerSheetWorkbook_();
  requireTrackerLayout_(ss);
  const property = trackerWebProperty_();
  const props = PropertiesService.getScriptProperties();
  const connected = props.getProperty(property);
  if (connected && connected !== ss.getId()) throw new Error('This script is already connected to a different workbook.');
  if (!connected) props.setProperty(property, ss.getId());
  // When multiple Web app deployments exist, getUrl() may not be the intended link.
  // Save the URL copied from Manage deployments for this bound workbook.
  const urlKey = 'trackerWebUrl:' + ScriptApp.getScriptId();
  const savedUrl = props.getProperty(urlKey) || '';
  const suggestedUrl = savedUrl || ScriptApp.getService().getUrl() || '';
  const ui = SpreadsheetApp.getUi();
  const answer = ui.prompt(
    'Mobile dashboard link',
    'Paste the Web app URL from Apps Script → Deploy → Manage deployments. ' +
      'Leave blank to keep the current link' + (suggestedUrl ? ': ' + suggestedUrl : '.'),
    ui.ButtonSet.OK_CANCEL
  );
  if (answer.getSelectedButton() !== ui.Button.OK) return;
  const enteredUrl = answer.getResponseText().trim();
  if (enteredUrl && !/^https:\/\/script\.google\.com\/(?:a\/macros\/[^/]+\/|macros\/)s\/[A-Za-z0-9_-]+\/exec$/.test(enteredUrl)) {
    throw new Error('Paste the full Web app URL ending in /exec from Deploy → Manage deployments.');
  }
  if (enteredUrl) props.setProperty(urlKey, enteredUrl);
  const url = enteredUrl || suggestedUrl;
  const content = url
    ? '<p>This spreadsheet is connected.</p><p><a href="' + escapeTrackerHtml_(url) +
      '" target="_blank" rel="noopener noreferrer">Open the mobile dashboard</a></p>'
    : '<p>This spreadsheet is connected. For a private preview, open <strong>Extensions → Apps Script → Deploy → Test deployments</strong> and choose <strong>Web app</strong>.</p>' +
      '<p>For a regular link, deploy a Web app that executes as the <strong>user accessing the web app</strong> and restrict who can open it.</p>';
  const html = HtmlService.createHtmlOutput(trackerDialogHtml_(ss, content)).setWidth(390).setHeight(180);
  SpreadsheetApp.getUi().showModalDialog(html, 'Mobile dashboard');
}

function escapeTrackerHtml_(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function trackerWebError_(message) {
  const error = new Error(message);
  error.trackerWebMessage = message;
  return error;
}

function saveTrackerWebSettings_(ss, data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Reload settings and try again.');
  }
  const palette = trackerEntryOption_(data.palette, Object.keys(THEMES), 'color palette', false);
  const appearance = trackerEntryOption_(trackerAppearanceIcon_(data.appearance), TRACKER_APPEARANCES, 'appearance', false);
  const spendMode = trackerEntryOption_(data.spendMode, TRACKER_SPEND_CHOICES, 'spending mode', false);
  withTrackerWriteLock_(() => {
    const settings = ss.getSheetByName(S.settings);
    trackerGetRange_(settings, TRACKER_SETTINGS.spendMode).setValue(spendMode);
    trackerGetRange_(settings, TRACKER_SETTINGS.palette).setValue(palette);
    trackerGetRange_(settings, TRACKER_SETTINGS.appearance).setValue(appearance);
    SpreadsheetApp.flush();
    loadTrackerTheme_(ss);
    applyTrackerAppearance_(ss);
    SpreadsheetApp.flush();
  });
  return Object.assign(trackerEntryOptions_(ss), { overview: trackerWebOverview_(ss) });
}

function trackerWebWorkbook_() {
  // Prevent a deployment running as its owner from lending that owner's access to another visitor.
  const signedIn = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  const effective = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();
  if (!signedIn || signedIn !== effective) {
    throw trackerWebError_('Open the mobile dashboard with your Google account. The deployment must run as the user accessing it.');
  }
  const id = PropertiesService.getScriptProperties().getProperty(trackerWebProperty_());
  if (!id) throw trackerWebError_('Open your workbook in Google Sheets and choose ' + menuPath_(MENU.phone) + '.');
  let ss;
  try {
    ss = SpreadsheetApp.openById(id);
  } catch (_) {
    throw trackerWebError_('This account cannot open the connected spreadsheet. Use an account with access to your workbook.');
  }
  if (!trackerLayoutReadyCached_(ss)) {
    throw trackerWebError_('In Google Sheets, choose ' + menuPath_(MENU.restyle) + ' before opening the mobile dashboard.');
  }
  return ss;
}

function doGet(e) {
  try {
    const ss = trackerWebWorkbook_();
    if (e && e.parameter && e.parameter.fresh) trackerCacheClear_(ss);
    // A cached payload lets the page render its numbers without a second server call.
    const payload = trackerWebPayload_(ss, true);
    return createTrackerEntryPage_(trackerDefaultEntry_(ss), 'web', payload, trackerOwnerTitle_(ss), trackerWebUrl_());
  } catch (error) {
    const message = error.trackerWebMessage ||
      'Open your workbook in Google Sheets and choose ' + menuPath_(MENU.phone) + ' to check the connection.';
    return HtmlService.createHtmlOutput(
      '<!doctype html><html lang="en"><body style="margin:24px;font:16px/1.55 system-ui,sans-serif">' +
      '<main style="max-width:36rem;margin:auto"><h1>Tracker unavailable</h1><p>' +
      escapeTrackerHtml_(message) + '</p></main></body></html>'
    ).setTitle(MENU_NAME + ' Tracker').addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }
}

function trackerWebOverview_(ss, forBooklet = false) {
  const dashboard = ss.getSheetByName(S.dash);
  const [income, spending] = trackerGetRange_(dashboard, 'P3:Q3').getDisplayValues()[0];
  const monthValue = trackerGetRange_(dashboard, 'B6').getValue();
  const timezone = ss.getSpreadsheetTimeZone();
  const monthKey = monthValue instanceof Date
    ? Utilities.formatDate(monthValue, timezone, 'yyyy-MM') : '';
  // Billing cycle range from the Calc sheet (MonthStart to CycleEnd, inclusive).
  const cycleStartRange = ss.getRangeByName('MonthStart'), cycleEndRange = ss.getRangeByName('CycleEnd');
  const cycleStart = cycleStartRange && cycleStartRange.getValue(), cycleEnd = cycleEndRange && cycleEndRange.getValue();
  const dayKey = d => Utilities.formatDate(d, timezone, 'yyyy-MM-dd');
  const inCycle = d => (cycleStart instanceof Date && cycleEnd instanceof Date)
    ? dayKey(d) >= dayKey(cycleStart) && dayKey(d) <= dayKey(cycleEnd)
    : Utilities.formatDate(d, timezone, 'yyyy-MM') === monthKey;
  const budgetSheet = ss.getSheetByName(S.budget);
  const budgetLastRow = Math.max(12, budgetSheet.getLastRow());
  const budgetValues = trackerGetRange_(budgetSheet, 'A12:G' + budgetLastRow).getValues();
  const budgetDisplay = trackerGetRange_(budgetSheet, 'A12:G' + budgetLastRow).getDisplayValues();
  const budgets = budgetValues.map((row, i) => ({
    category: String(row[0] || ''), kind: String(row[1] || ''),
    planned: Number(row[2]) || 0, actual: Number(row[3]) || 0,
    remaining: Number(row[4]) || 0, usage: Number(row[5]) || 0,
    plannedText: budgetDisplay[i][2], actualText: budgetDisplay[i][3],
    remainingText: budgetDisplay[i][4], usageText: budgetDisplay[i][5]
  })).filter(row => row.category && row.kind === 'Expense');

  const services = ss.getSheetByName(S.svc);
  const serviceLastRow = Math.max(12, services.getLastRow());
  const serviceValues = trackerGetRange_(services, 'B12:U' + serviceLastRow).getValues();
  const serviceDisplay = trackerGetRange_(services, 'B12:U' + serviceLastRow).getDisplayValues();
  const upcomingBills = serviceValues.map((row, i) => ({
    name: String(row[0] || ''), amount: Number(row[2]) || 0,
    dueValue: row[14], days: Number(row[15]), status: String(row[5] || ''),
    payment: String(row[19] || ''),
    due: serviceDisplay[i][14], amountText: serviceDisplay[i][2],
    dueShort: row[14] instanceof Date ? Utilities.formatDate(row[14], timezone, 'MMM d') : ''
  })).filter(row => row.name && row.dueValue instanceof Date && row.days >= 0 &&
    row.status !== STATUS.closed && row.status !== STATUS.paused)
    .sort((a, b) => a.dueValue - b.dueValue).slice(0, forBooklet ? undefined : 6)
    .map(({ dueValue, status, ...row }) => row);

  const transactions = ss.getSheetByName(S.tx);
  const transactionLastRow = transactions.getLastRow();
  const firstTransaction = trackerTableStart_(transactions);
  const transactionRange = transactionLastRow >= firstTransaction
    ? trackerGetRange_(transactions, firstTransaction, 1, transactionLastRow - firstTransaction + 1, 8) : null;
  const transactionRows = transactionRange ? transactionRange.getValues() : [];
  const transactionDisplay = transactionRange ? transactionRange.getDisplayValues() : [];
  const recentTransactions = transactionRows.map((row, i) => ({
    dateValue: row[0], date: transactionDisplay[i][0],
    dateShort: row[0] instanceof Date ? Utilities.formatDate(row[0], timezone, 'MMM d') : '',
    description: String(row[1] || ''), category: String(row[2] || ''),
    amount: Number(row[4]) || 0, amountText: transactionDisplay[i][4],
    kind: String(row[7] || '')
  })).filter(row => row.dateValue instanceof Date && row.description &&
    (!monthKey || inCycle(row.dateValue)))
    .sort((a, b) => b.dateValue - a.dateValue).slice(0, forBooklet ? undefined : 8)
    .map(({ dateValue, ...row }) => row);

  const bills = trackerSpendMode_(ss) === 'Bills';
  return {
    month: trackerGetRange_(dashboard, 'B6').getDisplayValue(),
    monthKey,
    mode: bills ? 'Bills' : 'Transactions',
    netWorth: trackerGetRange_(dashboard, 'B9').getDisplayValue(),
    income, spending,
    leftToSpend: trackerGetRange_(dashboard, 'B13').getDisplayValue(),
    incomeLabel: bills ? 'Planned income' : 'Income',
    spendingLabel: bills ? 'Planned spending' : 'Spent',
    budgets, upcomingBills, recentTransactions,
    dashboardUrl: ss.getUrl().split('#')[0] + '#gid=' + dashboard.getSheetId()
  };
}

/** The web app uses these entry actions only. Setup and resets remain in Sheets. */
function trackerWebAction(method, args) {
  const ss = trackerWebWorkbook_();
  if (!Array.isArray(args)) throw new Error('Reload the mobile dashboard and try again.');
  // Anything that is not a read changes the workbook, so cached numbers are dropped.
  if (!/^(get|find)/.test(method)) trackerCacheClear_(ss);
  switch (method) {
    case 'getTrackerEntryOptions':
      return trackerWebPayload_(ss);
    case 'saveTrackerWebSettings':
      return saveTrackerWebSettings_(ss, args[0]);
    case 'getTrackerWebOverview':
      return trackerWebOverview_(ss);
    case 'setTrackerViewingMonth':
      return setTrackerViewingMonth_(ss, args[0]);
    case 'createMonthlySummaryPdf':
      return createMonthlySummaryPdf_(ss);
    case 'getMonthlyOverviewHtml':
      return { html: buildTrackerBookletHtml_(ss).html };
    case 'getTrackerBalanceOptions':
      return trackerBalances_(ss);
    case 'findTrackerTransaction':
      return findTrackerTransaction_(ss, args[0], args[1]);
    case 'saveTrackerEntry':
      return saveTrackerEntry_(ss, args[0], args[1]);
    case 'saveTrackerBalances':
      return saveTrackerBalances_(ss, args[0]);
    case 'undoTrackerTransaction':
      return undoTrackerTransaction_(ss, args[0]);
    default:
      throw new Error('This action is not available in the mobile dashboard.');
  }
}
