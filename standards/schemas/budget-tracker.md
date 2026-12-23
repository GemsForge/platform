# Budget tracker schema

- **Status:** Approved by the owner, 21 Dec 2026 ([PLAT-287](https://github.com/GemsForge/platform/issues/287)). Drafted in [PLAT-250](https://github.com/GemsForge/platform/issues/250) and [PLAT-275](https://github.com/GemsForge/platform/issues/275).
- **Kind:** data model. It uses the data-model layout described in the [schema dictionary](README.md), section 1.
- **Triggers:** "budget tracker", "budget tracker schema", "finance schema", "map my finance folders", any new tracker or finance feature in a GemsForge product.
- **Purpose:** which fields a GemsForge budget tracker holds, what each one means, and how they link, so the next tracker or finance feature starts from the same model.

**The short answer:** eight areas (Dashboard, Accounts, Investments, Federal Loans, Services, Budget, Transactions, Settings) and a hidden Calc tab; Investments and Federal Loans came in tracker 1.10.0. Accounts carries balances, plus credit, rate, loan and rewards fields that only the owner's copy has; every field has a key, type, unit and kind. Folders, priorities and source links sit apart from the core fields; every change is dated.

## 1. Sources

**Sources table.** What this entry was checked against. Private links and values stay in the owner's copy.

| Source | What it gave | Checked | Status |
|---|---|---|---|
| **Build scripts** | Headers, dropdown lists and formulas | 21 Dec 2026, in full ([PLAT-290](https://github.com/GemsForge/platform/issues/290)) | Tracker 1.10.0, tag `v1.10.0` in the private GemsForge-LLC/apps-script repository (`budget-tracker/src`). Every field below was traced to a column, formula or constant there, or marked as the owner's copy only |
| **Owner's answers** | Investments and Federal Loans fields | 20 Dec 2026 | Proposed in chat ([PLAT-275](https://github.com/GemsForge/platform/issues/275)); built in tracker 1.10.0 |
| **Owner's tracker copy** | Column headers on every tab | 20 Dec 2026 | Headers only; no values recorded |
| **Tracker template** | Tab names and order | 20 Dec 2026 | Matches the areas below, with Calc hidden |
| **Finance folders** | Top-level folder layout | 20 Dec 2026 | Observed layout in section 6; proposed folders not created |

- **Kind is read from the scripts:** Input, Calculated and the formulas in Notes come from the build scripts. Fields marked *owner's copy only* aren't in the scripts; their kind is read from the owner's headers.
- **Required is proposed:** the Req column is the smallest set a new tracker needs. The workbook itself does not enforce it.

## 2. Areas

**Diagram: the tracker's areas**

```mermaid
%%{init: {"theme":"base","themeVariables":{"fontFamily":"Comfortaa, Verdana, sans-serif","fontSize":"15px","background":"#ffffff","textColor":"#1f2a22","primaryColor":"#f4f4f2","primaryTextColor":"#1f2a22","primaryBorderColor":"#365e3c","secondaryColor":"#ffffff","secondaryTextColor":"#1f2a22","secondaryBorderColor":"#5f6b66","tertiaryColor":"#ffffff","tertiaryTextColor":"#1f2a22","tertiaryBorderColor":"#5f6b66","lineColor":"#365e3c","clusterBkg":"#ffffff","clusterBorder":"#5f6b66","titleColor":"#1f2a22","edgeLabelBackground":"#ffffff","nodeTextColor":"#1f2a22","cScale0":"#365e3c","cScaleLabel0":"#ffffff","cScale1":"#e3ede4","cScaleLabel1":"#1f2a22","cScale2":"#f4f4f2","cScaleLabel2":"#1f2a22","cScale3":"#e3ede4","cScaleLabel3":"#1f2a22","cScale4":"#f4f4f2","cScaleLabel4":"#1f2a22","cScale5":"#e3ede4","cScaleLabel5":"#1f2a22","cScale6":"#f4f4f2","cScaleLabel6":"#1f2a22","cScale7":"#e3ede4","cScaleLabel7":"#1f2a22","cScale8":"#f4f4f2","cScaleLabel8":"#1f2a22","cScale9":"#e3ede4","cScaleLabel9":"#1f2a22","cScale10":"#f4f4f2","cScaleLabel10":"#1f2a22","cScale11":"#e3ede4","cScaleLabel11":"#1f2a22","cScalePeer0":"#365e3c","cScalePeer1":"#365e3c","cScalePeer2":"#365e3c","cScalePeer3":"#365e3c","cScalePeer4":"#365e3c","cScalePeer5":"#365e3c","cScalePeer6":"#365e3c","cScalePeer7":"#365e3c","cScalePeer8":"#365e3c","cScalePeer9":"#365e3c","cScalePeer10":"#365e3c","cScalePeer11":"#365e3c","cScaleInv0":"#365e3c","cScaleInv1":"#365e3c","cScaleInv2":"#365e3c","cScaleInv3":"#365e3c","cScaleInv4":"#365e3c","cScaleInv5":"#365e3c","cScaleInv6":"#365e3c","cScaleInv7":"#365e3c","cScaleInv8":"#365e3c","cScaleInv9":"#365e3c","cScaleInv10":"#365e3c","cScaleInv11":"#365e3c"},"flowchart":{"curve":"linear","padding":14,"nodeSpacing":36,"rankSpacing":44,"htmlLabels":true,"wrappingWidth":300,"useMaxWidth":false},"themeCSS":".cluster-label, .cluster-label span, .titleText, .section text, b, strong { font-family: Georgia, 'Times New Roman', serif; } .cluster-label span { font-weight: 700; } .edgeLabel { color: #5f6b66; } .eventWrapper { filter: none; }","timeline":{"useMaxWidth":false,"padding":8}}}%%
flowchart TB
  R["<b>Budget tracker</b><br/>one workbook"]:::key --> D["<b>Dashboard</b><br/>month summary"]
  R --> A["<b>Accounts</b><br/>one row per account"]
  R --> S["<b>Services</b><br/>one row per bill"]
  R --> B["<b>Budget</b><br/>one row per category"]
  R --> T["<b>Transactions</b><br/>one row per entry"]
  R --> G["<b>Settings</b><br/>preferences, dropdown lists"]
  R --> C["<b>Calc</b><br/>hidden chart ranges"]:::muted
  R --> I["<b>Investments</b><br/>totals, holdings, monthly history"]
  R --> FL["<b>Federal Loans</b><br/>one row per loan"]
  A --> RW["<b>Rewards</b><br/>columns on the account"]
  A --> RF["<b>Optional references</b><br/>linked source documents"]:::muted
  classDef key fill:#365e3c,stroke:#365e3c,color:#ffffff,font-weight:bold
  classDef muted fill:#ffffff,stroke:#5f6b66,color:#5f6b66
```

**Caption:** eight areas and a hidden Calc tab; rewards and source links hang off Accounts.

| Area | Holds | Row is |
|---|---|---|
| **Dashboard** | The viewing month and its totals | A view; no rows of its own |
| **Accounts** | Bank, investment, card and loan accounts; the owner's copy adds their terms and rewards | One account |
| **Services** | Recurring bills and subscriptions | One service or bill |
| **Budget** | Monthly targets against logged spending | One category |
| **Transactions** | Dated income, expenses and transfers | One entry |
| **Settings** | Preferences and the dropdown lists | One setting or list item |
| **Calc** | Hidden summary ranges for charts | Not part of the reusable model |
| **Investments** | Totals by type, the investment accounts, holdings and monthly history | A view, plus one row per holding and one per account per month |
| **Federal Loans** | Federal student loans, as StudentAid.gov lists them | One loan |

## 3. Field tables

**How to read these tables:** *Key* is the reusable field name for code, and *Kind* is Input, Calculated or Reference. *Req* is Yes for the proposed minimum. Money is in the tracker's one currency (USD in the observed copy).

### 3.1 Dashboard

**Dashboard fields** (source tab: Dashboard)

| Field | Key | Type | Unit | Kind | Req | Notes |
|---|---|---|---|---|---|---|
| **View month** | `view_month` | month | | Input | Yes | Picks the month or billing cycle every total uses; offers only cycles with transactions, and Bills mode locks it to the current one |
| **Cash on hand** | `cash_on_hand` | money | currency | Calculated | | Sum of cash accounts |
| **Invested** | `invested` | money | currency | Calculated | | Sum of investment accounts |
| **Debt and taxes** | `debt_and_taxes` | money | currency | Calculated | | Every Liability balance: cards, loans and tax owed |
| **Fixed bills** | `fixed_bills` | money | currency | Calculated | | Monthly equivalents of services that aren't Paused or Closed |
| **Logged income** | `logged_income` | money | currency | Calculated | | Transactions mode: income logged in the viewing month. Bills mode: Planned income, the Budget's income targets |
| **Logged spending** | `logged_spending` | money | currency | Calculated | | Transactions mode: spending logged in the viewing month. Bills mode: Monthly commitments from Services |
| **Net worth** | `net_worth` | money | currency | Calculated | | Sum of Accounts' signed balances |
| **Left to spend** | `left_to_spend` | money | currency | Calculated | | The expense budget − spending, with a bar |
| **Cash flow in, out** | `cash_in`, `cash_out` | money | currency | Calculated | | Logged in Transactions mode, projected in Bills mode |
| **Oldest balance** | `oldest_balance_on` | date | | Calculated | | The oldest As of on Accounts |
| **Upcoming bills** | `upcoming_bills` | list | | Calculated | | Services due inside the upcoming bills window |

### 3.2 Accounts: identity and balance

**Account identity and balance fields** (source tab: Accounts)

| Field | Key | Type | Unit | Kind | Req | Notes |
|---|---|---|---|---|---|---|
| **Account nickname** | `account_name` | text | | Input | Yes | Unique (duplicates turn red); other tabs link by this name; a product should add a stable `account_id` |
| **Institution** | `institution` | text | | Input | | |
| **Type** | `account_type` | enum | | Input | Yes | From the account types list; strict |
| **Class** | `account_class` | enum | | Calculated | | Asset or Liability, looked up from Type; Asset when the type isn't listed |
| **Group** | `account_group` | enum | | Calculated | | Looked up from Type: Cash, Investments, Retirement, Debt or Tax; Other when the type isn't listed. The Dashboard tiles sum by it |
| **Last 4** | `last4` | text | | Input | | Never more than 4 digits |
| **Website** | `website` | url | | Reference | | Folded away in v1.9.1; the logo uses it only when Bank link is blank |
| **Bank link** (was Login link) | `login_url` | url | | Reference | | Opens the institution's page and supplies the logo. A link only, never a password |
| **Logo, logo URL, logo override URL** | `logo`, `logo_url`, `logo_override_url` | image, url | | Calculated, Input | | The override wins, then Bank link, then Website |
| **Balance** | `balance` | money | currency | Input | Yes | As the institution shows it |
| **As of** | `balance_as_of` | date | | Input | Yes | Flagged amber when older than the balance stale days |
| **Signed balance** | `signed_balance` | money | currency | Calculated | | Negative for liabilities; Net worth sums it |
| **Notes** | `notes` | text | | Input | | |

### 3.3 Accounts: credit, rates and statement

**Credit, rate and statement fields** (source tab: Accounts; card and line-of-credit rows). **Built by the scripts:** APR and Statement interest only, on Liability rows. The other fields are *owner's copy only*: columns the owner's copy adds by hand, not in the template.

| Field | Key | Type | Unit | Kind | Req | Notes |
|---|---|---|---|---|---|---|
| **Credit limit** | `credit_limit` | money | currency | Input | Yes for cards | |
| **Utilization** | `utilization` | percent | % | Calculated | | Balance ÷ credit limit |
| **Available credit** | `available_credit` | money | currency | Calculated | | Credit limit − balance |
| **Cash advance limit** | `cash_advance_limit` | money | currency | Input | | |
| **APR** | `apr` | percent | % per year | Input | | The headline rate; built (column P), accepted only on Liability rows |
| **Purchase APR (applied)** | `apr_purchase` | percent | % per year | Input | | The rate charged on purchases now |
| **Other purchase APR** | `apr_purchase_other` | percent | % per year | Input | | |
| **Balance transfer APR (lower), other transfer APR** | `apr_transfer`, `apr_transfer_other` | percent | % per year | Input | | |
| **Cash advance APR (lower), other cash advance APR** | `apr_cash_advance`, `apr_cash_advance_other` | percent | % per year | Input | | |
| **Penalty APR (max)** | `apr_penalty` | percent | % per year | Input | | |
| **Promotional APR, promo expires** | `apr_promo`, `apr_promo_expires` | percent, date | % per year | Input | | Record the expiry with the rate |
| **Balance at purchase APR** | `balance_at_apr_purchase` | money | currency | Input | | A listed rate can have no balance at it |
| **Rate breakdown** | `rate_breakdown` | text | | Reference | | Link or note for the statement's rate table |
| **Statement balance, statement closing, next statement** | `statement_balance`, `statement_closing`, `next_statement` | money, date, date | currency | Input | | |
| **Payment amount, payment due** | `payment_amount`, `payment_due` | money, date | currency | Input | Yes for cards | Minimum or planned payment |
| **Statement interest** | `statement_interest` | money | currency | Input | | Built (column Q). A reference amount; actual interest is logged as a payment entry |
| **Autopay** | `autopay` | boolean | | Input | | |
| **Annual, late, cash advance and transfer fees** | `fee_annual`, `fee_late`, `fee_cash_advance`, `fee_transfer` | money or percent | currency or % | Input | | Record the form the terms use |

### 3.4 Accounts: loans and payment history

**Loan and payment history fields** (source tab: Accounts; loan rows). **Built by the scripts:** Starting debt balance only. The other fields are *owner's copy only*; the template keeps a loan's rate in APR.

| Field | Key | Type | Unit | Kind | Req | Notes |
|---|---|---|---|---|---|---|
| **Interest rate** | `interest_rate` | percent | % per year | Input | Yes for loans | Kept apart from APR, which can include fees |
| **Starting debt balance, original loan amount** | `starting_balance`, `original_amount` | money | currency | Input | | Starting debt balance is built (column R): the amount owed when payoff tracking began, kept fixed |
| **Loan opened, maturity** | `opened_on`, `maturity_on` | date | | Input | | |
| **Original term, current term** | `term_original_months`, `term_current_months` | count | months | Input | | |
| **Remaining months** | `remaining_months` | count | months | Calculated | | |
| **Payoff today, payoff as of** | `payoff_amount`, `payoff_as_of` | money, date | currency | Input | | A dated quote; it can differ from the balance |
| **14-day payoff, 14-day payoff date** | `payoff_14d_amount`, `payoff_14d_on` | money, date | currency | Input | | |
| **Last payment, last payment date** | `last_payment_amount`, `last_payment_on` | money, date | currency | Input | | |
| **Payments made** | `payments_made` | count | payments | Input | | |
| **Interest YTD, daily interest, accrued interest** | `interest_ytd`, `interest_daily`, `interest_accrued` | money | currency | Input | | Owner's copy only, so no formula is known. Federal loans keep accrued interest per loan (3.12) |

### 3.5 Accounts: rewards and verification

**Rewards and verification fields** (source tab: Accounts). *Owner's copy only:* the scripts build none of these. In the owner's copy they are columns on the account row; a product should store one row per program, linked to its account.

| Field | Key | Type | Unit | Kind | Req | Notes |
|---|---|---|---|---|---|---|
| **Rewards program** | `rewards_program` | text | | Input | Yes for rewards | |
| **Linked account** | `account_name` | ref | | Reference | Yes for rewards | The account row it sits on |
| **Rewards unit** | `rewards_unit` | enum | | Input | Yes for rewards | |
| **Rewards balance** | `rewards_balance` | number | rewards unit | Input | | |
| **Value per unit (cents)** | `rewards_value_cents` | number | cents per unit | Input | | Your valuation, not the program's |
| **Estimated rewards value** | `rewards_value` | money | currency | Calculated | | Balance × value per unit ÷ 100 |
| **Rewards as of** | `rewards_as_of` | date | | Input | | |
| **Rewards expiry** | `rewards_expires` | date | | Input | | |
| **Verified on** | `verified_on` | date | | Input | | When the terms were last checked |
| **Source / notes** | `verified_source` | text | | Reference | | What was checked; doubles as the rewards notes |

### 3.6 Services

**Service fields** (source tab: Services)

| Field | Key | Type | Unit | Kind | Req | Notes |
|---|---|---|---|---|---|---|
| **Service** | `service_name` | text | | Input | Yes | Transactions link by this name |
| **Category** | `category` | ref | | Input | Yes | A Budget category; strict |
| **Amount** | `amount` | money | currency | Input | Yes | Per occurrence |
| **Due day** | `due_day` | day of month | 1 to 31 | Input | Yes | Used by Monthly bills; capped at the month's last day |
| **Occurrence** | `frequency` | enum | | Input | Yes | From the billing frequencies list; strict |
| **Status** | `status` | enum | | Input | | From the service statuses list; Closed rows are struck through and Expiring is amber |
| **Pay from** | `pay_from` | ref | | Input | | An account nickname; the dropdown allows other text |
| **Since date** | `since_on` | date | | Input | | Start date; weekly, quarterly and annual bills count forward from it |
| **Website, pay link** (was login link) | `website`, `login_url` | url | | Reference | | Pay link opens the payment page and supplies the logo. Links only |
| **Associated address** | `address_label` | enum | | Input | | A label from the address labels list, never the address |
| **Logo, logo URL, logo override URL** | `logo`, `logo_url`, `logo_override_url` | image, url | | Calculated, Input | | |
| **Notes** | `notes` | text | | Input | | |
| **Monthly equivalent** | `monthly_equivalent` | money | currency per month | Calculated | | Amount × the frequency's monthly factor (Weekly 52 ÷ 12, One-time 0) |
| **Next due, days left** | `next_due_on`, `days_left` | date, count | days | Calculated | | Blank for Closed services. Days left is red at 3 or fewer, amber at 7 or fewer |
| **Mark paid, last paid, payment** | `mark_paid`, `last_paid_on`, `payment_status` | action, date, enum | | Input, Calculated | | Ticking Mark paid stamps today in Last paid and clears itself next cycle. Payment is ✓ Paid, Due (within 7 days), Overdue or Current; blank when Paused or Closed |

### 3.7 Budget

**Budget fields** (source tab: Budget)

| Field | Key | Type | Unit | Kind | Req | Notes |
|---|---|---|---|---|---|---|
| **Category** | `category` | text | | Input | Yes | Unique; the key other tabs use. The template's names start with an emoji, such as 🏠 Home |
| **Kind** | `kind` | enum | | Input | Yes | Expense, Income or Transfer; strict |
| **Monthly budget** | `monthly_target` | money | currency per month | Input | Yes | |
| **Logged (month)** | `logged` | money | currency | Calculated | | Transactions mode: logged in the viewing month. Bills mode, headed Planned / committed: expense bills' monthly equivalents and the income target |
| **Left/over** | `remaining` | money | currency | Calculated | | Target − logged for expenses, logged − target for income; blank for Transfer |
| **% used** | `percent_used` | percent | % | Calculated | | Logged ÷ target; blank for Transfer or a zero target. Expenses turn amber at 75%, red at 85% |
| **Progress** | `progress` | bar | | Calculated | | Ten blocks showing % used |

### 3.8 Transactions

**Transaction fields** (source tab: Transactions)

| Field | Key | Type | Unit | Kind | Req | Notes |
|---|---|---|---|---|---|---|
| **Date** | `date` | date | | Input | Yes | |
| **Description** | `description` | text | | Input | Yes | |
| **Category** | `category` | ref | | Input | Yes | A Budget category; strict |
| **Account** | `account_name` | ref | | Input | Yes | An account nickname; strict |
| **Amount** | `amount` | money | currency | Input | Yes | Positive. Only a refund is negative, in the original expense category |
| **Service (optional)** | `service_name` | ref | | Input | | Links a bill payment to its service; the dropdown allows other text |
| **Notes** | `notes` | text | | Input | | |
| **Kind** | `kind` | enum | | Calculated | | The category's kind on Budget; Expense when the category isn't found |

### 3.9 Settings

**Settings fields** (source tab: Settings)

| Field | Key | Type | Unit | Kind | Req | Notes |
|---|---|---|---|---|---|---|
| **Owner name** | `owner_name` | text | | Input | | Settings B5; shown on the Dashboard as "<name>'s budget" |
| **Upcoming bills window** | `upcoming_window_days` | count | days | Input | Yes | Settings B6; 30 by default |
| **Balance stale days** | `balance_stale_days` | count | days | Input | Yes | Settings B7; 30 by default. Flags As of dates older than this |
| **Spending source** | `spending_source` | enum | | Input | Yes | Settings B8: Bills (Services tab) or Transactions. Changes the Budget and Dashboard spending figures |
| **Palette, appearance** | `palette`, `appearance` | enum | | Input | | Settings B9 and B10. Palettes: Gems, GemsForge; appearance: 🔆 light or 🌙 dark. Display only |
| **Billing cycle start day** | `cycle_start_day` | day of month | 1 to 31 | Input | | Settings B11; 1 means calendar months |
| **Dropdown lists** | `lists.*` | list | | Input | | See section 4 |

### 3.10 Investments

**Investments view fields** (tab: Investments). Everything here is calculated: balances are typed on Accounts, holdings and history below.

| Field | Key | Type | Unit | Kind | Req | Notes |
|---|---|---|---|---|---|---|
| **Total invested** | `total_invested` | money | currency | Calculated | Yes | Brokerage, Retirement and HSA balances; matches the Dashboard's Invested tile |
| **Monthly balance change** | `balance_change_month` | money | currency | Calculated | Yes | This month's ending balances − last month's, from history |
| **Market change** | `market_change_month` | money | currency | Calculated | | Balance change − contributions + withdrawals |
| **Year-to-date contributions** | `contributions_ytd` | money | currency | Calculated | Yes | History contributions since 1 January |
| **Total by type** | `total_by_type` | money | currency | Calculated | Yes | One per type: Brokerage, Retirement (IRA / 401k), HSA |
| **Investment accounts** | `investment_accounts` | list | | Calculated | Yes | Accounts rows of those types: institution, account name, type, balance, as of |

### 3.11 Investment holdings and history

**Holding fields** (tab: Investments; one row per fund or stock in an account)

| Field | Key | Type | Unit | Kind | Req | Notes |
|---|---|---|---|---|---|---|
| **Account** | `account_name` | ref | | Input | Yes | An investment account on Accounts |
| **Holding** | `holding_name` | text | | Input | Yes | Fund or stock name |
| **Symbol** | `symbol` | text | | Input | | Blank for funds without one, such as a 401(k) target-date fund |
| **Asset class** | `asset_class` | enum | | Input | Yes | From the asset classes list |
| **Shares, price, price as of** | `shares`, `price`, `price_as_of` | number, money, date | shares, currency per share | Input | Yes | A price lookup formula may fill the price; keep its date either way |
| **Value** | `holding_value` | money | currency | Calculated | | Shares × price |
| **Cost basis** | `cost_basis` | money | currency | Input | | Optional |
| **Gain** | `unrealized_gain` | money | currency | Calculated | | Value − cost basis, when cost basis is set |
| **Allocation** | `allocation_pct` | percent | % | Calculated | | Value ÷ all holdings |

**History fields** (tab: Investments; one row per investment account per month). The monthly change and contributions can't be calculated without this record.

| Field | Key | Type | Unit | Kind | Req | Notes |
|---|---|---|---|---|---|---|
| **Month** | `month` | month | | Input | Yes | Month end; one row per account per month |
| **Account** | `account_name` | ref | | Input | Yes | An investment account on Accounts |
| **Ending balance** | `balance_end` | money | currency | Input | Yes | From the statement, or Accounts' balance at month end |
| **Contributions** | `contributions` | money | currency | Input | Yes | Money added, employer match included; 0 when none |
| **Withdrawals** | `withdrawals` | money | currency | Input | | |
| **Balance change** | `balance_change` | money | currency | Calculated | | Ending balance − the previous month's |

- **Holdings check:** an account's holdings should add up to its balance. Show the gap as unlisted cash rather than hiding it.
- **Contributions:** typed here, not taken from Transactions, because an employer match never passes through a bank account.

### 3.12 Federal loans

**Federal loan fields** (tab: Federal Loans; one row per loan, as StudentAid.gov lists them)

| Field | Key | Type | Unit | Kind | Req | Notes |
|---|---|---|---|---|---|---|
| **Servicer account** | `account_name` | ref | | Input | Yes | The servicer's Student Loan row on Accounts |
| **Loan** | `loan_label` | text | | Input | Yes | A short label, such as "Unsubsidized 2019"; never the full loan number |
| **Loan type** | `federal_loan_type` | enum | | Input | Yes | From the federal loan types list |
| **Disbursed** | `disbursed_on` | date | | Input | | First disbursement |
| **Original principal, principal** | `original_principal`, `principal` | money | currency | Input | Yes for principal | Principal is what is owed now, before interest |
| **Accrued interest** | `interest_accrued` | money | currency | Input | | Unpaid interest |
| **Balance** | `balance` | money | currency | Calculated | | Principal + accrued interest |
| **Interest rate** | `interest_rate` | percent | % per year | Input | Yes | Fixed for Direct loans |
| **Repayment plan** | `repayment_plan` | enum | | Input | Yes | From the repayment plans list |
| **Status, status ends** | `loan_status`, `status_ends_on` | enum, date | | Input | Yes for status | The end date for grace, deferment or forbearance |
| **Monthly payment** | `payment_amount` | money | currency | Input | | This loan's share, when the servicer shows one |
| **Forgiveness program, qualifying payments** | `forgiveness_program`, `qualifying_payments` | enum, count | payments | Input | | Payments counted toward the program |
| **As of** | `balance_as_of` | date | | Input | Yes | From StudentAid.gov or the servicer |

- **Roll-up:** the servicer's Accounts balance is the sum of its loans' balances, and its interest rate is their balance-weighted average.
- **One bill:** the servicer bills one payment, so its due day and amount stay on its Services row.

## 4. Links and allowed values

**Relationships table.** How rows point at each other. The workbook links by name; a product should use stable ids.

| From | To | Key | Rule |
|---|---|---|---|
| **Transactions** | Accounts | `account_name` | Must match an account |
| **Transactions** | Budget | `category` | Must match a category |
| **Transactions** | Services | `service_name` | Optional; marks a bill payment |
| **Services** | Budget | `category` | Must match a category |
| **Services** | Accounts | `pay_from` | Optional |
| **Rewards** | Accounts | `account_name` | One program per account in the workbook |
| **Optional references** | Any row | `record_key` | Optional |
| **Investment holdings** | Accounts | `account_name` | Should be a Brokerage, Retirement or HSA account; the dropdown accepts any nickname |
| **Investment history** | Accounts | `account_name`, `month` | One row per account per month |
| **Federal loans** | Accounts | `account_name` | The servicer's Student Loan row; Copy loan totals writes the loans' sum to its Balance and As of |

**Allowed values table.** Lists read from the build scripts are the template's defaults; the owner can extend the Settings lists.

| List | Values | Status |
|---|---|---|
| **Budget kind** | Expense, Income, Transfer | Read from the build scripts |
| **Expense categories** | Home, Utilities, Groceries, Dining, Auto, Medical, Health & Wellness, Finance, Subscription, Shopping, Leisure, Giving; the owner's copy adds Household, Personal Care, Business | Read from the build scripts (seeded with emoji and targets) |
| **Income categories** | Paycheck, Side Income; the owner's copy adds Other income | Read from the build scripts |
| **Transfer categories** | Transfer | Read from the build scripts |
| **Rate types** | Purchase, balance transfer, cash advance, penalty, promotional | Owner's copy only |
| **Spending source** | Bills (Services tab), Transactions | Read from the build scripts |
| **Account types** (type → class → group) | Checking, Savings, Money Market → Asset, Cash · Brokerage, HSA → Asset, Investments · Retirement (IRA / 401k) → Asset, Retirement · Credit Card, Auto Loan, Mortgage, Student Loan, Personal Loan → Liability, Debt · Tax Owed (IRS / State) → Liability, Tax | Read from the build scripts; a Settings list the owner can extend |
| **Billing frequencies** | Weekly, Bi-weekly, Monthly, Quarterly, Semi-annual, Annual, One-time | Read from the build scripts |
| **Service statuses** | ✅ Active, ⌛️ Expiring, ⏸️ Paused, 🚫 Closed | Read from the build scripts |
| **Address labels** | Current Address, Rental Property, Former Address 1 | Read from the build scripts; labels only, never an address |
| **Payment states** | ✓ Paid, Due, Overdue, Current | Read from the build scripts; calculated |
| **Rewards unit** | Points, miles, cash back | Approved; owner's copy only |
| **Investment account types** | Brokerage, Retirement (IRA / 401k), HSA | Read from the build scripts |
| **Asset classes** | US stocks, international stocks, bonds, cash, real estate, other | Approved; in the tracker since 1.10.0 |
| **Federal loan types** | Direct Subsidized, Direct Unsubsidized, Direct PLUS (graduate), Direct PLUS (parent), Direct Consolidation, FFEL, Perkins | Approved; in the tracker since 1.10.0 |
| **Loan statuses** | In school, Grace, Repayment, Deferment, Forbearance, Default, Paid in full | Approved; in the tracker since 1.10.0 |
| **Repayment plans** | Standard, Graduated, Extended and the income-driven plans, kept as a Settings list | Approved; in the tracker since 1.10.0. Plan names change with the law, so check StudentAid.gov |
| **Forgiveness programs** | None, PSLF, IDR | Approved; in the tracker since 1.10.0 |

## 5. Optional references

**Reference fields.** A link from a record to the document that supports it: a statement, card terms, a rate breakdown, a payoff quote or a rewards statement. Personal review and reconciliation tabs are not part of this schema.

| Field | Key | Type | Req | Notes |
|---|---|---|---|---|
| **Purpose** | `purpose` | enum | Yes | Statement, terms, rate breakdown, payoff quote, rewards statement |
| **Record** | `record_key` | ref | Yes | The account, service or transaction it supports |
| **Document date** | `document_on` | date | Yes | The date on the document, not the upload date |
| **Link** | `url` | url | | Kept in the owner's copy only |
| **Verification status** | `verified` | enum | Yes | Verified, unverified, superseded |

- **Access:** a link works only for people the source document is shared with. The schema never widens access.

## 6. Folder reference

**What this is:** where the documents behind the tracker are kept. Nothing here requires moving existing folders.

| Folder | Holds | Status |
|---|---|---|
| **06 Finances** | The tracker and one folder per institution | Observed |
| **00 Budget Tracker** | Workbook shortcut and monthly exports | Proposed |
| **01 Accounts** | `Institution / Account`: statements and account records | Proposed |
| **02 Bills and Services** | `Category / Provider`: bills and receipts | Proposed |
| **03 Transactions** | `Year / Month`: receipts and exports | Proposed |
| **04 Budget** | `Year / Month`: plans and reviews | Proposed |
| **05 Reconciliation** | `Institution / Year`: source exports and review notes | Proposed |
| **06 Rewards** | Rewards statements and redemption records | Proposed |
| **07 Credit and Loans** | `Credit Cards / Institution / Account` and `Loans / Lender / Account`: terms, agreements, payoff quotes | Proposed |
| **08 Investments** | `Institution / Account`: statements, contribution and tax forms | Proposed |
| **99 Archive** | Superseded exports and closed accounts | Proposed |

- **One original:** keep each document once, and use a shortcut where it supports a second record.
- **Names:** folder names use the institution's name or a nickname, never an account number, password or security code.

## 7. Settings and priorities

**Observed settings versus suggested priorities.** Observed values are what the tracker is set to; the order is a suggestion, not the owner's ranking.

| Item | Value | Source |
|---|---|---|
| **Spending source** | Transactions | Observed in the owner's copy |
| **Upcoming bills window** | 30 days | Observed; also the template's default |
| **Balance stale days** | 30 days | Observed; also the template's default |
| **Budget warnings** | 75% and 85% used | Read from the build scripts: amber, then red, for expense categories and the budget card |
| **Suggested review order** | Due bills and essentials, then debt and costly rates, then planned savings, then discretionary spending | Suggested; the owner has not ranked these |

## 8. Keeping it current

**Flowchart: updating the entry**

```mermaid
%%{init: {"theme":"base","themeVariables":{"fontFamily":"Comfortaa, Verdana, sans-serif","fontSize":"15px","background":"#ffffff","textColor":"#1f2a22","primaryColor":"#f4f4f2","primaryTextColor":"#1f2a22","primaryBorderColor":"#365e3c","secondaryColor":"#ffffff","secondaryTextColor":"#1f2a22","secondaryBorderColor":"#5f6b66","tertiaryColor":"#ffffff","tertiaryTextColor":"#1f2a22","tertiaryBorderColor":"#5f6b66","lineColor":"#365e3c","clusterBkg":"#ffffff","clusterBorder":"#5f6b66","titleColor":"#1f2a22","edgeLabelBackground":"#ffffff","nodeTextColor":"#1f2a22","cScale0":"#365e3c","cScaleLabel0":"#ffffff","cScale1":"#e3ede4","cScaleLabel1":"#1f2a22","cScale2":"#f4f4f2","cScaleLabel2":"#1f2a22","cScale3":"#e3ede4","cScaleLabel3":"#1f2a22","cScale4":"#f4f4f2","cScaleLabel4":"#1f2a22","cScale5":"#e3ede4","cScaleLabel5":"#1f2a22","cScale6":"#f4f4f2","cScaleLabel6":"#1f2a22","cScale7":"#e3ede4","cScaleLabel7":"#1f2a22","cScale8":"#f4f4f2","cScaleLabel8":"#1f2a22","cScale9":"#e3ede4","cScaleLabel9":"#1f2a22","cScale10":"#f4f4f2","cScaleLabel10":"#1f2a22","cScale11":"#e3ede4","cScaleLabel11":"#1f2a22","cScalePeer0":"#365e3c","cScalePeer1":"#365e3c","cScalePeer2":"#365e3c","cScalePeer3":"#365e3c","cScalePeer4":"#365e3c","cScalePeer5":"#365e3c","cScalePeer6":"#365e3c","cScalePeer7":"#365e3c","cScalePeer8":"#365e3c","cScalePeer9":"#365e3c","cScalePeer10":"#365e3c","cScalePeer11":"#365e3c","cScaleInv0":"#365e3c","cScaleInv1":"#365e3c","cScaleInv2":"#365e3c","cScaleInv3":"#365e3c","cScaleInv4":"#365e3c","cScaleInv5":"#365e3c","cScaleInv6":"#365e3c","cScaleInv7":"#365e3c","cScaleInv8":"#365e3c","cScaleInv9":"#365e3c","cScaleInv10":"#365e3c","cScaleInv11":"#365e3c"},"flowchart":{"curve":"linear","padding":14,"nodeSpacing":36,"rankSpacing":44,"htmlLabels":true,"wrappingWidth":300,"useMaxWidth":false},"themeCSS":".cluster-label, .cluster-label span, .titleText, .section text, b, strong { font-family: Georgia, 'Times New Roman', serif; } .cluster-label span { font-weight: 700; } .edgeLabel { color: #5f6b66; } .eventWrapper { filter: none; }","timeline":{"useMaxWidth":false,"padding":8}}}%%
flowchart TB
  A["<b>Read the build scripts</b><br/>headers and lists"]:::key --> B["<b>Compare with this entry</b><br/>field by field"]
  B --> C{"<b>Anything changed?</b>"}
  C -- no --> D["<b>Date the check</b><br/>Sources table"]
  C -- yes --> E["<b>Edit the field tables</b><br/>add, rename, retire"]
  E --> F["<b>Add a change log row</b><br/>section 10"]
  F --> D
  classDef key fill:#365e3c,stroke:#365e3c,color:#ffffff,font-weight:bold
```

**Caption:** every check is dated, even when nothing changed.

1. **Read the source:** the build scripts first; the live headers if the scripts can't be read.
2. **Compare:** list fields that were added, renamed or removed, and dropdown values that changed.
3. **Edit, never delete history:** a removed field moves to a *Retired* note with its date. A renamed field keeps its key and lists the old header.
4. **Log it:** add a change log row with the date, source and what changed.
5. **Date the check:** update the Sources table, even when nothing changed.

**Example: recording a new field** (synthetic)

> The tracker adds a **Credit score** column to Accounts. The agent adds a row to 3.2: `credit_score`, count, points, Input, not required. The change log gains: *2027-01-15 · build scripts · Added `credit_score` to Accounts · Open question: which bureau?* The earlier rows stay as they are.

## 9. Example

**Example: three linked rows** (synthetic data)

| Area | Row |
|---|---|
| **Accounts** | `account_name` Everyday Card · `account_type` Credit card · `balance` 640.00 · `balance_as_of` 2027-01-05 · `credit_limit` 4,000.00 · `utilization` 16% · `apr_purchase` 22.99 · `payment_due` 2027-01-21 · `rewards_program` Example Rewards · `rewards_unit` Points · `rewards_balance` 12,000 · `rewards_value_cents` 1.0 · `rewards_value` 120.00 |
| **Services** | `service_name` Streaming · `category` Subscription · `amount` 15.99 · `due_day` 12 · `frequency` Monthly · `pay_from` Everyday Card · `monthly_equivalent` 15.99 |
| **Transactions** | `date` 2027-01-12 · `description` Streaming plan · `category` Subscription · `account_name` Everyday Card · `amount` 15.99 · `service_name` Streaming · `kind` Expense |

- **Why it passes:** every link resolves (the service and the transaction both name an existing account and category), the utilization and rewards value follow their formulas, and nothing is real.

**Example: investments and loans** (synthetic data). Example Brokerage is an Accounts row of type Brokerage, and Example Servicer one of type Student Loan.

| Area | Row |
|---|---|
| **Holdings** | `account_name` Example Brokerage · `holding_name` Total Market Index Fund · `asset_class` US stocks · `shares` 10 · `price` 250.00 · `price_as_of` 2026-12-31 · `holding_value` 2,500.00 |
| **History** | `month` 2026-12 · `account_name` Example Brokerage · `balance_end` 2,500.00 · `contributions` 200.00 · `balance_change` 260.00 (November ended at 2,240.00) |
| **Federal loans** | `account_name` Example Servicer · `loan_label` Unsubsidized 2019 · `federal_loan_type` Direct Unsubsidized · `principal` 5,000.00 · `interest_accrued` 120.00 · `balance` 5,120.00 · `interest_rate` 4.53 · `repayment_plan` Standard · `loan_status` Repayment · `balance_as_of` 2027-01-05 |

- **Why it passes:** the holding's value equals the account's balance, so nothing is unlisted. December's market change is 260.00 − 200.00 = 60.00. The loan's balance is principal plus interest, and Example Servicer's Accounts balance would be 5,120.00 if this is its only loan.

## 10. Never and change log

- **Never** store passwords, full account numbers, card numbers, security codes or street addresses in a field, folder name or example.
- **Never** put private workbook links or real balances in this repository.
- **Never** count a Transfer as spending.
- **Never** delete a field's history: retire it with a date.

**Change log table.**

| Date | Source | Change | Open questions |
|---|---|---|---|
| **20 Dec 2026** | Owner's copy headers, template tabs, folder layout | First version ([PLAT-250](https://github.com/GemsForge/platform/issues/250)) | Where the build scripts live in Git; the values of four Settings lists; the transaction amount sign |
| **20 Dec 2026** | Build scripts v1.9.1 (link columns, account types), owner's answers | Proposed Investments (view, holdings, history) and Federal Loans (one row per loan); Login link became Bank link and Pay link ([PLAT-275](https://github.com/GemsForge/platform/issues/275)) | Current repayment plan names; whether prices come from a lookup formula |
| **21 Dec 2026** | Owner's approval; tracker 1.10.0 | Approved the entry ([PLAT-287](https://github.com/GemsForge/platform/issues/287)). The Investments and Federal Loans tabs shipped in tracker 1.10.0 with the list values above; prices are typed, not looked up | Current repayment plan names |
| **21 Dec 2026** | Build scripts, tracker 1.10.0 | Checked every field ([PLAT-290](https://github.com/GemsForge/platform/issues/290)). Class and Group are calculated; Group's values corrected; Dashboard gained Net worth, Left to spend, cash flow and oldest balance; most credit, loan and rewards fields marked owner's copy only; the amount sign, Kind default and four Settings lists filled in | Whether to build the owner's-copy columns into the template |

**Decided:** the owner approved this entry on 21 Dec 2026. **Decided:** the Investments and Federal Loans tabs are built (tracker 1.10.0). **Decided:** every field was checked against tracker 1.10.0 on 21 Dec 2026, and the workbook-only note is gone.
