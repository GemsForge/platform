/**
 * GemsForge Budget Dashboard v1.9.0 · Tabs
 * Part of the BudgetTracker project. All .gs files share one global scope.
 */
// ---------- Budget -----------------------------------------------------------
function buildBudget_(ss, opts) {
  const sh = resetSheet_(ss, S.budget, C.gold, opts.wipe);
  const monthTx = `Transactions!A12:A, ">="&MonthStart, Transactions!A12:A, "<="&CycleEnd`;
  buildTable_(sh, [
    { h: 'Category', w: 190 },
    { h: 'Kind', w: 100 },
    { h: 'Monthly Budget', w: 130, fmt: FMT.money, align: 'right' },
    { h: 'Actual', w: 130, fmt: FMT.money, align: 'right',
      f: `={"Actual (month)"; MAP(A12:A, LAMBDA(cat, IF(cat="", "", ` +
         `SUMIFS(Transactions!E12:E, Transactions!C12:C, cat, ${monthTx}))))}` },
    { h: 'Left / Over', w: 120, fmt: FMT.money, align: 'right',
      f: `={"Left / Over"; ARRAYFORMULA(IF((A12:A="")+(B12:B="Transfer"), "", ` +
         `IF(B12:B="Income", D12:D-C12:C, C12:C-D12:D)))}` },
    { h: '% Used', w: 80, fmt: FMT.pct, align: 'right',
      f: `={"% Used"; ARRAYFORMULA(IF((A12:A="")+(B12:B="Transfer")+(C12:C=0), "", D12:D/C12:C))}` },
    { h: 'Progress', w: 130,
      f: `={"Progress"; MAP(F12:F, LAMBDA(pct, IF(pct="", "", ` +
         `LET(filled, MIN(10, MAX(0, ROUND(pct*10))), REPT("▰", filled) & REPT("▱", 10-filled)))))}` }
  ], 28);
  if (opts.wipe) trackerGetRange_(sh, TABLE_START, 1, BUDGET_CATEGORIES.length, 3).setValues(BUDGET_CATEGORIES);

  const pctRange = trackerGetRange_(sh, 'F12:G');
  const pctBackground = trackerGetRange_(sh, 'F12:F');
  const budgetUsedCard = trackerGetRange_(sh, 'C8:D9');
  sh.setConditionalFormatRules([
    cfFormula_('=AND(ISNUMBER($F12), $B12="Expense", $F12>=0.85)', pctBackground, { bg: C.redBg, color: C.red, bold: true }),
    cfFormula_('=AND(ISNUMBER($F12), $B12="Expense", $F12>=0.75, $F12<0.85)', pctBackground, { bg: C.amberBg, color: C.amber, bold: true }),
    cfFormula_('=AND(ISNUMBER($C$8), $C$8>=0.85)', budgetUsedCard, { bg: C.redBg, color: C.red, bold: true }),
    cfFormula_('=AND(ISNUMBER($C$8), $C$8>=0.75, $C$8<0.85)', budgetUsedCard, { bg: C.amberBg, color: C.amber, bold: true }),
    cfFormula_('=AND(ISNUMBER($F12), $B12="Expense", $F12>1)', pctRange, { color: C.red, bold: true }),
    cfFormula_('=AND(ISNUMBER($F12), $B12="Income", $F12>=1)', pctRange, { color: C.green, bold: true }),
    cfFormula_('=ISNUMBER($F12)', pctRange, { color: C.teal })
  ]);
}

// ---------- Accounts ---------------------------------------------------------
function buildAccounts_(ss, opts) {
  const sh = resetSheet_(ss, S.acct, C.teal, opts.wipe);
  // Older builds put the generated account-type summary where debt details now live.
  ['Q', 'U'].forEach(col => {
    const oldHeading = trackerGetRange_(sh, col + '3');
    const oldBreakdown = trackerGetRange_(sh, col + '4');
    if (oldHeading.getValue() === 'Accounts by type' && oldBreakdown.getFormula().includes('count(Col1)')) {
      oldBreakdown.clearContent();
      oldHeading.clearContent();
    }
  });
  buildTable_(sh, [
    { h: 'Logo', w: 48, align: 'center', f: logoImageFormula_('O') },  // A
    { h: 'Institution', w: 150 },                                       // B
    { h: 'Account Nickname', w: 160 },                                  // C (unique)
    { h: 'Type', w: 170 },                                              // D
    { h: 'Last 4', w: 60, fmt: '@', align: 'center' },                  // E
    { h: 'Balance', w: 120, fmt: FMT.money, align: 'right' },           // F
    { h: 'As Of', w: 110, fmt: FMT.date },                              // G
    { h: 'Website', w: 150 },                                           // H
    { h: 'Login Link', w: 200 },                                        // I
    { h: 'Notes', w: 180 },                                             // J
    { h: 'Logo Override URL', w: 160 },                                 // K
    { h: 'Class', w: 80,                                                // L
      f: `={"Class"; ARRAYFORMULA(IF(D12:D="", "", IFERROR(VLOOKUP(D12:D, AccountTypes, 2, FALSE), "Asset")))}` },
    { h: 'Group', w: 100,                                               // M
      f: `={"Group"; ARRAYFORMULA(IF(D12:D="", "", IFERROR(VLOOKUP(D12:D, AccountTypes, 3, FALSE), "Other")))}` },
    { h: 'Signed Balance', w: 120, fmt: FMT.money, align: 'right',      // N
      f: `={"Signed Balance"; ARRAYFORMULA(IF(C12:C="", "", IF(L12:L="Liability", -ABS(F12:F), F12:F+0)))}` },
    { h: 'Logo URL', w: 140, f: logoUrlFormula_('B', 'H', 'I', 'K') },  // O
    { h: 'APR', w: 125, fmt: '0.00%', align: 'right' },                // P
    { h: 'Statement interest', w: 165, fmt: FMT.money, align: 'right' }, // Q
    { h: 'Starting debt balance', w: 170, fmt: FMT.money, align: 'right' } // R
  ], 36);
  sh.setColumnWidth(19 + trackerColumnOffset_(sh), 18);
  trackerGetRange_(sh, 'C11').setNote('Keep nicknames unique, because the dashboard looks logos up by nickname.');
  trackerGetRange_(sh, 'P11').setNote('Enter the lender’s annual percentage rate with a percent sign, for example 18.99%.');
  trackerGetRange_(sh, 'Q11').setNote('Interest charged on the latest statement. This is a reference amount. Record actual interest and fees through the loan payment entry.');
  trackerGetRange_(sh, 'R11').setNote('Amount owed when you began tracking payoff progress. Keep this fixed as the current balance changes.');

  const all = trackerGetRange_(sh, 'A12:R');
  sh.setConditionalFormatRules([
    cfFormula_('=AND($C12<>"", COUNTIF($C$12:$C, $C12)>1)', trackerGetRange_(sh, 'C12:C'), { bg: C.redBg, color: C.red }),
    cfFormula_('=AND(ISNUMBER($G12), TODAY()-$G12>INDIRECT("Settings!B7"))', trackerGetRange_(sh, 'G12:G'), { bg: C.amberBg, color: C.amber }),
    cfFormula_('=$L12="Liability"', trackerGetRange_(sh, 'F12:F'), { color: C.red })
  ]);
  all.setFontFamily(FONT);
}

// ---------- Services ---------------------------------------------------------
function buildServices_(ss, opts) {
  const sh = resetSheet_(ss, S.svc, C.navy, opts.wipe);
  // Next Due: monthly bills use Due Day; other cadences step forward from the anchor date.
  const nextDue =
    `={"Next Due"; MAP(B12:B, E12:E, F12:F, G12:G, I12:I, LAMBDA(svc, dueDay, occ, status, since, ` +
    `IF(OR(svc="", status="${STATUS.closed}"), "", ` +
    `IF(occ="One-time", IF(since="", "", since), ` +
    `LET(tday, TODAY(), ` +
    `unitType, IFERROR(VLOOKUP(occ, Occurrences, 3, FALSE), "M"), ` +
    `stepN, IFERROR(VLOOKUP(occ, Occurrences, 4, FALSE), 1), ` +
    `IF(unitType="D", ` +
      `IF(since="", "", since + stepN*MAX(0, CEILING((tday-since)/stepN))), ` +
      `IF(AND(stepN=1, dueDay<>""), ` +
        `LET(cand, DATE(YEAR(tday), MONTH(tday), MIN(dueDay, DAY(EOMONTH(tday, 0)))), ` +
          `IF(cand>=tday, cand, DATE(YEAR(EDATE(tday, 1)), MONTH(EDATE(tday, 1)), MIN(dueDay, DAY(EOMONTH(tday, 1)))))), ` +
        `IF(since="", "", ` +
          `LET(mdiff, MAX(0, (YEAR(tday)-YEAR(since))*12 + MONTH(tday)-MONTH(since)), ` +
            `nMonths, CEILING(mdiff/stepN)*stepN, ` +
            `cand2, EDATE(since, nMonths), ` +
            `IF(cand2>=tday, cand2, EDATE(since, nMonths+stepN)))))))))))}`;

  buildTable_(sh, [
    { h: 'Logo', w: 48, align: 'center', f: logoImageFormula_('R') },  // A
    { h: 'Service', w: 190 },                                           // B (unique)
    { h: 'Category', w: 140 },                                          // C
    { h: 'Amount', w: 100, fmt: FMT.money, align: 'right' },            // D
    { h: 'Due Day', w: 70, fmt: '0', align: 'center' },                 // E
    { h: 'Occurrence', w: 100 },                                        // F
    { h: 'Status', w: 110 },                                            // G
    { h: 'Pay From', w: 150 },                                          // H
    { h: 'Since Date', w: 120, fmt: FMT.date },                        // I
    { h: 'Website', w: 150 },                                           // J
    { h: 'Login Link', w: 200 },                                        // K
    { h: 'Associated Address', w: 140 },                                // L
    { h: 'Notes', w: 180 },                                             // M
    { h: 'Logo Override URL', w: 160 },                                 // N
    { h: 'Monthly Equiv.', w: 110, fmt: FMT.money, align: 'right',      // O
      f: `={"Monthly Equiv."; ARRAYFORMULA(IF(B12:B="", "", IFERROR(D12:D*VLOOKUP(F12:F, Occurrences, 2, FALSE), 0)))}` },
    { h: 'Next Due', w: 120, fmt: FMT.dueDate, f: nextDue },            // P
    { h: 'Days Left', w: 90, fmt: FMT.days, align: 'center',            // Q
      f: `={"Days Left"; ARRAYFORMULA(IF(P12:P="", "", P12:P-TODAY()))}` },
    { h: 'Logo URL', w: 140, f: logoUrlFormula_('B', 'J', 'K', 'N') }   // R
  ], 36);
  trackerGetRange_(sh, 'E11').setNote('Day of the month the bill is due (Monthly bills).');
  trackerGetRange_(sh, 'I11').setNote('Start date. Weekly, quarterly and annual bills count forward from this date.');
  trackerGetRange_(sh, 'B11').setNote('Keep service names unique (e.g. "Geico – Auto", "Geico – Renters").');

  sh.setConditionalFormatRules([
    cfFormula_(`=$G12="${STATUS.closed}"`, trackerGetRange_(sh, 'A12:R'), { color: C.grey, strike: true }),
    cfFormula_(`=$G12="${STATUS.expiring}"`, trackerGetRange_(sh, 'G12:G'), { bg: C.amberBg, color: C.amber }),
    cfFormula_('=AND(ISNUMBER($Q12), $Q12<=3)', trackerGetRange_(sh, 'Q12:Q'), { bg: C.redBg, color: C.red, bold: true }),
    cfFormula_('=AND(ISNUMBER($Q12), $Q12<=7)', trackerGetRange_(sh, 'Q12:Q'), { bg: C.amberBg, color: C.amber }),
    cfFormula_('=AND($B12<>"", COUNTIF($B$12:$B, $B12)>1)', trackerGetRange_(sh, 'B12:B'), { bg: C.redBg, color: C.red })
  ]);
}

// ---------- Transactions -----------------------------------------------------
function buildTransactions_(ss, opts) {
  const sh = resetSheet_(ss, S.tx, C.green, opts.wipe);
  buildTable_(sh, [
    { h: 'Date', w: 110, fmt: FMT.date },
    { h: 'Description', w: 220 },
    { h: 'Category', w: 150 },
    { h: 'Account', w: 160 },
    { h: 'Amount', w: 110, fmt: FMT.money, align: 'right' },
    { h: 'Service (optional)', w: 180 },
    { h: 'Notes', w: 200 },
    { h: 'Kind', w: 90,
      f: `={"Kind"; ARRAYFORMULA(IF(C12:C="", "", IFERROR(VLOOKUP(C12:C, Budget!A12:B, 2, FALSE), "Expense")))}` }
  ], 26);
  trackerGetRange_(sh, 'E11').setNote('Enter a positive amount for a regular entry. A refund is negative in the original expense category.');
  const optionalMode = '=LEFT($A$2,8)="Optional"';
  sh.setConditionalFormatRules([
    cfFormula_(optionalMode, trackerGetRange_(sh, 'A1:H2'), { bg: '#4F596B', color: '#F7FAFC' }),
    cfFormula_(optionalMode, trackerGetRange_(sh, 'A3:H5'), { bg: '#EFF2F7', color: '#5C697D' }),
    cfFormula_('=$H12="Income"', trackerGetRange_(sh, 'E12:E'), { color: C.green, bold: true })
  ]);
}

// ---------- Calc (hidden chart data) -----------------------------------------
function buildCalc_(ss) {
  configureTrackerCycle_(ss);
  const sh = resetSheet_(ss, S.calc, C.grey, true);
  trackerGetRange_(sh, 'A1:D1').setValues([['Month', 'Income', 'Expenses', 'Start']]);
  for (let i = 0; i < 6; i++) {
    const row = i + 2;
    const sum = kind => `=SUMIFS(Transactions!E12:E, Transactions!H12:H, "${kind}", ` +
      `Transactions!A12:A, ">="&D${row}, Transactions!A12:A, "<"&EDATE(D${row}, 1))`;
    setTrackerFormula_(trackerGetRange_(sh, row, 4), `=EDATE(MonthStart, ${i - 5})`);
    setTrackerFormula_(trackerGetRange_(sh, row, 1), `=IF(CycleDay=1, TEXT(D${row}, "mmm yy"), TEXT(D${row}, "mmm d"))`);
    setTrackerFormula_(trackerGetRange_(sh, row, 2), sum('Income'));
    setTrackerFormula_(trackerGetRange_(sh, row, 3), sum('Expense'));
  }
  trackerGetRange_(sh, 'E1:F1').setValues([['Category', 'Spent']]);
  setTrackerFormula_(trackerGetRange_(sh, 'E2'), 
    '=IFERROR(SORT(FILTER({Budget!A12:A, Budget!D12:D}, Budget!B12:B="Expense", Budget!A12:A<>"", Budget!D12:D>0), 2, FALSE), {"No spending yet", 0})');
  trackerGetRange_(sh, 'H1:J1').setValues([['Category', 'Budget', 'Spent']]);
  setTrackerFormula_(trackerGetRange_(sh, 'H2'), 
    '=IFERROR(FILTER({Budget!A12:A, Budget!C12:C, Budget!D12:D}, Budget!B12:B="Expense", Budget!A12:A<>""), "")');
  trackerGetRange_(sh, 'L1').setValue('Month Start');
  setTrackerFormula_(trackerGetRange_(sh, 'L2'), 
    '=IF(Dashboard!D3="", DATE(YEAR(TODAY()), MONTH(TODAY()), 1), DATE(YEAR(Dashboard!D3), MONTH(Dashboard!D3), 1))');
  nameRange_(ss, 'MonthStart', trackerGetRange_(sh, 'L2'));
}

// ---------- Validation (dropdowns) -------------------------------------------
function applyValidations_(ss) {
  const st = ss.getSheetByName(S.settings);
  const acct = ss.getSheetByName(S.acct);
  const svc = ss.getSheetByName(S.svc);
  const tx = ss.getSheetByName(S.tx);
  const bud = ss.getSheetByName(S.budget);

  const fromRange = (range, strict) => SpreadsheetApp.newDataValidation()
    .requireValueInRange(range, true).setAllowInvalid(!strict).build();
  const dateRule = SpreadsheetApp.newDataValidation().requireDate()
    .setAllowInvalid(false).setHelpText('Enter a date, like 11/22/2026').build();
  const col = (sh, a1) => trackerGetRange_(sh, a1 + TABLE_START + ':' + a1 + sh.getMaxRows());

  const categories = trackerGetRange_(bud, 'A12:A');
  const nicknames = trackerGetRange_(acct, 'C12:C');

  col(acct, 'D').setDataValidation(fromRange(trackerGetRange_(st, TRACKER_SETTINGS.accountLabels), true));
  col(acct, 'G').setDataValidation(dateRule);
  ['P', 'Q', 'R'].forEach(column => {
    const cell = column + TABLE_START;
    const formula = '=OR(ISBLANK(' + cell + '),AND($L12="Liability",ISNUMBER(' + cell + '),' + cell + '>=0))';
    col(acct, column).setDataValidation(SpreadsheetApp.newDataValidation()
      .requireFormulaSatisfied(shiftTrackerFormula_(formula, acct)).setAllowInvalid(false)
      .setHelpText(column === 'P' ? 'For debt accounts, enter APR with the percent sign.' : 'For debt accounts, enter a nonnegative dollar amount.')
      .build());
  });

  col(svc, 'C').setDataValidation(fromRange(categories, true));
  col(svc, 'E').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireNumberBetween(1, 31).setAllowInvalid(false).setHelpText('Day of month, 1–31').build());
  col(svc, 'F').setDataValidation(fromRange(trackerGetRange_(st, TRACKER_SETTINGS.occurrenceLabels), true));
  col(svc, 'G').setDataValidation(fromRange(trackerGetRange_(st, TRACKER_SETTINGS.statuses), true));
  col(svc, 'H').setDataValidation(fromRange(nicknames, false));
  col(svc, 'I').setDataValidation(dateRule);
  col(svc, 'L').setDataValidation(fromRange(trackerGetRange_(st, TRACKER_SETTINGS.addresses), false));

  col(tx, 'A').setDataValidation(dateRule);
  col(tx, 'C').setDataValidation(fromRange(categories, true));
  col(tx, 'D').setDataValidation(fromRange(nicknames, true));
  col(tx, 'E').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireFormulaSatisfied(shiftTrackerFormula_('=AND(ISNUMBER(E12),OR(E12>=0,$H12="Expense"))', tx))
    .setAllowInvalid(false).setHelpText('Use a negative amount only for a refund in the original expense category.').build());
  col(tx, 'F').setDataValidation(fromRange(trackerGetRange_(svc, 'B12:B'), false));

  col(bud, 'B').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['Expense', 'Income', 'Transfer'], true).setAllowInvalid(false).build());
}
