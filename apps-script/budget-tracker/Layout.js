/**
 * GemsForge Budget Dashboard v1.9.0 · Tab pages and visual preferences
 * Part of the BudgetTracker project. All .gs files share one global scope.
 */
// ---------- Tab pages and visual preferences ---------------------------------
const TAB_PAGES = {
  [S.acct]: { columns: 18, headingColumns: 15, key: ['B', 'Institution'], calculated: ['A', 'L', 'M', 'N', 'O'],
    title: 'Accounts', description: 'Track balances across your bank accounts, investments, cards, and loans.',
    metrics: [
      ['Accounts', '=COUNTA(C12:C)', '#,##0', 3, 1, 2, 2, 'emerald', 'Counts named accounts.'],
      ['Net worth', '=SUM(N12:N)', FMT.money0, 3, 3, 1, 2, 'emerald',
        'Net worth = total assets − total liabilities.\n\n' +
        'This card sums Signed Balance. Assets such as checking, savings, investments, and retirement accounts add to net worth. ' +
        'Liabilities such as credit cards, loans, and taxes owed subtract from it.\n\n' +
        'The calculation uses the balances entered on this tab and includes cents. The card displays the result rounded to the nearest dollar.'],
      ['Cash on hand', '=SUMIF(M12:M,"Cash",N12:N)', FMT.money0, 3, 4, 2, 2, 'emerald',
        'Includes checking, savings, and other accounts classified as Cash.'],
      ['Invested', '=SUMIF(M12:M,"Investments",N12:N)+SUMIF(M12:M,"Retirement",N12:N)',
        FMT.money0, 3, 6, 2, 2, 'sapphire', 'Investment and retirement balances.'],
      ['Revolving credit', '=-SUMIFS(N12:N,L12:L,"Liability",D12:D,"Credit Card")',
        FMT.money0, 3, 8, 1, 2, 'garnet', 'Outstanding credit card balances.'],
      ['Loans', '=-SUMIFS(N12:N,L12:L,"Liability",D12:D,"*Loan*")-SUMIFS(N12:N,L12:L,"Liability",D12:D,"Mortgage")',
        FMT.money0, 3, 9, 1, 2, 'garnet', 'Outstanding loan and mortgage balances.'],
      ['Debt and taxes', '=-SUMIF(L12:L,"Liability",N12:N)', FMT.money0, 3, 10, 2, 2, 'garnet',
        'All liabilities, including revolving credit, loans, and taxes owed.']
    ] },
  [S.svc]: { columns: 18, key: ['B', 'Service'], calculated: ['A', 'O', 'P', 'Q', 'R'],
    title: 'Services & bills', description: 'Manage recurring costs, subscriptions, and upcoming payment dates.',
    metrics: [['Number of services', '=COUNTA(B12:B)', null, 3, 1, 2],
      ['Commitments', '=' + SPEND.bills, FMT.money0, 7, 4, 2, 1]] },
  [S.tx]: { columns: 8, key: ['B', 'Description'], calculated: ['H'],
    title: 'Transactions', description: 'Record money in and out. The summary follows the viewing month on the Dashboard.',
    metrics: [['Income', '=Calc!AE2', FMT.money0, 3, 1, 2],
      ['Expenses', '=Calc!AE3', FMT.money0, 3, 4, 2],
      ['Net cash flow', '=A4-D4', FMT.money0, 3, 7, 2]] },
  [S.budget]: { columns: 7, key: ['A', 'Category'], calculated: ['D', 'E', 'F', 'G'],
    title: 'Monthly budget', description: 'Set targets for each category and see how they compare with the selected spending source.',
    metrics: [['Spending budget', '=SUMIF(B12:B,"Expense",C12:C)', FMT.money0, 3, 1, 2],
      [TRACKER_SPENDING_LABEL, '=SUMIF(B12:B,"Expense",D12:D)', FMT.money0, 3, 3, 2],
      ['Left to spend', '=A4-C4', FMT.money0, 7, 1, 2],
      ['Budget used', '=IFERROR(C4/A4,0)', '0%', 7, 3, 2]] }
};

function trackerLayoutReady_(ss) {
  const settings = ss.getSheetByName(S.settings);
  const paddedTabs = [S.tx, S.acct, S.svc, S.budget];
  const spacerCellsClear = settings && settings.getRange('A5').isBlank() &&
    paddedTabs.every(name => {
      const sheet = ss.getSheetByName(name);
      return sheet && sheet.getRange(trackerTableHeader_(name), 1).isBlank();
    });
  return settings && spacerCellsClear &&
    trackerGetRange_(settings, 'A5').getValue() === 'Owner name' &&
    trackerGetRange_(settings, 'A15').getValue() === 'Account Type' &&
    Object.entries(TAB_PAGES).every(([name, page]) => {
      const sheet = ss.getSheetByName(name);
      return sheet && trackerGetRange_(sheet, page.key[0] + TABLE_HEADER).getValue() === page.key[1];
    });
}

function requireTrackerLayout_(ss) {
  if (!trackerLayoutReady_(ss)) throw new Error('Run ' + menuPath_(MENU.restyle) + ' to update the tracker layout.');
}

/** Insert rows above each existing header. Sheets moves input data and formulas together. */
function migrateTrackerLayout_(ss) {
  const specs = Object.entries(TAB_PAGES).map(([name, page]) => [
    name, page.key[0], page.key[1], trackerTableHeader_(name), [1, 3, 7, TABLE_HEADER]
  ]);
  specs.push([S.settings, 'A', 'Owner name', 5, [3, 5]]);
  const moves = specs.map(([name, col, label, target, rows]) => {
    const sheet = ss.getSheetByName(name);
    const physicalColumn = trackerColumnNumber_(col) + trackerColumnOffset_(sheet);
    const values = sheet.getRange(1, physicalColumn, Math.max(...rows), 1).getDisplayValues();
    const row = rows.find(candidate => values[candidate - 1][0] === label);
    if (!row && sheet.getLastRow() > 0) {
      throw new Error(name + ' has an unexpected layout. Its table header could not be located.');
    }
    if (row > target) {
      throw new Error(name + ' uses an older layout. Use a copy of the current tracker to keep the compact layout and preserve its data.');
    }
    return { sheet, row, target };
  });
  moves.forEach(({ sheet, row, target }) => {
    if (!row || row === target) return;
    sheet.setFrozenRows(0);
    sheet.setFrozenColumns(0);
    sheet.insertRowsBefore(row, target - row);
  });
  // Legacy Settings used A1 as a generated heading. Its old position becomes A3.
  const settings = ss.getSheetByName(S.settings);
  if (trackerGetRange_(settings, 'A3').getValue() === 'Settings') trackerGetRange_(settings, 'A3').clearContent();
}

function buildPageHeading_(sheet, title, description, columns) {
  const titleRange = trackerGetRange_(sheet, 1, 1, 1, columns).merge();
  const descriptionRange = trackerGetRange_(sheet, 2, 1, 1, columns).merge();
  if (titleRange.isBlank()) titleRange.setValue(title);
  if (descriptionRange.isBlank()) descriptionRange.setValue(description);
  titleRange.setFontSize(36).setFontWeight('bold');
  descriptionRange.setFontSize(10).setWrap(true);
  sheet.setRowHeight(1, 42);
  sheet.setRowHeight(2, 34);
  sheet.setHiddenGridlines(true);
}

function buildTabChartData_(ss) {
  const calc = ss.getSheetByName(S.calc);
  if (calc.getMaxColumns() < 35) calc.insertColumnsAfter(calc.getMaxColumns(), 35 - calc.getMaxColumns());
  const groups = ['Cash', 'Investments', 'Retirement', 'Debt', 'Tax'];
  setTrackerValues_(trackerGetRange_(calc, 'X1:Y6'), [['Group', 'Accounts'], ...groups.map(group =>
    [group, '=COUNTIFS(Accounts!C12:C,"<>",Accounts!M12:M,"' + group + '")'])]);
  setTrackerValues_(trackerGetRange_(calc, 'AA1:AB5'), [['Status', 'Services'], ...Object.values(STATUS).map(status =>
    [status, '=COUNTIFS(Services!B12:B,"<>",Services!G12:G,"' + status + '")'])]);
  setTrackerValues_(trackerGetRange_(calc, 'AD1:AE3'), [['Kind', 'Amount'], ...['Income', 'Expense'].map(kind =>
    [kind, '=SUMIFS(Transactions!E12:E,Transactions!H12:H,"' + kind + '",' + DASHBOARD_MONTH_TRANSACTIONS + ')'])]);
  buildBudgetCategoryChartData_(ss);
}

/** Keep errors visible: a bad input must not turn every chart series into blanks. */
function buildBudgetCategoryChartData_(ss) {
  const calc = ss.getSheetByName(S.calc);
  if (calc.getMaxColumns() < 35) calc.insertColumnsAfter(calc.getMaxColumns(), 35 - calc.getMaxColumns());
  trackerGetRange_(calc, 'AG2:AI6').clearContent();
  trackerGetRange_(calc, 'AG1:AI1').setValues([['Category', 'Budget', 'Actual']]);
  setTrackerFormula_(trackerGetRange_(calc, 'AG2'), 
    '=IFNA(ARRAY_CONSTRAIN(SORT(FILTER({Budget!A12:A,Budget!C12:C,Budget!D12:D},' +
    'Budget!B12:B="Expense",Budget!A12:A<>""),2,FALSE),5,3),{"Add expense categories",0,0})');
}

/** Repair this one chart and report source problems without touching Budget entries. */
function repairBudgetChart() {
  const ss = trackerSheetWorkbook_();
  withTrackerWriteLock_(() => {
    requireTrackerLayout_(ss);
    const budget = ss.getSheetByName(S.budget);
    const values = trackerGetRange_(budget, TABLE_START, 1, budget.getMaxRows() - TABLE_HEADER, 4).getValues();
    const expenses = values.map((row, index) => ({ row, number: TABLE_START + index }))
      .filter(({ row }) => row[0] !== '' && row[1] === 'Expense');
    if (!expenses.length) throw new Error('The Budget chart needs categories whose Kind is Expense. Check column C on the Budget tab.');
    const problem = expenses.find(({ row }) =>
      [row[2], row[3]].some(value => value !== '' && (typeof value !== 'number' || !Number.isFinite(value))));
    if (problem) throw new Error('Check Budget row ' + problem.number +
      ': Monthly Budget and Actual must be numbers. Resolve any formula error shown there, then run Repair budget chart again.');
    buildBudgetCategoryChartData_(ss);
    SpreadsheetApp.flush();
    const calc = ss.getSheetByName(S.calc);
    const plotted = trackerGetRange_(calc, 'AG2:AI6').getValues();
    const numeric = plotted.some(row => row[0] && typeof row[1] === 'number' && typeof row[2] === 'number');
    if (!numeric || plotted.some(row => row.some(value => typeof value === 'string' && /^#(REF!|ERROR!|VALUE!|N\/A|NUM!|DIV\/0!|NAME\?)/.test(value)))) {
      throw new Error('The chart helper could not calculate. Open the hidden Calc tab and review AG2:AI6 for the specific error.');
    }
    const theme = currentTheme_(ss);
    const dark = trackerUsesDarkAppearance_(ss.getSheetByName(S.settings));
    const background = dark ? theme.dark.surface : theme.v2.card;
    const text = dark ? theme.dark.text : theme.gem.ink;
    const muted = dark ? theme.dark.muted : theme.gem.muted;
    const border = dark ? theme.dark.border : theme.gem.line;
  const width = [4, 5, 6, 7].reduce((total, col) => total + budget.getColumnWidth(col + trackerColumnOffset_(budget)), 0) - 14;
    const builder = budget.newChart().setChartType(Charts.ChartType.BAR)
      .addRange(trackerGetRange_(calc, 'AG1:AI6')).setNumHeaders(1)
      .setHiddenDimensionStrategy(Charts.ChartHiddenDimensionStrategy.SHOW_BOTH)
      .setPosition(3, 4 + trackerColumnOffset_(budget), 0, 0).setOption('title', 'Budget vs. actual by category')
      .setOption('width', width).setOption('height', 190)
      .setOption('fontName', theme.font).setOption('backgroundColor', background)
      .setOption('colors', theme.bars)
      .setOption('titleTextStyle', { color: text, fontSize: 11, bold: true, fontName: theme.font })
      .setOption('chartArea', { left: 155, top: 44, width: Math.max(100, width - 175), height: 100 })
      .setOption('legend', { position: 'bottom', alignment: 'center', textStyle: { color: muted, fontName: theme.font, fontSize: 10 } })
      .setOption('hAxis', { minValue: 0, textStyle: { color: muted, fontName: theme.font }, gridlines: { color: border } })
      .setOption('vAxis', { textStyle: { color: muted, fontName: theme.font } });
    const replacement = builder.build();
    const previous = budget.getCharts().filter(chart =>
      chart.getOptions().get('title') === 'Budget vs. actual by category');
    budget.insertChart(replacement);
    previous.forEach(chart => budget.removeChart(chart));
  });
  ss.toast('Budget chart rebuilt from the Budget table.', MENU_NAME);
}

/** Use separate formula columns so only the dates take the Dashboard's date color. */
function buildServicesDueWeek_(sheet) {
  const window = 'P12:P>=TODAY(),P12:P<=TODAY()+7,B12:B<>"",G12:G<>"' +
    STATUS.closed + '",G12:G<>"' + STATUS.paused + '",U12:U<>"' + PAYMENT.paid + '"';
  const body = trackerGetRange_(sheet, 'A8:B10');
  body.breakApart().clearContent();
  const heading = trackerGetRange_(sheet, 'A7:B7');
  heading.merge();
  setTrackerFormula_(heading, '=LET(extra,IFNA(ROWS(FILTER(P12:P,' + window + ')),0)-3,' +
    '"Due this week"&IF(extra>0," · +"&extra&" more",""))');
  setTrackerFormula_(trackerGetRange_(sheet, 'A8'), '=IFNA(LET(dueItems,' +
    'SORT(FILTER({P12:P,B12:B},' + window + '),1,TRUE,2,TRUE),' +
    'ARRAY_CONSTRAIN({CHOOSECOLS(dueItems,1),ARRAYFORMULA("* "&CHOOSECOLS(dueItems,2))},3,2)),' +
    '{"","No services due this week"})');
}

function buildTrackerPages_(ss) {
  buildTrackerSettingsGuide_(ss);
  buildTabChartData_(ss);
  const calc = ss.getSheetByName(S.calc);
  Object.entries(TAB_PAGES).forEach(([name, page]) => {
    const sheet = ss.getSheetByName(name);
    buildPageHeading_(sheet, page.title, page.description, page.headingColumns || page.columns);
    sheet.setRowHeights(3, trackerTableHeader_(name) - 3, 24);
    if (name === S.svc || name === S.budget) {
      trackerGetRange_(sheet, 3, 1, 8, page.columns).breakApart();
      trackerGetRange_(sheet, 3, 1, 8, page.columns).clearContent();
    } else if (name === S.tx || name === S.acct) {
      const summary = trackerGetRange_(sheet, 3, 1, 3, page.columns);
      summary.breakApart().clearContent();
    }
    page.metrics.forEach(([label, formula, format, labelRow, column, width, valueHeight, , note], index) => {
      const row = labelRow == null ? 3 + index * 4 : labelRow;
      const col = column == null ? 1 : column;
      const cardWidth = width == null ? 3 : width;
      const heading = trackerGetRange_(sheet, row, col, 1, cardWidth);
      if (cardWidth > 1) heading.merge();
      if (label.startsWith('=')) setTrackerFormula_(heading, label); else heading.setValue(label);
      heading.setFontSize(10);
      if (note) heading.getCell(1, 1).setNote(note);
      const cardValueHeight = valueHeight == null ? 2 : valueHeight;
      const value = setTrackerFormula_(trackerGetRange_(sheet, row + 1, col, cardValueHeight, cardWidth).merge(), formula)
        .setFontSize(24).setFontWeight('bold');
      value.setNumberFormat(format || '#,##0');
    });
    if (name === S.acct) {
      setTrackerFormula_(trackerGetRange_(sheet, 'C6'), TRACKER_OLDEST_BALANCE);
    }
    if (name === S.budget) {
      setTrackerFormula_(trackerGetRange_(sheet, 'E3:G5').merge(), TRACKER_SPENDING_SOURCE);
      setTrackerFormula_(trackerGetRange_(sheet, 'E7:G9').merge(), '=LEFT(IFS(A4<=0,IF(C4>0,"Set a spending budget to see how much of it is used.","Set a spending budget to track your progress."),C4>A4,"Over your spending budget by "&TEXT(C4-A4,"$#,##0.00")&".",C4=A4,"You’ve reached your spending budget.",C8>=0.85,"Closing in on your spending limit.",C8>=0.75,"You’ve used at least 75% of your spending budget.",C4=0,"No spending or commitments counted yet.",TRUE,"You have "&TEXT(A4-C4,"$#,##0.00")&" left in your spending budget."),100)');
    }
    if (name === S.svc) {
      setTrackerFormula_(trackerGetRange_(sheet, 'A2'), '=IF(SpendMode="Transactions","Used for planning and due dates. Logged transactions drive your spending budget.","Used for your spending budget. Manage recurring costs, subscriptions, and upcoming payments.")');
      buildServicesDueWeek_(sheet);
      trackerGetRange_(sheet, 'D3:E3').merge().setValue('Total by category');
      trackerGetRange_(sheet, 'D7').setNote("Monthly: Adds the Monthly Equiv. amounts for named services, excluding Closed and Paused items. Each amount is converted using its billing frequency. For example, a $120 annual bill contributes $10 per month.\n\nAnnual: Multiplies the unrounded monthly total by 12. Both figures are displayed to the nearest dollar.");
      setTrackerFormula_(trackerGetRange_(sheet, 'D9:E9').merge(), '=D8*12');
      // Merge each amount vertically so the two formula spill rows retain their columns.
      trackerGetRange_(sheet, 'F4:L5').mergeVertically();
      trackerGetRange_(sheet, 'F8:L9').mergeVertically();
      const alphabetical = 'LET(cats,UNIQUE(FILTER(Budget!A12:A,Budget!A12:A<>"",Budget!B12:B="Expense")),' +
        'amounts,MAP(cats,LAMBDA(cat,SUMIFS(Services!O12:O,Services!C12:C,cat,' +
        'Services!G12:G,"<>🚫 Closed",Services!G12:G,"<>⏸️ Paused"))),' +
        'SORT({cats,amounts},MAP(cats,LAMBDA(cat,LOWER(REGEXREPLACE(cat,"^[^A-Za-z0-9]+","")))),TRUE))';
      setTrackerFormula_(trackerGetRange_(sheet, 'F3'), '=ARRAYFORMULA(IFNA(TRANSPOSE(QUERY(' + alphabetical + ',"select Col1,Col2 limit 7",0)),""))');
      setTrackerFormula_(trackerGetRange_(sheet, 'F7'), '=ARRAYFORMULA(IFNA(TRANSPOSE(QUERY(' + alphabetical + ',"select Col1,Col2 limit 7 offset 7",0)),""))');
    }
    if (name === S.tx) {
      const banner = trackerGetRange_(sheet, 'A2');
      setTrackerFormula_(banner, "=IF(SpendMode=\"Transactions\",\"Transaction tracking on. Add dated entries below or use GemsForge → Open tracker. Your Budget and Dashboard update for the viewing month.\",\"Optional in Bills mode. Your budget uses Services & bills. To track actual spending here, choose Transactions in Settings.\")");
      banner.setNote("Bills mode: logging is optional. Existing transactions still feed these cards and the Dashboard’s Actual bars.\n\nTo turn on transaction-based budgeting, go to Settings → Track spending from → Transactions. Enter the date, category, and amount for each purchase or income entry, and choose an account if you track balances by account. Use Transfer for money moved between accounts and Refund for a return.");
      sheet.setRowHeight(2, 48);
    }
    if ([S.acct, S.svc, S.tx, S.budget].includes(name)) {
      sheet.getCharts().forEach(chart => {
        const title = String(chart.getOptions().get('title') || '');
        if (['Accounts by group', 'Services by status', 'Cash flow this month', 'Budget vs. actual by category', 'Budget and Actual'].includes(title)) {
          sheet.removeChart(chart);
        }
      });
    }
    if (page.chart) {
      const width = [4, 5, 6, 7].reduce((total, col) => total + sheet.getColumnWidth(col + trackerColumnOffset_(sheet)), 0) - 14;
      const chart = sheet.newChart().setChartType(Charts.ChartType[page.type])
        .addRange(trackerGetRange_(calc, page.source)).setNumHeaders(1)
        .setHiddenDimensionStrategy(Charts.ChartHiddenDimensionStrategy.SHOW_BOTH)
        .setPosition(3, 4 + trackerColumnOffset_(sheet), 0, 0).setOption('width', width).setOption('height', 190)
        .setOption('title', page.chart).setOption('fontName', FONT)
        .setOption('titleTextStyle', { fontName: FONT, fontSize: 13, bold: true })
        .setOption('legend.textStyle', { fontName: FONT, fontSize: 10 })
        .setOption('hAxis.textStyle', { fontName: FONT, fontSize: 10 })
        .setOption('vAxis.textStyle', { fontName: FONT, fontSize: 10 });
      if (page.type === 'PIE') chart.setOption('pieHole', 0.58).setOption('pieSliceText', 'none');
      if (page.type === 'BAR') chart.setOption('chartArea', { left: 155, top: 44, width: '64%', height: 100 });
      sheet.insertChart(chart.build());
    }
  });
}
