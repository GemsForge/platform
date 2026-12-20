/**
 * GemsForge Budget Dashboard v1.9.0 · Hover notes
 * Part of the BudgetTracker project. All .gs files share one global scope.
 */
// ---------- How to use (hover notes) ----------------------------------------
/**
 * HOW TO USE notes. Every header, tile and section gets a hover note.
 * The first table header holds the tab guide; every other header explains its own column.
 * addHowToNotes_ runs at the end of every setup/rebuild, so the notes always come back.
 */
const CALC = '\n\nƒ CALCULATED: fills itself in. Leave these cells empty.';
const AUTO = '\n\nFills itself in. Nothing to type here.';

function howToStart_(ss) {
  const step6 = trackerSpendMode_(ss) === 'Transactions'
    ? 'From then on, log money in and out with ' + menuPath_(MENU.open) + ' and choose Add transaction.'
    : 'Add everyday costs like groceries and gas as bills on the Services tab. Record a payment with ' + menuPath_(MENU.open) + ' and choose Mark a bill paid.';
  return '👋 START HERE. Hover any cell with a small triangle in its corner to read its note.\n\n' +
    'Everything you see right now is SAMPLE DATA so you can see how the dashboard works. None of it is yours.\n\n' +
    'YOUR FIRST 15 MINUTES\n' +
    '1. Choose ' + menuPath_(MENU.clear) + '. This clears accounts, services and transactions, then opens the data entry window.\n' +
    '2. Settings tab: type your name in B5.\n' +
    '3. Open ' + menuPath_(MENU.open) + ' and choose Add account to enter your accounts and their balances.\n' +
    '4. Use Service or bill to enter your recurring bills and subscriptions.\n' +
    '5. Use Budget target to replace the sample monthly amounts with your own.\n' +
    '6. ' + step6 + '\n' +
    '7. Export a printable summary for the selected month with ' + menuPath_(MENU.pdf) + '. Download the PDF, then choose Booklet printing for a folded copy.\n\n' +
    'Never type on the Dashboard. It fills itself in from the other tabs.\n' +
    'Want the samples back to look at? ' + menuPath_(MENU.sample) + '.\n' +
    'Lost? ' + menuPath_(MENU.howTo) + ' shows this again.';
}

/** [tab, cell, note] */
const TRACKER_HELP_NOTES = () => [
  // ---------------- Transactions ----------------
  ['tx', 'A11',
    '📒 TRANSACTIONS TAB: every dollar in or out, one row each.\n\n' +
    'EASIEST: ' + menuPath_(MENU.open) + ', then choose Add transaction.\n' +
    'OR type on the next empty row. Hover each column header for what to type.\n\n' +
    'How often? Once a week is plenty: open your bank app and copy in the new items.\n' +
    'Fix a mistake by editing the row. Delete a row by right-clicking its row number ▸ Delete row.\n\n' +
    '───────────\nDATE (this column)\nThe day the money moved, e.g. 11/22/2026.'],
  ['tx', 'B11', 'DESCRIPTION\nAnything that helps you remember, e.g. "Trader Joe\'s" or "November paycheck".'],
  ['tx', 'C11', 'CATEGORY\nPick from the dropdown. This decides whether the row counts as income, spending or a transfer.\n\nNeed a new category? Add it on the Budget tab first, then it appears here.'],
  ['tx', 'D11', 'ACCOUNT\nPick which account the money came out of or went into. The list comes from the Accounts tab.'],
  ['tx', 'E11', "AMOUNT\nUse positive amounts for regular entries. Use a negative amount for a refund in its original expense category."],
  ['tx', 'F11', 'SERVICE (optional)\nIf this payment was a bill or subscription, pick it from the dropdown to link it to the Services tab. Otherwise leave it blank.'],
  ['tx', 'G11', 'NOTES (optional)\nAnything extra, e.g. "split with roommate".'],
  ['tx', 'H11', 'KIND\nIncome, Expense or Transfer, looked up from the Category.' + CALC],

  // ---------------- Accounts ----------------
  ['acct', 'A11',
    '🏦 ACCOUNTS TAB: everything you own or owe, one row each (checking, savings, cards, loans, retirement, taxes owed).\n\n' +
    'Add an account: type on the next empty row. Hover each column header for what to type.\n' +
    'Update balances about once a month; the Dashboard flags any older than Settings C7.\n' +
    'Closed an account? Delete its row, or set its balance to 0.\n\n' +
    '───────────\nLOGO (this column)\nThe logo appears by itself from the Website column.' + CALC],
  ['acct', 'B11', 'INSTITUTION\nThe bank or company, e.g. Chase, Ally, Fidelity, IRS.'],
  ['acct', 'C11', 'ACCOUNT NICKNAME\nA short name you\'ll recognize, e.g. "Chase Checking".\nMust be UNIQUE: duplicates turn red, and the Dashboard and Transactions use it to find the account.'],
  ['acct', 'D11', 'TYPE\nPick from the dropdown. This decides which Dashboard tile it counts toward.\nCredit cards, loans and taxes are treated as debt automatically.'],
  ['acct', 'E11', 'LAST 4 (optional)\nLast 4 digits of the account number, to tell similar accounts apart.\nNever type the full account number here.'],
  ['acct', 'F11', 'BALANCE\nToday\'s balance from your bank app or statement.\nAlways POSITIVE, even for debts (a card with $500 owed = 500).'],
  ['acct', 'G11', 'AS OF\nThe date you checked the balance. Turns orange when it\'s older than Settings C7 days, reminding you to update it.'],
  ['acct', 'H11', 'WEBSITE\nThe company\'s web address, e.g. chase.com. This is what pulls in the logo.'],
  ['acct', 'I11', 'LOGIN LINK (optional)\nThe full sign-in page address, so you can get there in one click.'],
  ['acct', 'J11', 'NOTES (optional)\nAnything extra, e.g. "Emergency fund" or "0% APR until June".'],
  ['acct', 'K11', 'LOGO OVERRIDE URL (optional)\nOnly if the automatic logo is wrong or blurry: paste a link to any image online and it will be used instead.'],
  ['acct', 'L11', 'CLASS\nAsset (you own it) or Liability (you owe it), looked up from the Type.' + CALC],
  ['acct', 'M11', 'GROUP\nCash, Investments, Retirement, Debt or Tax, looked up from the Type. Decides which Dashboard tile it feeds.' + CALC],
  ['acct', 'N11', 'SIGNED BALANCE\nThe balance with debts turned negative, so Net Worth adds up correctly.' + CALC],
  ['acct', 'O11', 'LOGO URL\nThe image link the Logo column uses, built from Website (or Logo Override URL).' + CALC],

  // ---------------- Services ----------------
  ['svc', 'A11',
    '🧾 SERVICES TAB: your bills and subscriptions, one row each (rent, utilities, phone, insurance, streaming…).\n\n' +
    'Add a bill: type on the next empty row. Hover each column header for what to type.\n' +
    'Cancelled something? Set Status to 🚫 Closed instead of deleting the row, so you keep the history.\n' +
    'Price went up? Just change the Amount.\n\n' +
    '───────────\nLOGO (this column)\nThe logo appears by itself from the Website column.' + CALC],
  ['svc', 'B11', 'SERVICE\nThe bill\'s name, e.g. "Netflix" or "Geico – Auto".\nMust be UNIQUE (duplicates turn red). Two bills from one company? Add a dash, like "Geico – Renters".'],
  ['svc', 'C11', 'CATEGORY\nPick from the dropdown (comes from the Budget tab).'],
  ['svc', 'D11', 'AMOUNT\nWhat ONE payment costs, e.g. 15.49 for a monthly subscription or 120 for a yearly one.'],
  ['svc', 'E11', 'DUE DAY (monthly bills)\nThe day of the month it\'s due, 1–31. If the month is shorter, the last day is used.\nLeave blank for weekly, quarterly or yearly bills and fill in Since / Anchor Date instead.'],
  ['svc', 'F11', 'OCCURRENCE\nHow often it\'s charged: Weekly, Bi-weekly, Monthly, Quarterly, Semi-annual, Annual or One-time.'],
  ['svc', 'G11', 'STATUS\n✅ Active: counts everywhere.\n⌛️ Expiring: still active, ending soon (shown orange).\n⏸️ Paused: left out of totals and upcoming bills.\n🚫 Closed: cancelled. Greyed out and left out of everything.'],
  ['svc', 'H11', 'PAY FROM\nWhich account pays this bill. The list comes from the Accounts tab.'],
  ['svc', 'I11', 'SINCE / ANCHOR DATE\nFor weekly, bi-weekly, quarterly, semi-annual, annual and one-time bills: the date of ANY past payment (or the due date for one-time). The sheet counts forward from it.\nOptional for monthly bills that have a Due Day.'],
  ['svc', 'J11', 'WEBSITE\nThe company\'s web address, e.g. netflix.com. This is what pulls in the logo.'],
  ['svc', 'K11', 'LOGIN LINK (optional)\nThe page where you pay. Becomes the "Pay ↗" button on the Dashboard.'],
  ['svc', 'L11', 'ASSOCIATED ADDRESS (optional)\nWhich home the bill belongs to, if you have more than one. Edit the choices on the Settings tab.'],
  ['svc', 'M11', 'NOTES (optional)\nAnything extra, e.g. "price goes up in March".'],
  ['svc', 'N11', 'LOGO OVERRIDE URL (optional)\nOnly if the automatic logo is wrong or blurry: paste a link to any image online.'],
  ['svc', 'O11', 'MONTHLY EQUIV.\nWhat this bill costs per month, e.g. a $120 yearly bill = $10. Feeds "Fixed bills / month" on the Dashboard.' + CALC],
  ['svc', 'P11', 'NEXT DUE\nThe next date this bill is due, worked out from Due Day or Since / Anchor Date and the Occurrence.' + CALC],
  ['svc', 'Q11', 'DAYS LEFT\nDays until Next Due. Orange = within 7 days, red = within 3.' + CALC],
  ['svc', 'R11', 'LOGO URL\nThe image link the Logo column uses.' + CALC],

  // ---------------- Budget ----------------
  ['budget', 'A11',
    '🎯 BUDGET TAB: how much you plan to spend or earn per category each month.\n\n' +
    'The only column you normally edit is Monthly Budget.\n' +
    'Add a category: type it on the next empty row, pick its Kind, and enter a budget. It then appears in every Category dropdown.\n' +
    'Rename a category: also fix old Transactions that used the old name, or they stop counting.\n\n' +
    '───────────\nCATEGORY (this column)\nThe category name. Emojis are welcome, e.g. "🛒 Groceries".'],
  ['budget', 'B11', 'KIND\nExpense: money going out.\nIncome: money coming in.\nTransfer: moving money between your own accounts (e.g. card payment, savings). Never counts as spending.'],
  ['budget', 'C11', 'MONTHLY BUDGET\nHow much you plan to spend (or expect to earn) in this category each month.\nNot sure? Use last month\'s Actual as a starting point.'],
  ['budget', 'D11', 'ACTUAL\nTotal of this month\'s Transactions in this category (uses the Dashboard\'s viewing month).' + CALC],
  ['budget', 'E11', 'LEFT / OVER\nExpenses: budget minus spent (negative = over budget).\nIncome: earned minus expected.' + CALC],
  ['budget', 'F11', '% USED\nActual ÷ Monthly Budget. Yellow from 75%, red at 85% or above.' + CALC],
  ['budget', 'G11', 'PROGRESS\nA visual bar: each ▰ block is 10%.' + CALC],

];

function addHowToNotes_(ss) {
  TRACKER_HELP_NOTES().forEach(([tab, a1, text]) => {
    const sh = ss.getSheetByName(S[tab]);
    if (sh) trackerGetRange_(sh, a1).setNote(text);
  });
  addTrackerSettingsNotes_(ss);
}

/** Opens MENU.howTo from MENU_NAME. */
function showHowTo() {
  const ss = trackerSheetWorkbook_();
  trackerBusy_(ss, 'Opening the guide…');
  const text = howToStart_(ss);
  addHowToNotes_(ss);
  const dash = ss.getSheetByName(S.dash);
  if (dash) trackerGetRange_(dash, 'B2').setNote(text);
  const html = HtmlService.createHtmlOutput(trackerDialogHtml_(ss,
    '<pre>' + escapeTrackerHtml_(text) + '</pre><p style="margin-top:16px"><button onclick="google.script.host.close()">Got it</button></p>'
  )).setWidth(460).setHeight(420);
  trackerDone_(ss, 'Guide ready.');
  SpreadsheetApp.getUi().showModalDialog(html, 'How to use this template');
}
