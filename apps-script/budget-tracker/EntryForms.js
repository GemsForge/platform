/**
 * GemsForge Budget Dashboard v1.9.0 · Tracker sidebar and entry actions
 * Part of the BudgetTracker project. All .gs files share one global scope.
 */
// ---------- Tracker sidebar -------------------------------------------------
function showTrackerSidebar() {
  const ss = trackerSheetWorkbook_();
  trackerBusy_(ss, 'Opening the tracker…');
  showTrackerEntry_(trackerDefaultEntry_(ss));
  trackerDone_(ss, 'Tracker open.');
}

function trackerDefaultEntry_(ss) {
  return trackerSpendMode_(ss) === 'Bills' ? 'payment' : 'transaction';
}

function showTrackerSetup() {
  showTrackerEntry_('account');
}

function showQuickAdd() {
  showTrackerEntry_('transaction');
}

function showTrackerBalances() {
  showTrackerEntry_('balances');
}

function showTrackerPayment() {
  showTrackerEntry_('payment');
}

function showTrackerEntry_(initial) {
  const ui = SpreadsheetApp.getUi();
  try {
    const ss = trackerSheetWorkbook_();
    requireTrackerLayout_(ss);
    ui.showSidebar(createTrackerEntryPage_(initial, 'sidebar', trackerEntryOptions_(ss)));
  } catch (error) {
    console.error(error.stack || error.message);
    ui.alert('Could not open the tracker', error.message, ui.ButtonSet.OK);
  }
}

function trackerEntryThemeCss_() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet() || trackerWebWorkbook_();
    return ss ? trackerThemeCss_(ss) : '';
  } catch (error) {
    return '';
  }
}

const TRACKER_FAVICON_URL = 'https://raw.githubusercontent.com/GemsForge/professional-portfolio/main/public/assets/gemsforge-logo.png';

function trackerOwnerTitle_(ss) {
  try {
    const owner = String(trackerGetRange_(ss.getSheetByName(S.settings), TRACKER_SETTINGS.owner).getDisplayValue() || '').trim();
    return owner ? owner + '\'s budget' : MENU_NAME;
  } catch (_) {
    return MENU_NAME;
  }
}

function trackerWebUrl_() {
  try {
    const saved = PropertiesService.getScriptProperties().getProperty('trackerWebUrl:' + ScriptApp.getScriptId());
    return saved || ScriptApp.getService().getUrl() || '';
  } catch (_) {
    return '';
  }
}

/** The page markup lives in EntryPage.html and is read only when a page is built. */
function trackerEntryTemplate_() {
  return HtmlService.createHtmlOutputFromFile('EntryPage').getContent();
}

function createTrackerEntryPage_(initial, surface, entryOptions = null, title = MENU_NAME, webUrl = '') {
  return HtmlService.createHtmlOutput(trackerEntryTemplate_()
    .replace('__INITIAL_FORM__', initial)
    .replace('__ENTRY_SURFACE__', surface)
    .replace('__ENTRY_OPTIONS__', () => escapeTrackerHtml_(JSON.stringify(entryOptions)))
    .replace('__TRACKER_BRAND__', () => escapeTrackerHtml_(title))
    .replace(/__TRACKER_REFRESH__/g, () => webUrl ? escapeTrackerHtml_(webUrl + (webUrl.indexOf('?') < 0 ? '?' : '&') + 'fresh=1') : '')
    .replace('__TRACKER_THEME_STYLES__', () => TRACKER_ENTRY_THEME_STYLES + trackerEntryThemeCss_()))
    .setTitle(title === MENU_NAME ? MENU_NAME + ' Tracker' : title)
    .setFaviconUrl(TRACKER_FAVICON_URL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
}

function trackerEntryAction(method, args) {
  try {
    const actions = {
      getTrackerEntryOptions, getTrackerBalanceOptions, findTrackerTransaction,
      saveTrackerEntry, saveTrackerBalances, undoTrackerTransaction
    };
    if (!Array.isArray(args) || !Object.prototype.hasOwnProperty.call(actions, method)) {
      throw new Error('This action is unavailable. Reopen the tracker.');
    }
    return { value: actions[method](...args) };
  } catch (error) {
    console.error(method + ': ' + (error.stack || error.message));
    return { error: error.message || 'The tracker could not complete this action.' };
  }
}

function trackerEntryList_(sheet, range) {
  return trackerGetRange_(sheet, range).getDisplayValues().map(row => row[0]).filter(Boolean);
}

function getTrackerEntryOptions() {
  const ss = trackerSheetWorkbook_();
  requireTrackerLayout_(ss);
  return trackerEntryOptions_(ss);
}

function trackerEntryOptions_(ss, includeEntryDetails = true) {
  const budget = ss.getSheetByName(S.budget);
  const categories = trackerGetRange_(budget, 'A12:C').getValues().filter(row => row[0]).map(row => ({
    name: String(row[0]), kind: String(row[1]),
    amount: typeof row[2] === 'number' ? row[2] : ''
  }));
  const options = {
    today: trackerToday_(ss),
    categories,
    accounts: trackerEntryList_(ss.getSheetByName(S.acct), 'C12:C'),
    services: trackerEntryList_(ss.getSheetByName(S.svc), 'B12:B'),
    ...readTrackerEntrySettings_(ss, includeEntryDetails),
    activeStatus: STATUS.active
  };
  if (!includeEntryDetails) return options;
  const today = new Date(options.today + 'T00:00:00Z');
  today.setUTCDate(today.getUTCDate() - 1);
  return Object.assign(options, {
    yesterday: today.toISOString().slice(0, 10),
    payments: trackerPaymentDetails_(ss),
    debtAccounts: trackerDebtAccounts_(ss),
    netWorth: trackerGetRange_(ss.getSheetByName(S.dash), 'B9').getValue(),
    lastAccount: trackerLastAccount_(ss)
  });
}

function trackerEntryText_(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error('Enter ' + label + '.');
  return value.trim();
}

function trackerEntryLiteral_(value) {
  const text = String(value == null ? '' : value).trim();
  return /^[=']/.test(text) ? "'" + text : text;
}

function trackerEntryOption_(value, items, label, optional) {
  if (optional && !value) return '';
  if (!items.includes(value)) throw new Error('Choose a valid ' + label + '.');
  return trackerEntryLiteral_(value);
}

function trackerEntryAmount_(value, min, label) {
  const amount = Number(value);
  if (value == null || String(value).trim() === '' || !Number.isFinite(amount) || amount < min) {
    throw new Error('Enter a valid ' + label + '.');
  }
  return amount;
}

function trackerEntryDate_(ss, value, label) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) throw new Error('Enter ' + label + '.');
  const zone = ss.getSpreadsheetTimeZone();
  const date = Utilities.parseDate(value, zone, 'yyyy-MM-dd');
  if (Utilities.formatDate(date, zone, 'yyyy-MM-dd') !== value) {
    throw new Error('Enter a valid ' + label + '.');
  }
  return date;
}

function trackerEntryUnique_(value, items, label) {
  const name = trackerEntryText_(value, label);
  if (items.some(item => item.trim().toLowerCase() === name.toLowerCase())) {
    throw new Error('That ' + label + ' already exists. Choose a different name.');
  }
  return trackerEntryLiteral_(name);
}

/** Write only to input columns. Other columns contain array formulas. */
function insertTrackerEntry_(sheet, start, values, reservedColumns) {
  const max = sheet.getMaxRows();
  const first = trackerTableStart_(sheet);
  const inputs = trackerGetRange_(sheet, first, start, max - first + 1, values.length);
  const formulas = inputs.getFormulas();
  const reserved = reservedColumns
    ? trackerGetRange_(sheet, first, reservedColumns[0], max - first + 1, reservedColumns[1]) : null;
  const reservedValues = reserved ? reserved.getValues() : null;
  const reservedFormulas = reserved ? reserved.getFormulas() : null;
  const slot = inputs.getValues().findIndex((row, index) =>
    row.every((cell, col) => cell === '' && !formulas[index][col]) &&
    (!reservedValues || reservedValues[index].every((cell, col) => cell === '' && !reservedFormulas[index][col])));
  if (slot >= 0) {
    trackerGetRange_(sheet, slot + first, start, 1, values.length).setValues([values]);
    return slot + first;
  }

  sheet.insertRowAfter(max);
  const previous = trackerGetRange_(sheet, max, start, 1, values.length);
  const next = trackerGetRange_(sheet, max + 1, start, 1, values.length);
  previous.copyTo(next, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  next.setDataValidations(previous.getDataValidations()).setValues([values]);
  return max + 1;
}

function saveTrackerEntry(form, data) {
  return saveTrackerEntry_(trackerSheetWorkbook_(), form, data);
}

function saveTrackerEntry_(ss, form, data) {
  return withTrackerWriteLock_(() => {
    requireTrackerLayout_(ss);
    const options = trackerEntryOptions_(ss, false);
    const categories = options.categories.map(category => category.name);
    const literal = trackerEntryLiteral_;

    switch (form) {
      case 'transaction': {
        const selected = options.categories.find(category => category.name === data.category);
        const kind = data.kind === 'Refund' ? 'Expense' : data.kind;
        if (!selected || selected.kind !== kind) throw new Error('Choose a category that matches the transaction type.');
        return saveTrackerTransaction_(ss, data, options);
      }
      case 'payment': {
        const matches = trackerPaymentDetails_(ss).filter(service => service.name === data.service);
        if (matches.length !== 1) throw new Error('Choose a bill with a unique name on Services.');
        const bill = matches[0];
        ensureServicesPayment_(ss);
        const services = ss.getSheetByName(S.svc);
        const names = trackerGetRange_(services, 'B12:B').getValues();
        const index = names.findIndex(([name]) => String(name) === bill.name);
        if (index < 0) throw new Error('Choose a bill listed on Services.');
        const row = 12 + index;
        const paidOn = data.date ? trackerEntryDate_(ss, data.date, 'the payment date') : new Date();
        if (options.mode === 'Bills') {
          stampServicePaid_(services, row, paidOn);
          return { amount: bill.amount || 0, category: bill.category,
            message: bill.name + ' is marked paid. Its Payment status on Services and the Dashboard now shows Paid.' };
        }
        const result = saveTrackerBillPayment_(ss, bill, data, options);
        stampServicePaid_(services, row, paidOn);
        return result;
      }
      case 'account': {
        const last4 = String(data.last4 || '').trim();
        if (last4 && !/^\d{4}$/.test(last4)) throw new Error('Enter exactly four digits or leave Last 4 blank.');
        const accounts = ss.getSheetByName(S.acct);
        const type = trackerEntryOption_(data.type, options.accountTypes, 'account type');
        const classes = trackerGetRange_(ss.getSheetByName(S.settings), TRACKER_SETTINGS.accountClasses).getValues();
        const isDebt = classes.some(([name, classification]) => name === data.type && classification === 'Liability');
        const optionalAmount = (value, label, divisor = 1) =>
          value == null || String(value).trim() === '' ? '' : trackerEntryAmount_(value, 0, label) / divisor;
        const debtDetails = isDebt ? [
          optionalAmount(data.apr, 'APR', 100),
          optionalAmount(data.statementInterest, 'statement interest'),
          optionalAmount(data.startingDebt, 'starting debt balance')
        ] : [];
        const row = insertTrackerEntry_(accounts, 2, [
          literal(data.institution), trackerEntryUnique_(data.name, options.accounts, 'account nickname'),
          type, last4 ? "'" + last4 : '',
          trackerEntryAmount_(data.amount, -Infinity, 'balance'), trackerEntryDate_(ss, data.date, 'the balance date'),
          literal(data.website), literal(data.link), literal(data.notes), literal(data.logo)
        ], [16, 3]);
        if (debtDetails.some(value => value !== '')) {
          try {
            SpreadsheetApp.flush();
            trackerGetRange_(accounts, row, 16, 1, 3).setValues([debtDetails]);
          } catch (error) {
            trackerGetRange_(accounts, row, 16, 1, 3).clearContent();
            trackerGetRange_(accounts, row, 2, 1, 10).clearContent();
            throw error;
          }
        }
        break;
      }
      case 'service': {
        const occurrence = trackerEntryOption_(data.occurrence, options.occurrences, 'billing frequency');
        const day = occurrence === 'Monthly' ? Number(data.day) : '';
        if (occurrence === 'Monthly' && (!Number.isInteger(day) || day < 1 || day > 31)) {
          throw new Error('Enter a due day from 1 to 31.');
        }
        const anchor = occurrence === 'Monthly' ? '' : trackerEntryDate_(ss, data.date, 'the billing date');
        insertTrackerEntry_(ss.getSheetByName(S.svc), 2, [
          trackerEntryUnique_(data.name, options.services, 'service name'),
          trackerEntryOption_(data.category, categories, 'category'), trackerEntryAmount_(data.amount, 0, 'bill amount'),
          day, occurrence, trackerEntryOption_(data.status, options.statuses, 'status'),
          trackerEntryOption_(data.account, options.accounts, 'payment account', true), anchor,
          literal(data.website), literal(data.link),
          trackerEntryOption_(data.address, options.addresses, 'address', true), literal(data.notes), literal(data.logo)
        ]);
        break;
      }
      case 'budget': {
        const sheet = ss.getSheetByName(S.budget);
        if (data.mode === 'new') {
          const name = trackerEntryUnique_(data.name, categories, 'category name');
          const kind = trackerEntryOption_(data.kind, ['Expense', 'Income', 'Transfer'], 'category kind');
          const amount = kind === 'Transfer' ? 0 : trackerEntryAmount_(data.amount, 0, 'monthly amount');
          insertTrackerEntry_(sheet, 1, [name, kind, amount]);
        } else if (data.mode === 'existing') {
          trackerEntryOption_(data.category, categories, 'category');
          const names = trackerGetRange_(sheet, 'A12:A').getDisplayValues();
          const rows = names.flatMap((row, index) => row[0] === data.category ? [index + TABLE_START] : []);
          if (rows.length !== 1) throw new Error('That category must appear exactly once on the Budget tab.');
          const kind = trackerGetRange_(sheet, rows[0], 2).getValue();
          if (kind === 'Transfer') throw new Error('Transfer categories do not have monthly targets.');
          trackerGetRange_(sheet, rows[0], 3).setValue(trackerEntryAmount_(data.amount, 0, 'monthly amount'));
        } else {
          throw new Error('Choose whether to update or add a category.');
        }
        break;
      }
      default:
        throw new Error('Choose a form.');
    }
  });
}

function trackerToday_(ss) {
  return Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd');
}

function trackerAccountKey_(ss) {
  return 'lastTrackerAccount:' + ss.getId();
}

function trackerLastAccount_(ss) {
  // The last-used account is optional; storage failure must not block the form.
  try {
    return PropertiesService.getUserProperties().getProperty(trackerAccountKey_(ss)) || '';
  } catch (error) {
    console.warn('Last-used account could not be read: ' + error.message);
    return '';
  }
}

function trackerBalances_(ss) {
  const sheet = ss.getSheetByName(S.acct);
  const range = trackerGetRange_(sheet, 'C12:G');
  const formulas = range.getFormulas();
  return range.getValues().flatMap(([name, type, , balance, date], index) => name ? [{
    row: trackerTableStart_(sheet) + index,
    name: String(name), type: String(type),
    balance: typeof balance === 'number' ? balance : '',
    asOf: date instanceof Date ? date.getTime() : String(date),
    editable: !formulas[index][3] && !formulas[index][4]
  }] : []);
}

/** Validate every submitted row before writing any balances. */
function saveTrackerBalances(entries) {
  return saveTrackerBalances_(trackerSheetWorkbook_(), entries);
}

function saveTrackerBalances_(ss, entries) {
  return withTrackerWriteLock_(() => {
    requireTrackerLayout_(ss);
    const sheet = ss.getSheetByName(S.acct);
    const current = new Map(trackerBalances_(ss).map(account => [account.row, account]));
    const seen = new Set();
    const stamp = trackerEntryDate_(ss, trackerToday_(ss), 'the balance date');
    if (!Array.isArray(entries) || !entries.length) throw new Error('Enter at least one balance.');
    const updates = entries.map(entry => {
      const account = current.get(entry.row);
      if (!account || !account.editable || seen.has(entry.row) || account.name !== entry.name ||
          account.type !== entry.type || account.balance !== entry.previous || account.asOf !== entry.asOf) {
        throw new Error('The account list changed. Reopen Update balances and try again.');
      }
      seen.add(entry.row);
      return [entry.row, trackerEntryAmount_(entry.amount, -Infinity, 'balance for ' + account.name), stamp];
    }).sort((a, b) => a[0] - b[0]);
    for (let start = 0; start < updates.length;) {
      let end = start + 1;
      while (end < updates.length && updates[end][0] === updates[end - 1][0] + 1) end++;
      trackerGetRange_(sheet, updates[start][0], 6, end - start, 2).setValues(updates.slice(start, end).map(row => row.slice(1)));
      start = end;
    }
    return updates.length;
  });
}

function findTrackerTransaction(description, kind) {
  const ss = trackerSheetWorkbook_();
  requireTrackerLayout_(ss);
  return findTrackerTransaction_(ss, description, kind);
}

function findTrackerTransaction_(ss, description, kind) {
  const wanted = String(description || '').trim().toLowerCase();
  if (wanted.length < 2 || !['Expense', 'Income', 'Transfer'].includes(kind)) return null;
  const sheet = ss.getSheetByName(S.tx);
  const rows = trackerGetRange_(sheet, 'A12:H').getValues();
  let latest = -Infinity;
  let result = null;
  rows.forEach(([date, desc, category, account, , service, , rowKind]) => {
    if (!(date instanceof Date) || rowKind !== kind || String(desc).trim().toLowerCase() !== wanted) return;
    if (date.getTime() < latest) return;
    latest = date.getTime();
    result = { category: String(category), account: String(account), service: String(service) };
  });
  return result;
}

function getTrackerBalanceOptions() {
  const ss = trackerSheetWorkbook_();
  requireTrackerLayout_(ss);
  return trackerBalances_(ss);
}

function trackerPaymentDetails_(ss) {
  const sheet = ss.getSheetByName(S.svc);
  return trackerGetRange_(sheet, 'B12:H').getValues().flatMap(([name, category, amount, , , status, account]) =>
    name && status !== STATUS.closed ? [{
      name: String(name), category: String(category), amount: typeof amount === 'number' ? amount : '',
      account: String(account)
    }] : []);
}

function trackerDebtAccounts_(ss) {
  const sheet = ss.getSheetByName(S.acct);
  const classes = trackerGetRange_(ss.getSheetByName(S.settings), TRACKER_SETTINGS.accountClasses).getValues();
  return trackerGetRange_(sheet, 'C12:D').getValues().flatMap(([name, type]) =>
    name && classes.some(([label, classification]) => label === type && classification === 'Liability')
      ? [{ name: String(name), type }] : []);
}

function saveTrackerBillPayment_(ss, bill, data, options) {
  const payment = { date: data.date, desc: bill.name, category: bill.category, account: data.account,
    amount: data.amount, service: bill.name, notes: data.notes };
  if (data.treatment === 'expense') {
    if (!options.categories.some(item => item.name === bill.category && item.kind === 'Expense')) {
      throw new Error('Choose an expense category for this bill on the Services tab.');
    }
    return saveTrackerTransaction_(ss, payment, options);
  }
  if (!['card', 'loan'].includes(data.treatment)) throw new Error('Choose how to record the payment.');
  const source = trackerEntryOption_(data.account, options.accounts, 'account the payment came from');
  const loanType = type => /loan/i.test(type) || type === 'Mortgage';
  const destination = trackerDebtAccounts_(ss).find(account => account.name === data.destination &&
    (data.treatment === 'card' ? account.type === 'Credit Card' : loanType(account.type)));
  if (!destination || data.account === destination.name) throw new Error('Choose a separate card or loan account for the payment.');
  const total = Math.round(trackerEntryAmount_(data.amount, 0.01, 'payment amount') * 100);
  const charges = data.treatment === 'loan' ? Math.round(trackerEntryAmount_(data.charges, 0, 'interest and fees') * 100) : 0;
  if (charges > total) throw new Error('Interest and fees cannot exceed the payment.');
  const principal = total - charges;
  const transfer = options.categories.find(item => item.kind === 'Transfer');
  if (principal && !transfer) throw new Error('Add a Transfer category before recording debt payments.');
  if (charges && !options.categories.some(item => item.name === bill.category && item.kind === 'Expense')) {
    throw new Error('Set the loan’s service category to an expense category for interest and fees.');
  }
  const date = trackerEntryDate_(ss, data.date, 'the payment date');
  const service = trackerEntryOption_(bill.name, options.services, 'service');
  const notes = String(data.notes || '').trim();
  const row = (suffix, category, account, cents, direction) => [
    date, trackerEntryLiteral_(bill.name + suffix), trackerEntryLiteral_(category), account, cents / 100, service,
    trackerEntryLiteral_([direction, notes].filter(Boolean).join(' · '))
  ];
  const rows = [];
  if (principal) {
    rows.push(row(' · transfer out', transfer.name, source, principal, 'To ' + destination.name),
      row(' · transfer in', transfer.name, trackerEntryLiteral_(destination.name), principal, 'From ' + data.account));
  }
  if (charges) rows.push(row(' · interest and fees', bill.category, source, charges, ''));
  insertTrackerPaymentRows_(ss.getSheetByName(S.tx), rows);
  return { amount: total / 100, category: charges ? 'principal transfer and interest/fees' : 'Transfer',
    message: charges ? 'Recorded the loan payment and separated interest and fees.' : 'Recorded both sides of the transfer.' };
}

function insertTrackerPaymentRows_(sheet, rows) {
  const max = sheet.getMaxRows();
  const first = trackerTableStart_(sheet);
  const inputs = trackerGetRange_(sheet, first, 1, max - first + 1, 7);
  const formulas = inputs.getFormulas();
  let blanks = 0;
  const last = inputs.getValues().findIndex((row, index) => {
    blanks = row.every((value, col) => value === '' && !formulas[index][col]) ? blanks + 1 : 0;
    return blanks === rows.length;
  });
  if (last >= 0) {
    trackerGetRange_(sheet, first + last - rows.length + 1, 1, rows.length, 7).setValues(rows);
    return;
  }
  sheet.insertRowsAfter(max, rows.length);
  const prior = trackerGetRange_(sheet, max, 1, 1, 7);
  const next = trackerGetRange_(sheet, max + 1, 1, rows.length, 7);
  prior.copyTo(next, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  const validation = prior.getDataValidations()[0];
  next.setDataValidations(rows.map(() => validation)).setValues(rows);
}

function trackerUndoFingerprint_(sheet, row) {
  return JSON.stringify(trackerGetRange_(sheet, row, 1, 1, 7).getValues()[0]);
}

function saveTrackerTransaction_(ss, data, options) {
  const categories = options.categories.map(category => category.name);
  const magnitude = trackerEntryAmount_(data.amount, 0.01, 'amount above zero');
  const amount = data.kind === 'Refund' ? -magnitude : magnitude;
  const category = trackerEntryOption_(data.category, categories, 'category');
  const account = trackerEntryOption_(data.account, options.accounts, 'account', true);
  const tx = ss.getSheetByName(S.tx);
  const row = insertTrackerEntry_(tx, 1, [
    trackerEntryDate_(ss, data.date, 'the transaction date'),
    trackerEntryLiteral_(trackerEntryText_(data.desc, 'a description')), category, account, amount,
    trackerEntryOption_(data.service, options.services, 'service', true), trackerEntryLiteral_(data.notes)
  ]);
  SpreadsheetApp.flush();
  let undo = '';
  try {
    if (data.account) PropertiesService.getUserProperties().setProperty(trackerAccountKey_(ss), data.account);
    const token = Utilities.getUuid();
    CacheService.getUserCache().put('trackerUndo:' + token, JSON.stringify({
      spreadsheet: ss.getId(), row, fingerprint: trackerUndoFingerprint_(tx, row)
    }), 600);
    undo = token;
  } catch (error) {
    console.warn('Optional transaction preferences could not be saved: ' + error.message);
  }
  return { amount, category: data.category, undo };
}

function undoTrackerTransaction(token) {
  return undoTrackerTransaction_(trackerSheetWorkbook_(), token);
}

function undoTrackerTransaction_(ss, token) {
  if (!/^[0-9a-f-]{36}$/i.test(token || '')) throw new Error('This undo action is no longer available.');
  return withTrackerWriteLock_(() => {
    requireTrackerLayout_(ss);
    const cache = CacheService.getUserCache();
    const key = 'trackerUndo:' + token;
    const record = JSON.parse(cache.get(key) || 'null');
    if (!record || record.spreadsheet !== ss.getId()) {
      throw new Error('Undo expired. You can review the entry on Transactions.');
    }
    const sheet = ss.getSheetByName(S.tx);
    if (record.row > sheet.getMaxRows() || trackerUndoFingerprint_(sheet, record.row) !== record.fingerprint ||
        trackerGetRange_(sheet, record.row, 1, 1, 7).getFormulas()[0].some(Boolean)) {
      throw new Error('The entry moved or changed. Review it on Transactions.');
    }
    const matches = trackerGetRange_(sheet, 'A12:G').getValues().filter(values =>
      JSON.stringify(values) === record.fingerprint);
    if (matches.length !== 1) throw new Error('There are matching entries. Review them on Transactions.');
    trackerGetRange_(sheet, record.row, 1, 1, 7).clearContent();
    SpreadsheetApp.flush();
    cache.remove(key);
  });
}
