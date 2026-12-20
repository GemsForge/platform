/**
 * GemsForge Budget Dashboard v1.8.5
 * Palettes, Settings, and appearance for BudgetTracker.gs in the same project.
 */

const MENU_NAME = 'GemsForge';
const DISPLAY_FONT = 'Caveat';
const TRACKER_ICONS = {
  howTo: 'ⓘ',
  setup: '✎\uFE0E',
  open: '▤',
  phone: '↗',
  pdf: '▧',
  balances: '↕',
  quick: '＋',
  paid: '✓',
  refresh: '↻',
  look: '◐',
  restyle: '✦',
  sample: '◇',
  clear: '⌫',
  reset: '⚠\uFE0E',
};

const MENU = {
  howTo: TRACKER_ICONS.howTo + '  How to use this template',
  setup: TRACKER_ICONS.setup + '  Set up or add data',
  open: TRACKER_ICONS.open + '  Open tracker',
  phone: TRACKER_ICONS.phone + '  Connect mobile dashboard',
  pdf: TRACKER_ICONS.pdf + '  Download monthly overview',
  balances: TRACKER_ICONS.balances + '  Update balances',
  quick: TRACKER_ICONS.quick + '  Quick add transaction',
  paid: TRACKER_ICONS.paid + '  Mark a bill paid',
  refresh: TRACKER_ICONS.refresh + '  Refresh dashboard',
  look: TRACKER_ICONS.look + '  Apply appearance',
  restyle: TRACKER_ICONS.restyle + '  Rebuild formatting (keeps data)',
  repair: TRACKER_ICONS.restyle + '  Repair formatting (keeps data)',
  formatServices: 'Format Services summary',
  formatBudget: 'Format Budget summary',
  sample: TRACKER_ICONS.sample + '  Load sample data',
  clear: TRACKER_ICONS.clear + '  Clear all data (template copies only)…',
  reset: TRACKER_ICONS.reset + '  Full setup (resets template)',
};

function menuPath_(label) {
  return MENU_NAME + ' ▸ ' + label;
}

const TRACKER_DEFAULT_OWNER = 'Alex';
const TRACKER_SETTINGS = {
  owner: 'B5',
  upcomingDays: 'B6',
  staleDays: 'B7',
  spendMode: 'B8',
  palette: 'B9',
  appearance: 'B10',
  cycleDay: 'B11',
  accountTypes: 'A16:C37',
  accountClasses: 'A16:B37',
  accountLabels: 'A16:A37',
  occurrences: 'E16:H27',
  occurrenceLabels: 'E16:E27',
  statuses: 'J16:J27',
  addresses: 'L16:L27'
};
const TRACKER_SPEND_CHOICES = ['Bills (Services tab)', 'Transactions'];
const TRACKER_APPEARANCE_LIGHT = '🔆';
const TRACKER_APPEARANCE_DARK = '🌙';
const TRACKER_APPEARANCES = [TRACKER_APPEARANCE_LIGHT, TRACKER_APPEARANCE_DARK];

function trackerAppearanceIcon_(value) {
  if (value === 'Light') return TRACKER_APPEARANCE_LIGHT;
  if (value === 'Dark' || value === '☾') return TRACKER_APPEARANCE_DARK;
  return value;
}

const ACCOUNT_TYPES = [
  ['Checking', 'Asset', 'Cash'],
  ['Savings', 'Asset', 'Cash'],
  ['Money Market', 'Asset', 'Cash'],
  ['Brokerage', 'Asset', 'Investments'],
  ['Retirement (IRA / 401k)', 'Asset', 'Retirement'],
  ['HSA', 'Asset', 'Investments'],
  ['Credit Card', 'Liability', 'Debt'],
  ['Auto Loan', 'Liability', 'Debt'],
  ['Mortgage', 'Liability', 'Debt'],
  ['Student Loan', 'Liability', 'Debt'],
  ['Personal Loan', 'Liability', 'Debt'],
  ['Tax Owed (IRS / State)', 'Liability', 'Tax']
];

// Occurrence | per-month multiplier | unit (D = days, M = months) | step
const OCCURRENCES = [
  ['Weekly', 52 / 12, 'D', 7],
  ['Bi-weekly', 26 / 12, 'D', 14],
  ['Monthly', 1, 'M', 1],
  ['Quarterly', 1 / 3, 'M', 3],
  ['Semi-annual', 1 / 6, 'M', 6],
  ['Annual', 1 / 12, 'M', 12],
  ['One-time', 0, 'M', 0]
];

const ADDRESSES = ['Current Address', 'Rental Property', 'Former Address 1'];

const C = {
  navy: '#1F2A44', slate: '#46546F', teal: '#0F9D8A', gold: '#C9A227',
  tile: '#F4F6FA', muted: '#6B7688', line: '#E3E7EE', white: '#FFFFFF',
  red: '#C62828', redBg: '#FDECEA', amber: '#B26A00', amberBg: '#FFF4E0',
  green: '#2E7D32', greenBg: '#E8F5E9', grey: '#9AA0A6'
};

const THEMES = {
'Gems': {
font: 'Comfortaa',
gem: { ink: '#16213E', inkSoft: '#24305A', onInk: '#B9C2D9', emerald: '#12805C', sapphire: '#2D4E9E',
garnet: '#A8323E', citrine: '#9A6F12', mist: '#F3F5FA', line: '#E2E6EF', muted: '#667085' },
v2: { gold: '#E2B54A', inLight: '#3FB68B', outLight: '#E07A85', track: '#2B375E', canvas: '#EEF1F7',
card: '#FFFFFF', head: '#F5F7FB', chartText: '#E6EAF4', chartMuted: '#9AA6C4', grid: '#2B375E' },
pie: ['#3FB68B', '#7D9BE6', '#E2B54A', '#E07A85', '#A9B4D6', '#5B6690'],
owe: ['#3FB68B', '#7D9BE6', '#A9B4D6', '#E07A85'],
bars: ['#C9D3E3', '#E2B54A']
},
'GemsForge': {
font: 'Comfortaa',
gem: { ink: '#1E2823', inkSoft: '#2C3A33', onInk: '#B8C4BC', emerald: '#3E7D4A', sapphire: '#355A3A',
garnet: '#B5543C', citrine: '#6B7F70', mist: '#F2F3F2', line: '#DADDD6', muted: '#6E7570' },
v2: { gold: '#7DB687', inLight: '#7DB687', outLight: '#D98C76', track: '#2C3A33', canvas: '#EFF0E6',
card: '#FBFBF8', head: '#F2F3F2', chartText: '#E3E8E4', chartMuted: '#A9B2AB', grid: '#2C3A33' },
pie: ['#7DB687', '#4E8A5C', '#C9D8C5', '#D98C76', '#A9A9A9', '#355A3A'],
owe: ['#7DB687', '#4E8A5C', '#C9D8C5', '#D98C76'],
bars: ['#C9D8C5', '#7DB687']
}
};

// Initialize from the default palette without reading a sheet at file load.
let FONT = THEMES.Gems.font;
let GEM = { ...THEMES.Gems.gem, white: C.white };
let V2 = THEMES.Gems.v2;

function currentTheme_(ss) {
  const settings = ss.getSheetByName(S.settings);
  const key = settings ? trackerGetRange_(settings, TRACKER_SETTINGS.palette).getValue() : '';
  return Object.prototype.hasOwnProperty.call(THEMES, key) ? THEMES[key] : THEMES.Gems;
}

function loadTrackerTheme_(ss, useDefault = false) {
  const theme = useDefault ? THEMES.Gems : currentTheme_(ss);
  FONT = theme.font;
  GEM = { ...theme.gem, white: C.white };
  V2 = theme.v2;
}

function trackerUsesDarkAppearance_(settings) {
  const current = trackerAppearanceIcon_(trackerGetRange_(settings, TRACKER_SETTINGS.appearance).getValue());
  if (TRACKER_APPEARANCES.includes(current)) return current === TRACKER_APPEARANCE_DARK;
  return trackerAppearanceIcon_(trackerGetRange_(settings, 'F9').getValue()) === TRACKER_APPEARANCE_DARK;
}

function trackerSpendMode_(ss) {
  const settings = ss.getSheetByName(S.settings);
  return settings && trackerGetRange_(settings, TRACKER_SETTINGS.spendMode).getValue() === 'Transactions' ? 'Transactions' : 'Bills';
}

function readTrackerEntrySettings_(ss, includeDetails) {
  const settings = ss.getSheetByName(S.settings);
  const options = {
    mode: trackerSpendMode_(ss),
    accountTypes: trackerEntryList_(settings, TRACKER_SETTINGS.accountLabels),
    occurrences: trackerEntryList_(settings, TRACKER_SETTINGS.occurrenceLabels),
    statuses: trackerEntryList_(settings, TRACKER_SETTINGS.statuses),
    addresses: trackerEntryList_(settings, TRACKER_SETTINGS.addresses)
  };
  if (!includeDetails) return options;
  const palette = currentTheme_(ss);
  return {
    ...options,
    accountClasses: trackerGetRange_(settings, TRACKER_SETTINGS.accountClasses).getDisplayValues(),
    occurrencesInfo: trackerGetRange_(settings, TRACKER_SETTINGS.occurrences).getValues().filter(row => row[0]),
    dark: trackerUsesDarkAppearance_(settings),
    theme: {
      button: palette.gem.sapphire, accent: palette.gem.sapphire, webAccent: palette.gem.emerald,
      focus: palette.gem.sapphire,
      font: palette.font, background: palette.v2.card, panel: palette.gem.mist,
      foreground: palette.gem.ink, muted: palette.gem.muted, border: palette.gem.line
    },
    systemSettings: {
      palette: trackerGetRange_(settings, TRACKER_SETTINGS.palette).getValue(),
      appearance: trackerUsesDarkAppearance_(settings) ? TRACKER_APPEARANCE_DARK : TRACKER_APPEARANCE_LIGHT,
      spendMode: trackerGetRange_(settings, TRACKER_SETTINGS.spendMode).getValue(),
      paletteOptions: Object.keys(THEMES),
      appearanceOptions: TRACKER_APPEARANCES,
      spendModeOptions: TRACKER_SPEND_CHOICES
    }
  };
}

const TRACKER_ENTRY_THEME_STYLES = `
  :root {
    --brand:${THEMES.Gems.gem.sapphire}; --accent:${THEMES.Gems.gem.sapphire}; --face:${THEMES.Gems.font}; --bg:#fff; --panel:#f0f4fa;
    --fg:#17243c; --muted:#526077; --border:#aeb8ca; --error:#9d2633; --focus:${THEMES.Gems.gem.sapphire};
  }
  :root.dark {
    --bg:#19222f; --panel:#253242; --fg:#edf3fb; --muted:#c4d0df; --border:#7e8da1;
    --error:#ffabaf; --focus:#b5c9ff; color-scheme:dark;
  }
`;

/** CSS variables for sidebars and dialogs, from the selected palette and appearance (same as the sheets). */
function trackerThemeCss_(ss) {
  const settings = ss && ss.getSheetByName(S.settings);
  const theme = ss ? currentTheme_(ss) : THEMES.Gems;
  const dark = settings ? trackerUsesDarkAppearance_(settings) : false;
  const p = trackerAppearancePalette_(theme, dark);
  const g = theme.gem;
  const vars = {
    '--brand': dark ? g.emerald : g.ink, '--on-brand': '#FFFFFF',
    '--accent': p.accent, '--gold': theme.v2.gold, '--face': theme.font,
    '--bg': p.surface, '--panel': p.alternate, '--canvas': p.canvas,
    '--fg': p.text, '--muted': p.muted, '--border': p.border,
    '--focus': p.accent, '--error': dark ? '#FFABAF' : g.garnet,
    '--warn': dark ? '#F2CC6B' : g.citrine
  };
  const body = Object.entries(vars).map(([k, v]) => k + ':' + v).join(';');
  return ':root,:root.dark{' + body + (dark ? ';color-scheme:dark' : '') + '}';
}

/** Wrap dialog content in the tracker's themed shell. */
function trackerDialogHtml_(ss, content, script = '') {
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><base target="_blank">' +
    '<link href="https://fonts.googleapis.com/css2?family=Comfortaa:wght@400;700&display=swap" rel="stylesheet">' +
    '<style>' + trackerThemeCss_(ss) +
    'html,body{background:var(--bg);color:var(--fg)}' +
    'body{margin:18px;font:13px/1.55 var(--face),Comfortaa,system-ui,sans-serif}' +
    'p{margin:0 0 12px}small,.muted{display:block;color:var(--muted);font-size:12px}' +
    'a{color:var(--accent);font-weight:700}' +
    'button,.btn{display:inline-block;border:0;border-radius:8px;background:var(--brand);color:var(--on-brand);' +
    'padding:10px 16px;font:700 13px var(--face),Comfortaa,sans-serif;cursor:pointer;text-decoration:none}' +
    'button:focus-visible,a:focus-visible{outline:2px solid var(--focus);outline-offset:2px}' +
    '.note{color:var(--error);margin-top:10px}pre{white-space:pre-wrap;font:inherit;margin:0}' +
    '</style></head><body>' + content + (script ? '<script>' + script + '</script>' : '') + '</body></html>';
}

/** Read the supported Settings layouts before any keep-data migration changes a tab. */
function inspectTrackerSettingsLayout_(ss) {
  const settings = ss.getSheetByName(S.settings);
  if (!settings) throw new Error('The Settings sheet is missing. Open the tracker workbook and try again.');
  if (settings.getLastRow() === 0) return { settings, headerRow: 0, values: [] };
  const values = trackerGetRange_(settings, 'A1:L15').getValues();
  const normalize = value => String(value == null ? '' : value).trim().toLowerCase().replace(/\s+/g, ' ');
  const headerRows = [8, 10, 13, 15].filter(row => {
    const cells = values[row - 1];
    return ['account type', 'account types'].includes(normalize(cells[0])) &&
      ['occurrence', 'occurrences'].includes(normalize(cells[4])) &&
      normalize(cells[9]) === 'status' && ['addresses', 'labels'].includes(normalize(cells[11]));
  });
  if (headerRows.length !== 1) {
    throw new Error('The Settings lists could not be located safely. Rebuild formatting needs the Account Type, Occurrence, Status, and Addresses headers together at row 8, 10, 13, or 15. Full setup can rebuild the Sample template after confirmation.');
  }
  return { settings, headerRow: headerRows[0], values };
}

function validateTrackerSettingsLayout_(ss) {
  inspectTrackerSettingsLayout_(ss);
}

/** Move each whole Settings list together, preserving customized choices and named references. */
function migrateTrackerSettings_(ss) {
  const { settings, headerRow, values } = inspectTrackerSettingsLayout_(ss);
  if (!headerRow || headerRow === 15) return;
  const normalize = value => String(value == null ? '' : value).trim().toLowerCase().replace(/\s+/g, ' ');
  const preferenceLabels = {
    'owner name': TRACKER_SETTINGS.owner,
    'upcoming bills window (days)': TRACKER_SETTINGS.upcomingDays,
    'balance is stale after (days)': TRACKER_SETTINGS.staleDays,
    'track spending from': TRACKER_SETTINGS.spendMode,
    'dashboard theme': TRACKER_SETTINGS.palette,
    'color palette': TRACKER_SETTINGS.palette,
    'appearance': TRACKER_SETTINGS.appearance,
    'billing cycle starts on day': TRACKER_SETTINGS.cycleDay
  };
  const preferences = new Map();
  values.slice(0, headerRow - 1).forEach(row => {
    row.slice(0, -1).forEach((label, col) => {
      const key = normalize(label);
      const destination = Object.prototype.hasOwnProperty.call(preferenceLabels, key) ? preferenceLabels[key] : null;
      if (destination && row[col + 1] !== '') preferences.set(destination, row[col + 1]);
    });
  });
  // The previous release used E9/F9 for the Appearance label/value.
  const appearance = trackerAppearanceIcon_(preferences.get(TRACKER_SETTINGS.appearance));
  settings.setFrozenRows(0);
  settings.insertRowsBefore(headerRow, 15 - headerRow);
  trackerGetRange_(settings, 'E9:F9').breakApart().clearContent().clearDataValidations();
  preferences.forEach((value, destination) => trackerGetRange_(settings, destination).setValue(value));
  trackerGetRange_(settings, 'A10').setValue('Appearance');
  trackerGetRange_(settings, TRACKER_SETTINGS.appearance).setValue(
    TRACKER_APPEARANCES.includes(appearance) ? appearance : TRACKER_APPEARANCE_LIGHT);
}

// ---------- Settings ---------------------------------------------------------
function buildSettings_(ss, opts) {
  const sh = resetSheet_(ss, S.settings, C.muted, opts.wipe);
  const owner = opts.wipe ? TRACKER_DEFAULT_OWNER : (trackerGetRange_(sh, TRACKER_SETTINGS.owner).getValue() || TRACKER_DEFAULT_OWNER);
  const upcoming = opts.wipe ? 30 : (trackerGetRange_(sh, TRACKER_SETTINGS.upcomingDays).getValue() || 30);
  const stale = opts.wipe ? 30 : (trackerGetRange_(sh, TRACKER_SETTINGS.staleDays).getValue() || 30);

  trackerGetRange_(sh, 'A4').setValue('Preferences').setFontSize(13).setFontWeight('bold');
  trackerGetRange_(sh, 'A5:B7').setValues([
    ['Owner name', owner],
    ['Upcoming bills window (days)', upcoming],
    ['Balance is stale after (days)', stale]
  ]);
  trackerGetRange_(sh, 'A5:A7').setFontColor(C.muted);
  trackerGetRange_(sh, 'B5:B7').setBackground(C.tile).setFontWeight('bold');
  trackerGetRange_(sh, TRACKER_SETTINGS.owner).setFontFamily(DISPLAY_FONT);

  // Dropdown source lists. Add rows to extend any of them.
  // Older formatting placed these generated banners in the padding column.
  ['A11', 'A12', 'A13'].forEach(a1 => {
    const cell = sh.getRange(a1);
    const value = cell.getValue();
    if (value === 'Dropdown libraries' || String(value).startsWith('These shared lists power dropdowns')) cell.clearContent();
  });
  const oldBanner = trackerGetRange_(sh, 'A11');
  if (oldBanner.getValue() === 'Dropdown libraries') oldBanner.clearContent();
  sh.getRange('A12:M12').merge().setValue('Dropdown libraries')
    .setBackground(C.navy).setFontColor(C.white).setFontWeight('bold').setFontFamily(FONT);
  sh.getRange('A13:M13').merge().setValue(
    'These shared lists power dropdowns and calculations throughout the tracker. Do not rename or delete existing headers or items.')
    .setBackground(C.tile).setFontColor(C.ink).setFontFamily(FONT).setFontSize(9).setWrap(true)
    .setVerticalAlignment('middle');
  sh.setRowHeight(12, 28);
  sh.setRowHeight(13, 32);
  const head = (a1, vals) => trackerGetRange_(sh, a1).setValues([vals])
    .setBackground(C.navy).setFontColor(C.white).setFontWeight('bold');
  [['A14:C14', 'Account classifications'], ['E14:H14', 'Billing frequencies'],
    ['J14', 'Service statuses'], ['L14', 'Address labels']].forEach(([a1, title]) => {
    const range = trackerGetRange_(sh, a1);
    if (range.getNumColumns() > 1) range.merge();
    range.setValue(title).setHorizontalAlignment('center').setFontWeight('bold');
  });
  head('A15:C15', ['Account Type', 'Class', 'Group']);
  head('E15:H15', ['Occurrence', 'Per Month', 'Unit', 'Step']);
  head('J15', ['Status']);
  head('L15', ['Labels']);

  if (opts.wipe) {
    trackerGetRange_(sh, 16, 1, ACCOUNT_TYPES.length, 3).setValues(ACCOUNT_TYPES);
    trackerGetRange_(sh, 16, 5, OCCURRENCES.length, 4).setValues(OCCURRENCES);
    trackerGetRange_(sh, 16, 10, 4, 1).setValues(Object.values(STATUS).map(s => [s]));
    trackerGetRange_(sh, 16, 12, ADDRESSES.length, 1).setValues(ADDRESSES.map(a => [a]));
  }
  trackerGetRange_(sh, 'F16:F27').setNumberFormat('0.0000');

  trackerGetRange_(sh, 'A40').setValue(TRACKER_ICONS.howTo + '  How logos work').setFontWeight('bold').setFontColor(C.navy);
  trackerGetRange_(sh, 'A41').setValue(
    'Type a website (like chase.com) in the Website column of Accounts or Services and the logo appears. ' +
    'If the icon looks blurry, paste a public image link in Logo Override URL. ' +
    'For a Google Drive image shared "Anyone with the link", use https://lh3.googleusercontent.com/d/FILE_ID');
  trackerGetRange_(sh, 'A41:L41').merge().setWrap(true).setFontColor(C.muted);
  sh.setRowHeight(41, 64);

  sh.setColumnWidth(1, 18);
  [270, 190, 120, 24, 180, 110, 90, 100, 24, 155, 24, 210].forEach((w, i) => sh.setColumnWidth(i + 2, w));
  sh.setFrozenRows(2);

  nameRange_(ss, 'OwnerName', trackerGetRange_(sh, TRACKER_SETTINGS.owner));
  nameRange_(ss, 'UpcomingDays', trackerGetRange_(sh, TRACKER_SETTINGS.upcomingDays));
  nameRange_(ss, 'StaleDays', trackerGetRange_(sh, TRACKER_SETTINGS.staleDays));
  nameRange_(ss, 'AccountTypes', trackerGetRange_(sh, TRACKER_SETTINGS.accountTypes));
  nameRange_(ss, 'Occurrences', trackerGetRange_(sh, TRACKER_SETTINGS.occurrences));
  configureTrackerCycle_(ss);
}

function buildTrackerSettingsGuide_(ss) {
  const settings = ss.getSheetByName(S.settings);
  buildPageHeading_(settings, '⚙ Settings', 'Personalize the tracker, manage dropdown choices, and find your way around.', 12);
  trackerGetRange_(settings, 'E4:L10').breakApart().clearContent();
  trackerGetRange_(settings, 'A4:B4').merge().setValue('Preferences');
  trackerGetRange_(settings, 'E4:L4').merge().setValue('Quick tips');
  const guides = [
    ['Open the tracker', 'Use ' + menuPath_(MENU.open) + ' to record payments or transactions.'],
    ['Start with your data', 'Open ' + menuPath_(MENU.open) + ' and choose Add account, Add service or bill, or Set budget target.'],
    ['Keep balances current', 'Open ' + menuPath_(MENU.open) + ' and choose Update balances to save balances and today’s date together.'],
    ['Change the look', 'Choose a palette and 🔆 or 🌙, then select ' + menuPath_(MENU.look) + '.'],
    ['Calculated columns', 'Dark table headers identify calculated columns. Use the entry forms or edit input columns.'],
    ['Clear sample entries', menuPath_(MENU.clear) + ' removes account, service, and transaction entries. Keep a copy of any data you need.']
  ];
  guides.forEach(([label, detail], index) => {
    const row = index + 5;
    trackerGetRange_(settings, row, 5, 1, 2).merge().setValue(label).setFontWeight('bold').setWrap(true);
    trackerGetRange_(settings, row, 7, 1, 6).merge().setValue(detail).setWrap(true);
    settings.setRowHeight(row, row === 6 || row === 10 ? 66 : 56);
  });
  trackerGetRange_(settings, 'A5:A11').setWrap(true);
  trackerGetRange_(settings, 'B5:B11').setWrap(true).setHorizontalAlignment('left');
  trackerGetRange_(settings, TRACKER_SETTINGS.owner).setFontFamily(DISPLAY_FONT);
  settings.setRowHeight(3, 18);
  settings.setRowHeight(4, 34);
  settings.setRowHeight(11, 40);
  settings.setRowHeight(14, 26);
  settings.setRowHeight(15, 32);
  trackerGetRange_(settings, 'A40:L40').merge();
}

function addTrackerSettingsNotes_(ss) {
  const settings = ss.getSheetByName(S.settings);
  if (!settings) return;
  const notes = [
    ['A3',
      TRACKER_ICONS.howTo + '  SETTINGS TAB\n\n' +
      'Use Preferences to personalize the workbook and pick how you track spending.\n' +
      'The coloured lists below feed every dropdown. Add a row under any list to add a choice.\n' +
      'Don\'t rename, move or delete the coloured headers. The formulas depend on them.'],
    [TRACKER_SETTINGS.owner, 'OWNER NAME\nYour name, shown in the Dashboard title ("Alex\'s budget").'],
    [TRACKER_SETTINGS.upcomingDays, 'UPCOMING BILLS WINDOW\nHow many days ahead the Dashboard\'s "Upcoming bills" list looks. 30 is a good default.'],
    [TRACKER_SETTINGS.staleDays, 'STALE AFTER (days)\nAn account balance older than this many days is flagged "⚠️ Update" on the Dashboard and orange on the Accounts tab.'],
    ['A15', 'ACCOUNT TYPES\nThe choices for Type on the Accounts tab.\nTo add one, type a new row: the name, then Asset or Liability, then a Group (Cash, Investments, Retirement, Debt or Tax).'],
    ['E15', 'OCCURRENCES\nHow often a bill can repeat. Leave these alone unless you know what you\'re changing: Per Month, Unit and Step drive the Next Due math.'],
    ['J15', 'STATUS\nThe Status choices for Services. Don\'t rename them; the formulas look for these exact words.'],
    ['L15', 'ADDRESSES\nThe choices for Associated Address on the Services tab. Rename them or add rows freely.']
  ];
  notes.forEach(([range, text]) => trackerGetRange_(settings, range).setNote(text));
}

function configureTrackerSpendMode_(ss) {
  const st = ss.getSheetByName(S.settings);
  const cell = trackerGetRange_(st, TRACKER_SETTINGS.spendMode);
  if (TRACKER_SPEND_CHOICES.indexOf(cell.getValue()) < 0) cell.setValue(TRACKER_SPEND_CHOICES[0]);
  trackerGetRange_(st, 'A8').setValue('Track spending from').setFontColor(GEM.muted).setFontFamily(FONT);
  cell.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(TRACKER_SPEND_CHOICES, true).setAllowInvalid(false).build())
    .setBackground(GEM.mist).setFontColor(GEM.ink).setFontWeight('bold').setFontFamily(FONT)
    .setNote(TRACKER_ICONS.howTo + '  TRACK SPENDING FROM\n\nBills (Services tab): "Spent" is your planned monthly bills. List everyday costs like groceries and gas as bills with a fixed monthly amount. Income is your Budget tab paycheck amounts. No transactions needed.\n\nTransactions: "Spent" and "Income" add up what you log on the Transactions tab.\n\nIn Bills mode the numbers are planned, not actual: if groceries run over, the dashboard still shows the planned amount.');
  nameRange_(ss, 'SpendMode', cell);
}

function configureTrackerAppearance_(ss) {
  const st = ss.getSheetByName(S.settings);
  const cell = trackerGetRange_(st, TRACKER_SETTINGS.palette);
  if (!Object.prototype.hasOwnProperty.call(THEMES, cell.getValue())) cell.setValue('Gems');
  trackerGetRange_(st, 'A10').setValue('Appearance');
  setTrackerAppearanceDropdown_(st);
  trackerGetRange_(st, 'A9').setValue('Color palette').setFontColor(GEM.muted).setFontFamily(FONT);
  cell.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(Object.keys(THEMES), true).setAllowInvalid(false).build())
    .setBackground(GEM.mist).setFontColor(GEM.ink).setFontWeight('bold').setFontFamily(FONT)
    .setNote(TRACKER_ICONS.look + '  DASHBOARD THEME\n\nGems: ink and jewel tones.\nGemsForge: forest greens on cream.\n\nUse ' + menuPath_(MENU.look) + ' to style the pages and Dashboard headers. Use Refresh dashboard to update the Dashboard’s chart and progress colors.');
}

function setTrackerAppearanceDropdown_(settings) {
  const mode = trackerGetRange_(settings, TRACKER_SETTINGS.appearance);
  const icon = trackerUsesDarkAppearance_(settings) ? TRACKER_APPEARANCE_DARK : TRACKER_APPEARANCE_LIGHT;
  mode.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(TRACKER_APPEARANCES, true).setAllowInvalid(false).build())
    .setValue(icon)
    .setNote('🔆 Light. 🌙 Dark. Choose a symbol, then use ' + menuPath_(MENU.look) + '.');
}

function updateAppearanceDropdown() {
  const ss = trackerSheetWorkbook_();
  trackerBusy_(ss, 'Updating appearance choices…');
  withTrackerWriteLock_(() => {
    const settings = ss.getSheetByName(S.settings);
    if (!settings || trackerGetRange_(settings, 'A10').getValue() !== 'Appearance') {
      throw new Error('Could not find the Appearance setting.');
    }
    setTrackerAppearanceDropdown_(settings);
    const tip = trackerGetRange_(settings, 'G8');
    const text = tip.getValue();
    const previousChoices = /Light or Dark|🔆 or ☾/;
    if (typeof text === 'string' && previousChoices.test(text) && !tip.getFormula()) {
      tip.setValue(text.replace(previousChoices, TRACKER_APPEARANCES.join(' or ')));
    }
  });
  trackerDone_(ss, 'Appearance choices updated.');
}

function applyTrackerAppearance() {
  const ss = trackerSheetWorkbook_();
  withTrackerWriteLock_(() => {
    trackerBusy_(ss, 'Applying appearance…');
    requireTrackerLayout_(ss);
    applyTrackerAppearance_(ss);
  });
  ss.toast('Appearance applied across the tracker.', MENU_NAME);
}

// Dark appearance per palette: Gems stays midnight blue; GemsForge uses deep forest greens.
const TRACKER_DARK_PALETTES = {
  Gems: { canvas: '#111720', surface: '#1B2633', alternate: '#222E3D',
    text: '#F1F5F8', muted: '#BBC8D8', accent: '#9ED8B8', border: '#364455',
    values: { emerald: '#8BDAB7', sapphire: '#A6BFF7', garnet: '#FFA5AD' } },
  GemsForge: { canvas: '#121613', surface: '#1B221E', alternate: '#222B26',
    text: '#EEF1EC', muted: '#B3BEB5', accent: '#A3D1A9', border: '#36433C',
    values: { emerald: '#A3D1A9', sapphire: '#C9D8C5', garnet: '#EFA58F' } }
};
Object.keys(THEMES).forEach(key => { THEMES[key].dark = TRACKER_DARK_PALETTES[key] || TRACKER_DARK_PALETTES.Gems; });

function trackerAppearancePalette_(theme, dark) {
  const g = theme.gem;
  const v = theme.v2;
  return dark ? { ...(theme.dark || TRACKER_DARK_PALETTES.Gems) } : {
    canvas: v.canvas, surface: v.card, alternate: v.head,
    text: g.ink, muted: g.muted, accent: g.emerald, border: g.line
  };
}

function formatServicesSummary() {
  const ss = trackerSheetWorkbook_();
  withTrackerWriteLock_(() => {
    trackerBusy_(ss, 'Formatting the Services summary…');
    const sheet = ss.getSheetByName(S.svc);
    if (!sheet || !trackerGetRange_(sheet, 'F3').getFormula() || !trackerGetRange_(sheet, 'F7').getFormula()) {
      throw new Error('The Services summary layout is missing. Use ' + menuPath_(MENU.restyle) + ' to build it.');
    }
    const theme = currentTheme_(ss);
    const dark = trackerUsesDarkAppearance_(ss.getSheetByName(S.settings));
    buildServicesDueWeek_(sheet);
    styleServicesSummary_(sheet, theme, trackerAppearancePalette_(theme, dark), dark);
  });
  ss.toast('Services summary formatted.', MENU_NAME);
}

function formatBudgetSummary() {
  const ss = trackerSheetWorkbook_();
  withTrackerWriteLock_(() => {
    trackerBusy_(ss, 'Formatting the Budget summary…');
    const sheet = ss.getSheetByName(S.budget);
    if (!sheet || !trackerGetRange_(sheet, 'C4').getFormula() || !trackerGetRange_(sheet, 'C8').getFormula()) {
      throw new Error('The Budget summary layout is missing. Use ' + menuPath_(MENU.restyle) + ' to build it.');
    }
    const theme = currentTheme_(ss);
    const dark = trackerUsesDarkAppearance_(ss.getSheetByName(S.settings));
    styleMetricSummary_(sheet, TAB_PAGES[S.budget].metrics, theme, trackerAppearancePalette_(theme, dark), dark);
  });
  ss.toast('Budget summary formatted.', MENU_NAME);
}

function applyTrackerAppearance_(ss) {
  const settings = ss.getSheetByName(S.settings);
  const theme = currentTheme_(ss);
  const dark = trackerUsesDarkAppearance_(settings);
  const g = theme.gem;
  const p = trackerAppearancePalette_(theme, dark);
  Object.entries(TAB_PAGES).forEach(([name, page]) => {
    const sheet = ss.getSheetByName(name);
    sheet.setTabColor(g.ink);
    trackerGetRange_(sheet, 1, 1, sheet.getMaxRows(), page.columns).setFontColor(p.text).setFontFamily(theme.font);
    trackerGetRange_(sheet, 1, 1, trackerTableHeader_(name) - 1, page.columns).setBackground(p.canvas);
    page.metrics.forEach((metric, index) => {
      const labelRow = metric[3] == null ? 3 + index * 4 : metric[3];
      const column = metric[4] == null ? 1 : metric[4];
      const width = metric[5] == null ? 3 : metric[5];
      const valueHeight = metric[6] == null ? 2 : metric[6];
      trackerGetRange_(sheet, labelRow, column, valueHeight + 1, width).setBackground(p.surface);
    });
    if (name === S.svc) {
      trackerGetRangeList_(sheet, ['A3', 'A7']).setFontColor(p.muted);
      trackerGetRange_(sheet, 'A4').setFontColor(p.accent).setHorizontalAlignment('center');
    }
    // Clear stray cell fills in the table body so the themed banding shows (light patches in dark mode).
    const bodyStart = trackerTableHeader_(name) + 1;
    trackerGetRange_(sheet, bodyStart, 1, sheet.getMaxRows() - bodyStart + 1, page.columns).setBackground(null);
    trackerGetRange_(sheet, trackerTableHeader_(name), 1, 1, page.columns).setBackground(g.ink).setFontColor('#FFFFFF');
    trackerGetRangeList_(sheet, page.calculated.map(col => col + TABLE_HEADER)).setBackground(g.inkSoft).setFontColor(g.onInk);
    styleTrackerPageHeading_(sheet, page.headingColumns || page.columns, theme);
    if (name === S.acct) {
      trackerGetRange_(sheet, 'C6').setBackground(p.surface).setFontColor(p.muted)
        .setFontSize(9).setHorizontalAlignment('center').setVerticalAlignment('middle').setWrap(true);
    }
    if (name === S.svc) styleServicesSummary_(sheet, theme, p, dark);
    styleTrackerPadding_(sheet, name === S.svc ? 21 : page.columns, theme, p);
    if (name === S.budget || name === S.tx || name === S.acct) styleMetricSummary_(sheet, page.metrics, theme, p, dark);
    sheet.getBandings().forEach(banding => banding.setFirstRowColor(p.surface).setSecondRowColor(p.alternate));
    restyleTrackerCharts_(sheet, theme, p.surface, p.text, p.muted, p.border);
  });
  // Every visible tab shares the palette's ink underline, including Dashboard and Settings.
  [S.dash, S.settings].forEach(name => { const tab = ss.getSheetByName(name); if (tab) tab.setTabColor(g.ink); });
  trackerGetRange_(settings, 'A1:L41').setBackground(p.canvas).setFontFamily(theme.font).setFontColor(p.text);
  trackerGetRangeList_(settings, ['G5:L10', 'A41:L41']).setFontColor(p.muted);
  trackerGetRangeList_(settings, ['A5:B11', 'E5:L10', 'A16:C37', 'E16:H27', 'J16:J27', 'L16:L27']).setBackground(p.surface);
  trackerGetRange_(settings, 'B5:B11').setWrap(true).setHorizontalAlignment('left');
  trackerGetRange_(settings, TRACKER_SETTINGS.owner).setFontFamily(DISPLAY_FONT);
  trackerGetRangeList_(settings, ['A4:B4', 'E4:L4', 'A14:C14', 'E14:H14', 'J14', 'L14', 'A15:C15', 'E15:H15', 'J15', 'L15', 'A40:L40'])
    .setBackground(g.ink).setFontColor('#FFFFFF').setFontWeight('bold');
  settings.getRange('A12:M12').setBackground(g.ink).setFontColor('#FFFFFF')
    .setFontFamily(theme.font).setFontSize(11).setFontWeight('bold');
  settings.getRange('A13:M13').setBackground(dark ? p.surface : '#FFF4DF')
    .setFontColor(dark ? p.muted : '#5B491E').setFontFamily(theme.font)
    .setFontSize(9).setWrap(true).setVerticalAlignment('middle');
  trackerGetRangeList_(settings, ['A4:B4', 'E4:L4']).setHorizontalAlignment('center');
  styleTrackerPageHeading_(settings, 12, theme);
  styleTrackerPadding_(settings, 12, theme, p);
  styleTrackerDashboard_(ss, theme, p);
  styleServicesPayment_(ss);
}

/** Paint the left spacer column and the right gutter so the padding follows the theme. */
function styleTrackerPadding_(sheet, columns, theme, palette) {
  const offset = trackerColumnOffset_(sheet);
  if (!offset) return;
  const rows = sheet.getMaxRows();
  [1, columns + offset + 1].filter(column => column <= sheet.getMaxColumns()).forEach(column => {
    sheet.getRange(1, column, 2, 1).setBackground(theme.gem.ink);
    sheet.getRange(3, column, rows - 2, 1).setBackground(palette.canvas);
  });
}

function styleServicesSummary_(sheet, theme, palette, dark) {
  const divider = dark ? palette.border : '#D6DBE3';
  trackerGetRangeList_(sheet, ['D3:E3', 'D7:E7', 'F3:L3', 'F7:L7']).setBackground(palette.surface)
    .setFontFamily(theme.font).setFontSize(10).setFontColor(palette.muted)
    .setHorizontalAlignment('left').setVerticalAlignment('middle').setWrap(true);
  trackerGetRangeList_(sheet, ['F3:L3', 'F7:L7']).setHorizontalAlignment('center');

  // Format every spill position, including empty slots that may receive a new category.
  ['F4:L5', 'F8:L9'].forEach(a1 => {
    trackerGetRange_(sheet, a1).setBackground(palette.surface).setFontFamily(DISPLAY_FONT)
      .setFontSize(20).setFontWeight('bold').setFontColor(palette.accent).setNumberFormat('$#,##0.00')
      .setHorizontalAlignment('center').setVerticalAlignment('middle');
  });
  ['F3:L5', 'F7:L9'].forEach(a1 => {
    trackerGetRange_(sheet, a1).setBorder(null, true, null, true, true, null, divider, SpreadsheetApp.BorderStyle.SOLID);
  });
  if (trackerGetRange_(sheet, 'D9').getFormula()) {
    trackerGetRange_(sheet, 'D8:E9').setBackground(palette.surface).setFontFamily(DISPLAY_FONT)
      .setFontSize(15).setFontWeight('bold').setFontColor(palette.accent)
      .setHorizontalAlignment('center').setVerticalAlignment('middle')
      .setBorder(null, true, null, true, null, null, divider, SpreadsheetApp.BorderStyle.SOLID);
    trackerGetRange_(sheet, 'D8:E8').setNumberFormat('$#,##0" / month"');
    trackerGetRange_(sheet, 'D9:E9').setNumberFormat('$#,##0" / year"');
  }
  trackerGetRange_(sheet, 'A7:B7').setBackground(palette.surface).setFontFamily(theme.font)
    .setFontSize(10).setFontColor(palette.muted).setFontWeight('bold');
  if (trackerGetRange_(sheet, 'A8:B10').isPartOfMerge()) buildServicesDueWeek_(sheet);
  trackerGetRange_(sheet, 'A8:B10').setBackground(theme.gem.ink).setFontFamily(theme.font)
    .setFontSize(10).setFontWeight('normal').setFontColor('#FFFFFF')
    .setHorizontalAlignment('left').setVerticalAlignment('middle').setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP);
  trackerGetRange_(sheet, 'A8:A10').setNumberFormat('mmm dd').setFontColor(theme.v2.gold);
}

function styleMetricSummary_(sheet, metrics, theme, palette, dark) {
  const divider = dark ? palette.border : '#D6DBE3';
  const darkAccents = { ...theme.dark.values, emerald: palette.accent };
  metrics.forEach(([, , numberFormat, row, column, width, , accent]) => {
    const valueColor = accent ? (dark ? darkAccents[accent] : theme.gem[accent]) : palette.accent;
    trackerGetRange_(sheet, row, column, 3, width).setBackground(palette.surface)
      .setHorizontalAlignment('center').setVerticalAlignment('middle')
      .setBorder(null, true, null, true, null, null, divider, SpreadsheetApp.BorderStyle.SOLID);
    const heading = trackerGetRange_(sheet, row, column, 1, width);
    heading.setFontFamily(theme.font).setFontSize(10)
      .setFontColor(palette.muted).setWrap(true);
    if (accent) heading.setBorder(true, null, null, null, null, null, valueColor, SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
    trackerGetRange_(sheet, row + 1, column, 2, width).setFontFamily(DISPLAY_FONT).setFontSize(24)
      .setFontWeight('bold').setFontColor(valueColor).setNumberFormat(numberFormat);
  });
  if (sheet.getName() === S.budget) {
    ['E3:G5', 'E7:G9'].filter(a1 => trackerGetRange_(sheet, a1.split(':')[0]).getFormula()).forEach(a1 => {
      trackerGetRange_(sheet, a1).setBackground(palette.surface).setFontFamily(theme.font)
        .setFontSize(10).setFontWeight('bold').setFontColor(palette.text).setWrap(true)
        .setHorizontalAlignment('center').setVerticalAlignment('middle')
        .setBorder(null, true, null, true, null, null, divider, SpreadsheetApp.BorderStyle.SOLID);
    });
  }
}

function styleTrackerPageHeading_(sheet, columns, theme) {
  trackerGetRange_(sheet, 1, 1, 2, columns).setBackground(theme.gem.ink).setFontFamily(theme.font)
    .setFontColor('#FFFFFF').setHorizontalAlignment('left');
  trackerGetRange_(sheet, 1, 1).setFontFamily(DISPLAY_FONT).setFontSize(36).setFontWeight('bold');
  trackerGetRange_(sheet, 2, 1).setFontSize(10).setWrap(true);
  const page = TAB_PAGES[sheet.getName()];
  if (page) page.metrics.forEach((metric, index) => {
    const labelRow = metric[3] == null ? 3 + index * 4 : metric[3];
    const column = metric[4] == null ? 1 : metric[4];
    const width = metric[5] == null ? 3 : metric[5];
    const valueHeight = metric[6] == null ? 2 : metric[6];
    trackerGetRange_(sheet, labelRow + 1, column, valueHeight, width).setFontFamily(DISPLAY_FONT);
  });
}

function styleTrackerDashboard_(ss, theme, palette) {
  const dash = ss.getSheetByName(S.dash);
  const g = theme.gem;
  trackerGetRange_(dash, 'A1:R32').setFontFamily(theme.font);
  trackerGetRange_(dash, 'B2:C2').setFontFamily(DISPLAY_FONT).setFontSize(36);
  trackerGetRange_(dash, 'E1:R32').setBackground(palette.canvas).setFontColor(palette.text);
  trackerGetRange_(dash, 'A1:D32').setBackground(g.ink);
  trackerGetRangeList_(dash, ['F2:I4', 'K2:N4', 'P2:R4', 'F19:I30', 'K19:N30', 'P19:R30'])
    .setBackground(palette.surface);
  trackerGetRangeList_(dash, ['F2:I2', 'K2:N2', 'P2:R2', 'F4:I4', 'K4:N4', 'P4:R4', 'Q19:Q30'])
    .setFontColor(palette.muted);
  const valueRanges = ['F3:G3', 'H3:I3', 'K3:L3', 'M3:N3', 'P3', 'Q3:R3'];
  const valueColors = trackerUsesDarkAppearance_(ss.getSheetByName(S.settings))
    ? [theme.dark.values.emerald, theme.dark.values.sapphire, theme.dark.values.garnet, theme.dark.text, theme.dark.values.emerald, theme.dark.values.garnet]
    : [g.emerald, g.sapphire, g.garnet, g.ink, g.emerald, g.garnet];
  valueRanges.forEach((range, index) => trackerGetRange_(dash, range).setFontColor(valueColors[index]));
  trackerGetRangeList_(dash, [...valueRanges, 'B9:C9']).setFontFamily(DISPLAY_FONT);
  // Captions under the side-panel bars read as body text.
  trackerGetRangeList_(dash, ['B13:C13', 'B18:C18']).setFontFamily(theme.font).setFontStyle('normal');
  trackerGetRangeList_(dash, ['F17:I18', 'K17:N18', 'P17:R18']).setBackground(g.ink).setFontColor('#FFFFFF');
  trackerGetRangeList_(dash, ['F17:I17', 'K17:N17', 'P17:R17']).setBorder(
    null, null, true, null, null, null, g.citrine, SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
  buildDashboardNavigation_(ss);
  restyleDashboardCharts_(dash, theme);
}

function restyleDashboardCharts_(sheet, theme) {
  sheet.getCharts().forEach(chart => {
    const title = String(chart.getOptions().get('title') || '');
    const isComparison = title === 'Expected vs. actual';
    const colors = title.startsWith('Where') ? theme.pie : title.startsWith('What you own') ? theme.owe : theme.bars;
    sheet.updateChart(chart.modify().setOption('fontName', theme.font)
      .setOption('titleTextStyle', { color: '#FFFFFF', fontSize: 13, bold: true, fontName: theme.font })
      .setOption('colors', colors).setOption('backgroundColor', theme.gem.ink)
      .setOption('pieSliceBorderColor', theme.gem.ink)
      .setOption('legend.textStyle', { color: theme.v2.chartText, fontName: theme.font, fontSize: 10 })
      .setOption('hAxis', {
        textStyle: { color: theme.v2.chartMuted, fontName: theme.font, fontSize: 9 },
        ...(isComparison ? { format: '$#,##0' } : {})
      })
      .setOption('vAxis.textStyle', { color: theme.v2.chartText, fontName: theme.font, fontSize: 10 }).build());
  });
}

function restyleTrackerCharts_(sheet, theme, background, text, muted, border) {
  sheet.getCharts().forEach(chart => {
    const title = String(chart.getOptions().get('title') || '');
    const donut = ['Accounts by group', 'Services by status'].includes(title);
    const colors = donut ? theme.pie : theme.bars;
    const builder = chart.modify().setOption('backgroundColor', background)
      .setOption('colors', colors).setOption('fontName', theme.font)
      .setOption('titleTextStyle', { color: text, fontSize: 13, bold: true, fontName: theme.font })
      .setOption('legend', { position: donut ? 'right' : title === 'Cash flow this month' ? 'none' : 'bottom',
        textStyle: { color: muted, fontName: theme.font, fontSize: 10 } });
    if (donut) builder.setOption('pieSliceBorderColor', background);
    else {
      const axis = { textStyle: { color: muted, fontName: theme.font, fontSize: 10 }, gridlines: { color: border }, baselineColor: border };
      builder.setOption('hAxis', axis).setOption('vAxis', axis);
    }
    if (title === 'Budget vs. actual by category') {
      builder.setOption('height', 190)
        .setOption('chartArea', { left: 155, top: 44, width: '64%', height: 100 })
        .setOption('titleTextStyle', { color: text, fontSize: 11, bold: true, fontName: theme.font })
        .setOption('bar.groupWidth', '66%')
        .setOption('legend.alignment', 'center');
    }
    sheet.updateChart(builder.build());
  });
}


/** Loading banner shown while a menu action runs. Stays up until replaced or 3 minutes pass. */
function trackerBusy_(ss, message) {
  ss.toast(message, MENU_NAME + ' · working', 180);
}

/** Replaces the loading banner with a short confirmation. */
function trackerDone_(ss, message) {
  ss.toast(message, MENU_NAME, 4);
}


/** Billing cycle start day (1–28). 1 = calendar months. Names the cell CycleDay. */
function configureTrackerCycle_(ss) {
  const st = ss.getSheetByName(S.settings);
  if (!st) return;
  const cell = trackerGetRange_(st, TRACKER_SETTINGS.cycleDay);
  const day = Number(cell.getValue());
  if (!(Number.isInteger(day) && day >= 1 && day <= 28)) cell.setValue(1);
  // Match the Appearance row so the setting sits inside the Preferences card.
  st.getRange('10:10').copyTo(st.getRange('11:11'), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  st.setRowHeight(11, 40);
  trackerGetRange_(st, 'A11').setValue('Billing cycle starts on day');
  cell.setNumberFormat('0').setHorizontalAlignment('left')
    .setDataValidation(SpreadsheetApp.newDataValidation().requireNumberBetween(1, 28).setAllowInvalid(false)
      .setHelpText('Enter a day from 1 to 28. For a 29th–31st start, use 28. 1 uses calendar months.').build())
    .setNote(TRACKER_ICONS.howTo + '  BILLING CYCLE\n\nThe day your cycle starts, such as your checking statement start date. 15 = the 15th to the 14th. ' +
      'The Dashboard viewing month, Budget actuals, charts and the mobile dashboard follow this cycle.\n\n1 = calendar months.\n\n' +
      'LIMITS\n• One cycle for the whole tracker. Accounts and cards with different statement dates are not tracked separately.\n' +
      '• Days 1–28 only. If your cycle starts on the 29th–31st, enter 28; those months may be off by a day or two.');
  nameRange_(ss, 'CycleDay', cell);
}

/** Number format for cycle-start dates: month names for calendar months, otherwise the start date. */
function trackerCycleFormat_(ss) {
  const named = ss.getRangeByName('CycleDay');
  const day = named ? Number(named.getValue()) : 1;
  return day > 1 ? 'mmm d, yyyy' : 'mmmm yyyy';
}

/** Re-applies cycle formats after the cycle day changes. */
function applyTrackerCycleFormats_(ss) {
  const format = trackerCycleFormat_(ss);
  const dash = ss.getSheetByName(S.dash), calc = ss.getSheetByName(S.calc);
  if (dash) {
    // Snap the selected period to the start of its billing cycle so the dropdown matches.
    const cell = trackerGetRange_(dash, 'B6');
    const named = ss.getRangeByName('CycleDay');
    const day = named ? Number(named.getValue()) || 1 : 1;
    const value = cell.getValue();
    if (value instanceof Date && !cell.getFormula()) {
      const start = new Date(value.getFullYear(), value.getMonth() - (value.getDate() >= day ? 0 : 1), day);
      cell.setValue(start);
    }
    cell.setNumberFormat(format);
  }
  if (calc) trackerGetRange_(calc, 'AJ2:AJ').setNumberFormat(format);
}
