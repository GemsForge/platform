/**
 * GemsForge Budget Dashboard v1.9.0 · Sample data and clearing
 * Part of the BudgetTracker project. All .gs files share one global scope.
 */
// ---------- Sample data ------------------------------------------------------
function loadSampleData() {
  const ss = trackerSheetWorkbook_();
  requireTrackerLayout_(ss);
  const ui = SpreadsheetApp.getUi();
  const ok = ui.alert('Load sample data?', 'This replaces entries on Accounts, Services and Transactions and restores sample targets for the default budget categories.', ui.ButtonSet.OK_CANCEL);
  if (ok !== ui.Button.OK) return;
  trackerBusy_(ss, 'Loading sample data…');
  withTrackerWriteLock_(() => {
    requireTrackerLayout_(ss);
    clearData_(ss);
    loadSampleData_(ss);
  });
  trackerDone_(ss, 'Sample data loaded.');
}

function loadSampleData_(ss) {
  // Fictional household ("Alex") for demos and screenshots. No real client data.
  const today = new Date();
  const d = (y, m, day) => new Date(y, m - 1, day);
  const daysAgo = n => new Date(today.getFullYear(), today.getMonth(), today.getDate() - n);

  // Budget targets for the default categories (column D with the padding column)
  const targets = { '🏠 Home': 1900, '⚡ Utilities': 300, '🛒 Groceries': 600, '🍽️ Dining': 250, '🛞 Auto': 350,
    '🏥 Medical': 120, '💪 Health & Wellness': 60, '💳 Finance': 650, '🛍️ Shopping': 150, '📱 Subscription': 60, '🎉 Leisure': 150, '🎁 Giving': 100,
    '💼 Paycheck': 5200, '💵 Side Income': 400, '🔁 Transfer': 0 };
  const bud = ss.getSheetByName(S.budget);
  const cats = trackerGetRange_(bud, TABLE_START, 1, bud.getLastRow() - TABLE_HEADER, 1).getValues();
  cats.forEach((r, i) => { if (r[0] in targets) trackerGetRange_(bud, i + TABLE_START, 3).setValue(targets[r[0]]); });

  // Accounts: B..K (Institution, Nickname, Type, Last 4, Balance, As Of, Website, Login Link, Notes, Override)
  const accounts = [
    ['Chase', 'Chase Checking', 'Checking', '4821', 3640.25, daysAgo(0), 'chase.com', 'https://www.chase.com', '', ''],
    ['Ally Bank', 'Ally Savings', 'Savings', '7310', 9800, daysAgo(3), 'ally.com', 'https://www.ally.com', 'Emergency fund', ''],
    ['Capital One', 'Quicksilver Card', 'Credit Card', '0094', 1120.40, daysAgo(1), 'capitalone.com', 'https://www.capitalone.com', '', ''],
    ['Vanguard', 'Roth IRA', 'Retirement (IRA / 401k)', '5562', 18450, daysAgo(9), 'vanguard.com', 'https://investor.vanguard.com', '', ''],
    ['Fidelity', 'Brokerage', 'Brokerage', '2208', 6200, daysAgo(9), 'fidelity.com', 'https://www.fidelity.com', '', ''],
    ['Honda Financial', 'Civic Loan', 'Auto Loan', '6617', 11300, daysAgo(40), 'hondafinancialservices.com', 'https://www.hondafinancialservices.com', '', '']
  ];
  const accountSheet = ss.getSheetByName(S.acct);
  trackerGetRange_(accountSheet, trackerTableStart_(accountSheet), 2, accounts.length, 10).setValues(accounts);

  // Services: B..N (Service, Category, Amount, Due Day, Occurrence, Status, Pay From, Since,
  //                 Website, Login Link, Address, Notes, Override)
  const services = [
    ['Apartment Rent', '🏠 Home', 1850, 1, 'Monthly', STATUS.active, 'Chase Checking', d(2025, 6, 1), 'apartments.com', 'https://www.apartments.com', 'Current Address', '', ''],
    ['Duke Energy', '⚡ Utilities', 140, 12, 'Monthly', STATUS.active, 'Chase Checking', d(2025, 6, 12), 'duke-energy.com', 'https://www.duke-energy.com', 'Current Address', '', ''],
    ['Xfinity Internet', '⚡ Utilities', 80, 18, 'Monthly', STATUS.active, 'Quicksilver Card', d(2025, 6, 18), 'xfinity.com', 'https://www.xfinity.com', 'Current Address', '', ''],
    ['Verizon Wireless', '⚡ Utilities', 75, 22, 'Monthly', STATUS.active, 'Quicksilver Card', d(2024, 3, 22), 'verizon.com', 'https://www.verizon.com', 'Current Address', '', ''],
    ['Honda Car Payment', '💳 Finance', 385, 10, 'Monthly', STATUS.active, 'Chase Checking', d(2024, 8, 10), 'hondafinancialservices.com', 'https://www.hondafinancialservices.com', 'Current Address', '', ''],
    ['Capital One Payment', '💳 Finance', 250, 25, 'Monthly', STATUS.active, 'Chase Checking', d(2023, 5, 25), 'capitalone.com', 'https://www.capitalone.com', 'Current Address', '', ''],
    ['State Farm Auto', '🛞 Auto', 132, 15, 'Monthly', STATUS.active, 'Chase Checking', d(2024, 8, 15), 'statefarm.com', 'https://www.statefarm.com', 'Current Address', '', ''],
    ['Netflix', '📱 Subscription', 15.49, 7, 'Monthly', STATUS.active, 'Quicksilver Card', d(2022, 1, 7), 'netflix.com', 'https://www.netflix.com/login', 'Current Address', '', ''],
    ['Spotify', '📱 Subscription', 11.99, 3, 'Monthly', STATUS.active, 'Quicksilver Card', d(2021, 9, 3), 'spotify.com', 'https://accounts.spotify.com', 'Current Address', '', ''],
    ['Amazon Prime', '📱 Subscription', 139, '', 'Annual', STATUS.active, 'Quicksilver Card', d(2026, 2, 10), 'amazon.com', 'https://www.amazon.com/prime', 'Current Address', '', ''],
    ['Planet Fitness', '💪 Health & Wellness', 24.99, 17, 'Monthly', STATUS.expiring, 'Quicksilver Card', d(2025, 1, 17), 'planetfitness.com', 'https://www.planetfitness.com', 'Current Address', 'Cancel after January', ''],
    ['Groceries', '🛒 Groceries', 600, '', 'Monthly', STATUS.active, 'Quicksilver Card', '', '', '', 'Current Address', 'Planned monthly amount', ''],
    ['Gas', '🛞 Auto', 180, '', 'Monthly', STATUS.active, 'Quicksilver Card', '', '', '', 'Current Address', 'Planned monthly amount', ''],
    ['Dining out', '🍽️ Dining', 200, '', 'Monthly', STATUS.active, 'Quicksilver Card', '', '', '', 'Current Address', 'Planned monthly amount', ''],
    ['Hulu', '📱 Subscription', 9.99, 20, 'Monthly', STATUS.closed, 'Quicksilver Card', d(2023, 4, 20), 'hulu.com', 'https://www.hulu.com', 'Current Address', 'Cancelled', '']
  ];
  trackerGetRange_(ss.getSheetByName(S.svc), TABLE_START, 2, services.length, 13).setValues(services);

  // Transactions: A..G (Date, Description, Category, Account, Amount, Service, Notes)
  const y = today.getFullYear(), m = today.getMonth();
  const day = n => new Date(y, m, 1 + n);
  const rows = [
    [day(0), 'Paycheck', '💼 Paycheck', 'Chase Checking', 2600, '', ''],
    [day(14), 'Paycheck', '💼 Paycheck', 'Chase Checking', 2600, '', ''],
    [day(0), 'Rent', '🏠 Home', 'Chase Checking', 1850, 'Apartment Rent', ''],
    [day(1), 'Transfer to savings', '🔁 Transfer', 'Chase Checking', 400, '', ''],
    [day(2), "Trader Joe's", '🛒 Groceries', 'Quicksilver Card', 118.40, '', ''],
    [day(2), 'Spotify', '📱 Subscription', 'Quicksilver Card', 11.99, 'Spotify', ''],
    [day(4), 'Coffee shop', '🍽️ Dining', 'Quicksilver Card', 6.50, '', ''],
    [day(6), 'Netflix', '📱 Subscription', 'Quicksilver Card', 15.49, 'Netflix', ''],
    [day(7), 'Shell gas', '🛞 Auto', 'Quicksilver Card', 46.20, '', ''],
    [day(9), 'Costco', '🛒 Groceries', 'Quicksilver Card', 164.75, '', ''],
    [day(9), 'Honda payment', '💳 Finance', 'Chase Checking', 385, 'Honda Car Payment', ''],
    [day(10), 'Pharmacy', '🏥 Medical', 'Quicksilver Card', 22, '', ''],
    [day(11), 'Duke Energy', '⚡ Utilities', 'Chase Checking', 140, 'Duke Energy', ''],
    [day(12), 'Chipotle', '🍽️ Dining', 'Quicksilver Card', 14.85, '', ''],
    [day(13), 'Movie night', '🎉 Leisure', 'Quicksilver Card', 32, '', ''],
    [day(14), 'State Farm', '🛞 Auto', 'Chase Checking', 132, 'State Farm Auto', ''],
    [day(15), 'Food bank donation', '🎁 Giving', 'Chase Checking', 50, '', ''],
    [day(16), 'Planet Fitness', '💪 Health & Wellness', 'Quicksilver Card', 24.99, 'Planet Fitness', ''],
    [day(17), 'Xfinity', '⚡ Utilities', 'Quicksilver Card', 80, 'Xfinity Internet', ''],
    [day(18), 'Freelance design job', '💵 Side Income', 'Chase Checking', 350, '', '']
  ];
  // Five prior months so the trend charts have history
  for (let k = 1; k <= 5; k++) {
    const pm = n => new Date(y, m - k, 1 + n);
    rows.push(
      [pm(0), 'Paycheck', '💼 Paycheck', 'Chase Checking', 2600, '', 'Sample'],
      [pm(14), 'Paycheck', '💼 Paycheck', 'Chase Checking', 2600, '', 'Sample'],
      [pm(0), 'Rent', '🏠 Home', 'Chase Checking', 1850, 'Apartment Rent', 'Sample'],
      [pm(6), 'Groceries', '🛒 Groceries', 'Quicksilver Card', 480 + k * 12, '', 'Sample'],
      [pm(9), 'Utilities', '⚡ Utilities', 'Chase Checking', 280 + k * 6, '', 'Sample'],
      [pm(12), 'Dining out', '🍽️ Dining', 'Quicksilver Card', 170 - k * 8, '', 'Sample']
    );
  }
  const transactionSheet = ss.getSheetByName(S.tx);
  trackerGetRange_(transactionSheet, trackerTableStart_(transactionSheet), 1, rows.length, 7).setValues(rows);
}

// ---------- Clearing ---------------------------------------------------------
function clearAllData() {
  const ss = trackerSheetWorkbook_();
  requireTrackerLayout_(ss);
  const ui = SpreadsheetApp.getUi();
  const answer = ui.prompt('Clear all data? (for a fresh copy of the template)',
    'Use this only on a newly copied template to remove the sample entries.\n\n' +
    'It deletes every entry on Accounts, Services and Transactions. Budget categories, targets and Settings stay. ' +
    'Recover with File > Version history if needed.\n\nType CLEAR to confirm.',
    ui.ButtonSet.OK_CANCEL);
  if (answer.getSelectedButton() !== ui.Button.OK) return;
  if (answer.getResponseText().trim() !== 'CLEAR') {
    ui.alert('Nothing was cleared', 'Type CLEAR in capital letters to confirm.', ui.ButtonSet.OK);
    return;
  }
  trackerBusy_(ss, 'Clearing data…');
  withTrackerWriteLock_(() => {
    requireTrackerLayout_(ss);
    clearData_(ss);
  });
  trackerDone_(ss, 'All data cleared.');
  showTrackerSetup();
}

/** Clears only input columns, so calculated columns and dropdowns survive. */
function clearData_(ss) {
  const clear = (name, a1) => {
    const sh = ss.getSheetByName(name);
    trackerGetRange_(sh, a1 + sh.getMaxRows()).clearContent();
  };
  clear(S.acct, 'B12:K');
  clear(S.acct, 'P12:R');
  clear(S.svc, 'B12:N');
  clear(S.svc, 'S12:T');
  clear(S.tx, 'A12:G');
}
