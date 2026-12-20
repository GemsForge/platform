// ---------- CHANGELOG (Keep a Changelog · follows Semantic Versioning) -------
// [1.9.0] - 2026-11-25
//   Changed: the project is split into files with one job each (see the list in BudgetTracker.gs).
//   Changed: booklet fonts and the mark moved to BookletFont*.html and BookletMark.html; they load only for a PDF.
//   Changed: the sidebar and mobile page markup moved to EntryPage.html.
//   Added: WebCache.gs keeps mobile dashboard data for 5 minutes and the layout check for an hour.
//          Saves, Sheets edits (onEdit), and Refresh clear the data cache.
//   Changed: the mobile dashboard opens with its numbers already in the page when cached.
//   Added: mobile dashboard titled with the owner's name in Caveat, logo favicon, icon toolbar,
//          Refresh buttons, and a saving banner with an elapsed-time counter.
//   Changed: budget bars and Dashboard budget sparklines turn yellow at 75% used and red at 85%.
// [1.8.6] - 2026-11-24
//   Changed: the monthly booklet is now a themed Monthly overview (5.5 x 8.5 in, white pages, Comfortaa amounts,
//            accounting format, variance and totals rows, charts). Opens in a new tab; choose Save as PDF.
//   Changed: sidebar and dialogs (overview, mobile, How to) follow the selected palette and appearance.
//   Added: Services S:U "Mark paid" checkbox, "Last paid" date, and calculated "Payment" (Paid, Due, Overdue, Current).
//          Bills mode "Mark a bill paid" stamps Last paid only; Transactions mode also logs the transaction.
//   Changed: Due this week hides paid bills; Dashboard Upcoming bills marks paid (✓) and overdue (⚠).
//   Changed: menu trimmed to Open tracker, Download monthly overview, How to, Apply appearance, Maintenance.
//   Added: developer mode (enableDeveloperMode / disableDeveloperMode) hides template tools from clients.
//   Changed: Clear all data warns it is for template copies and requires typing CLEAR.
//   Added: Health & Wellness and Shopping categories (added once to existing workbooks) and notes on every category.
//   Changed: Services Total by category shows expense categories only.
// [1.8.5] - 2026-11-24
//   Added: half-letter budget booklet download and sidebar bootstrap via the Sheets menu.
//   Previously: monthly PDF export retried transient Sheets export failures and
//          preserves the export result if temporary-file cleanup fails.
//   Changed: entry workflows use one Sheets menu entry point; choose an action
//            inside the sidebar instead of opening it through duplicate menu paths.
//   Changed: page titles and headline numbers use Caveat; charts use Comfortaa.
//   Removed: the Accounts-by-group donut chart.
//   Changed: Services & bills summarizes monthly cost by category and lists
//            service names and dates due within seven days.
//   Changed: Fun is renamed Leisure; budget usage receives yellow at 75–84%
//            and red at 85% and above.
// [1.8.4] - 2026-11-24
//   Fixed: phone header actions and budget remaining labels wrap instead of clipping.
//   Fixed: mobile dashboard sections and lists explicitly shrink to the viewport width.
// [1.8.3] - 2026-11-24
//   Fixed: phone-width web app header, tracker panel, and budget rows no longer overflow horizontally.
// [1.8.2] - 2026-11-24
//   Added: mobile Settings panel for color palette, appearance, and spending mode.
//   Added: web settings save validates choices and applies them to the linked workbook.
// [1.8.1] - 2026-11-24
//   Changed: mobile navigation owns action selection; redundant overview shortcuts are removed.
//   Changed: Add shows creation actions, while Bills and Balances open their direct workflows.
// [1.8.0] - 2026-11-24
//   Added: mobile home screen with month selection, budget progress, upcoming bills,
//          recent activity, and one-tap transaction, bill, balance, and PDF actions.
//   Added: custom monthly PDF summary saved in the signed-in user's Google Drive.
//   Added: month-scoped mobile dashboard data and mobile month selection.
// [1.7.5] - 2026-11-23
//   Changed: supported the intentional blank leading column on Transactions,
//            Accounts, Services, Budget and Settings while preserving row 11/12.
//   Changed: all ranges, formula references, validations, named ranges and
//            dashboard lookups map through the padded sheet coordinates.
//   Changed: formatting rebuild preserves the spacer and keeps it narrow.
//
// [1.7.4] - 2026-11-23
//   Fixed: budget chart helper surfaces source errors instead of hiding every series.
//   Added: Repair budget chart validates source values and rebuilds that chart only.
// [1.7.3] - 2026-11-23
//   Fixed: confirmed full setup rebuilds directly without requiring legacy headers.
//   Fixed: keep-data migration recognizes Settings lists at rows 8, 10, and 13,
//          validates their layout before changing tabs, and preserves custom choices.
// [1.7.2] - 2026-11-23
//   Changed: Comfortaa throughout, shared theme headers, and Settings Preferences plus Quick tips.
//   Changed: Appearance sits at B10 and dropdown lists start at row 14 after automatic migration.
//   Fixed: budget chart title, legend, and plot spacing.
//   Added: spacer and top rule before dashboard navigation; italic slogan.
// [1.7.1] - 2026-11-23
//   Changed: Theme.gs owns the workbook and form palettes, appearance, and Settings preferences.
//   Changed: menu and Settings use the shared monochrome icons in Theme.gs.
//   Removed: the unused first Dashboard builder and its legacy chart and formatting helpers.
// [1.7.0] - 2026-11-23
//   Added: a mobile web app that reuses the tracker forms and shows the selected month's totals.
//   Added: per-copy workbook connection and write coordination between Sheets and the web app.
// [1.6.1] - 2026-11-23
//   Changed: shared entry HTML fits mobile widths, with touch targets and viewport settings.
// [1.6.0]
//   Added: 300 px entry sidebar, bulk balance updates, and a Bills mode payment form.
//   Added: faster transaction entry, receipt suggestions, undo, and previews for accounts and services.
// [1.5.1] - 2026-11-23
//   Changed: menu renamed to "GemsForge"; menu icons are monochrome text symbols.
//   Changed: How-to step 6 follows the spending mode.
// [1.5.0] - 2026-11-23
//   Added: editable tab headings, summaries, charts, Settings guide, and the Apply appearance menu action.
//   Changed: tables start at row 11 (header) and row 12 (data).
//   Changed: Settings fields moved to B5:B9.
//   Added: automatic layout migration and a document lock on Clear all data.
// [1.4.0] - 2026-11-23
//   Added: Settings B9 "Dashboard theme": Gems (ink and jewel tones) or GemsForge (brand greens, Outfit font)
//   Added: "Go to" navigation links and the GemsForge tagline in the dashboard side panel
// [1.3.0] - 2026-11-23
//   Added: Settings B8 "Track spending from": Bills (Services tab) or Transactions.
//          Bills mode runs the dashboard and budget from planned monthly bills; no transactions needed.
// [1.2.0] - 2026-11-22
//   Changed: new dashboard layout: ink side panel (month, net worth, left to spend,
//            cash flow, next bills), one-row KPI strip, charts side by side, 3 table columns
//   Changed: "Where the money went" shows top 5 categories + Other
//   Added:   "What you own and owe" donut (replaces Budget vs. spent bar chart)
//   Added:   in-cell progress bars in the Budget table
//   Changed: app styling: Manrope font, grey canvas with white cards, dark chart cards
//   Changed: "Budget vs. actual" bar chart replaces the 6-month income vs. expenses chart
// [1.1.0] - 2026-11-22
//   Added: "cut gems" visual polish (header band, gem-coloured KPI tiles and tab headers, chart palette)
//   Added: hover notes on every header, tile and section (74)
//   Added: menu item "📖 How to use this template"
//   Fixed: Dashboard setup crashed on an overlapping merge (row 28)
// [1.0.0] - 2026-11-22
//   Added: initial release
