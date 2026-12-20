# Budget tracker schema

- **Status:** Draft, 20 Dec 2026 ([PLAT-250](https://github.com/GemsForge/platform/issues/250)). Waiting for the owner's approval.
- **Kind:** data model. It uses the data-model layout described in the [schema dictionary](README.md), section 1.
- **Triggers:** "budget tracker", "budget tracker schema", "finance schema", "map my finance folders", any new tracker or finance feature in a GemsForge product.
- **Purpose:** which fields a GemsForge budget tracker holds, what each one means, and how they link, so the next tracker or finance feature starts from the same model.

**The short answer:** the tracker has six areas (Dashboard, Accounts, Services, Budget, Transactions, Settings) and a hidden Calc tab. Accounts carries credit, rate, loan and rewards fields, and every field has a key, type, unit and kind. Folders, priorities and links to source documents are kept apart from the core fields, and every change is dated in the change log.

## 1. Sources

**Sources table.** What this entry was checked against. Private links and values stay in the owner's copy.

| Source | What it gave | Checked | Status |
|---|---|---|---|
| **Build scripts** | Headers, dropdown lists and formulas | Not read | The scripts are attached to the tracker template (its `GemsForge` menu), but no copy is in Git. Until they are read, every field below counts as workbook-only |
| **Owner's tracker copy** | Column headers on every tab | 20 Dec 2026 | Headers only; no values recorded |
| **Tracker template** | Tab names and order | 20 Dec 2026 | Matches the areas below, with Calc hidden |
| **Finance folders** | Top-level folder layout | 20 Dec 2026 | Observed layout in section 6; proposed folders not created |

- **Kind is inferred:** whether a field is input or calculated, and the formulas in Notes, are read from headers and layout, not from the formulas themselves. Confirm both when the build scripts are read.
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
  A --> RW["<b>Rewards</b><br/>columns on the account"]
  A --> RF["<b>Optional references</b><br/>linked source documents"]:::muted
  classDef key fill:#365e3c,stroke:#365e3c,color:#ffffff,font-weight:bold
  classDef muted fill:#ffffff,stroke:#5f6b66,color:#5f6b66
```

**Caption:** six areas and a hidden Calc tab; rewards and source links hang off Accounts.

| Area | Holds | Row is |
|---|---|---|
| **Dashboard** | The viewing month and its totals | A view; no rows of its own |
| **Accounts** | Bank, investment, card and loan accounts with their terms | One account |
| **Services** | Recurring bills and subscriptions | One service or bill |
| **Budget** | Monthly targets against logged spending | One category |
| **Transactions** | Dated income, expenses and transfers | One entry |
| **Settings** | Preferences and the dropdown lists | One setting or list item |
| **Calc** | Hidden summary ranges for charts | Not part of the reusable model |

## 3. Field tables

**How to read these tables:** *Key* is the reusable field name for code, and *Kind* is Input, Calculated or Reference. *Req* is Yes for the proposed minimum. Money is in the tracker's one currency (USD in the observed copy).

### 3.1 Dashboard

**Dashboard fields** (source tab: Dashboard)

| Field | Key | Type | Unit | Kind | Req | Notes |
|---|---|---|---|---|---|---|
| **View month** | `view_month` | month | | Input | Yes | Picks the month every total uses |
| **Cash on hand** | `cash_on_hand` | money | currency | Calculated | | Sum of cash accounts |
| **Invested** | `invested` | money | currency | Calculated | | Sum of investment accounts |
| **Debt and taxes** | `debt_and_taxes` | money | currency | Calculated | | Revolving credit plus loans |
| **Fixed bills** | `fixed_bills` | money | currency | Calculated | | Monthly equivalent of active services |
| **Logged income** | `logged_income` | money | currency | Calculated | | Income entries in the month |
| **Logged spending** | `logged_spending` | money | currency | Calculated | | From the spending source setting |
| **Upcoming bills** | `upcoming_bills` | list | | Calculated | | Services due inside the upcoming bills window |

### 3.2 Accounts: identity and balance

**Account identity and balance fields** (source tab: Accounts)

| Field | Key | Type | Unit | Kind | Req | Notes |
|---|---|---|---|---|---|---|
| **Account nickname** | `account_name` | text | | Input | Yes | Other tabs link by this name; a product should add a stable `account_id` |
| **Institution** | `institution` | text | | Input | | |
| **Type** | `account_type` | enum | | Input | Yes | From the account classifications list |
| **Class** | `account_class` | enum | | Input | | Asset or liability grouping |
| **Group** | `account_group` | enum | | Input | | Dashboard bucket: cash, invested, revolving, loan |
| **Last 4** | `last4` | text | | Input | | Never more than 4 digits |
| **Website** | `website` | url | | Reference | | |
| **Login link** | `login_url` | url | | Reference | | A link only, never a password |
| **Logo, logo URL, logo override URL** | `logo`, `logo_url`, `logo_override_url` | image, url | | Calculated, Input | | The override wins when set |
| **Balance** | `balance` | money | currency | Input | Yes | As the institution shows it |
| **As of** | `balance_as_of` | date | | Input | Yes | Drives the balance freshness check |
| **Signed balance** | `signed_balance` | money | currency | Calculated | | Negative for liabilities |
| **Notes** | `notes` | text | | Input | | |

### 3.3 Accounts: credit, rates and statement

**Credit, rate and statement fields** (source tab: Accounts; card and line-of-credit rows)

| Field | Key | Type | Unit | Kind | Req | Notes |
|---|---|---|---|---|---|---|
| **Credit limit** | `credit_limit` | money | currency | Input | Yes for cards | |
| **Utilization** | `utilization` | percent | % | Calculated | | Balance ÷ credit limit |
| **Available credit** | `available_credit` | money | currency | Calculated | | Credit limit − balance |
| **Cash advance limit** | `cash_advance_limit` | money | currency | Input | | |
| **APR** | `apr` | percent | % per year | Input | | The headline rate |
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
| **Statement interest** | `statement_interest` | money | currency | Input | | |
| **Autopay** | `autopay` | boolean | | Input | | |
| **Annual, late, cash advance and transfer fees** | `fee_annual`, `fee_late`, `fee_cash_advance`, `fee_transfer` | money or percent | currency or % | Input | | Record the form the terms use |

### 3.4 Accounts: loans and payment history

**Loan and payment history fields** (source tab: Accounts; loan rows)

| Field | Key | Type | Unit | Kind | Req | Notes |
|---|---|---|---|---|---|---|
| **Interest rate** | `interest_rate` | percent | % per year | Input | Yes for loans | Kept apart from APR, which can include fees |
| **Starting debt balance, original loan amount** | `starting_balance`, `original_amount` | money | currency | Input | | |
| **Loan opened, maturity** | `opened_on`, `maturity_on` | date | | Input | | |
| **Original term, current term** | `term_original_months`, `term_current_months` | count | months | Input | | |
| **Remaining months** | `remaining_months` | count | months | Calculated | | |
| **Payoff today, payoff as of** | `payoff_amount`, `payoff_as_of` | money, date | currency | Input | | A dated quote; it can differ from the balance |
| **14-day payoff, 14-day payoff date** | `payoff_14d_amount`, `payoff_14d_on` | money, date | currency | Input | | |
| **Last payment, last payment date** | `last_payment_amount`, `last_payment_on` | money, date | currency | Input | | |
| **Payments made** | `payments_made` | count | payments | Input | | |
| **Interest YTD, daily interest, accrued interest** | `interest_ytd`, `interest_daily`, `interest_accrued` | money | currency | Input or Calculated | | Confirm which with the scripts |

### 3.5 Accounts: rewards and verification

**Rewards and verification fields** (source tab: Accounts). In the workbook these are columns on the account row; a product should store one row per program, linked to its account.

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
| **Category** | `category` | ref | | Input | Yes | A Budget category |
| **Amount** | `amount` | money | currency | Input | Yes | Per occurrence |
| **Due day** | `due_day` | day of month | 1 to 31 | Input | Yes | |
| **Occurrence** | `frequency` | enum | | Input | Yes | From the billing frequencies list |
| **Status** | `status` | enum | | Input | | From the service statuses list |
| **Pay from** | `pay_from` | ref | | Input | | An account name |
| **Since date** | `since_on` | date | | Input | | |
| **Website, login link** | `website`, `login_url` | url | | Reference | | Links only |
| **Associated address** | `address_label` | enum | | Input | | A label from the address labels list, never the address |
| **Logo, logo URL, logo override URL** | `logo`, `logo_url`, `logo_override_url` | image, url | | Calculated, Input | | |
| **Notes** | `notes` | text | | Input | | |
| **Monthly equivalent** | `monthly_equivalent` | money | currency per month | Calculated | | Amount scaled by frequency |
| **Next due, days left** | `next_due_on`, `days_left` | date, count | days | Calculated | | |
| **Mark paid, last paid, payment** | `mark_paid`, `last_paid_on`, `payment_status` | action, date, enum | | Input, Calculated | | Mark paid records the payment |

### 3.7 Budget

**Budget fields** (source tab: Budget)

| Field | Key | Type | Unit | Kind | Req | Notes |
|---|---|---|---|---|---|---|
| **Category** | `category` | text | | Input | Yes | Unique; the key other tabs use |
| **Kind** | `kind` | enum | | Input | Yes | Expense, Income or Transfer |
| **Monthly budget** | `monthly_target` | money | currency per month | Input | Yes | |
| **Logged (month)** | `logged` | money | currency | Calculated | | From the spending source |
| **Left/over** | `remaining` | money | currency | Calculated | | Target − logged |
| **% used** | `percent_used` | percent | % | Calculated | | Logged ÷ target |
| **Progress** | `progress` | bar | | Calculated | | Display of % used |

### 3.8 Transactions

**Transaction fields** (source tab: Transactions)

| Field | Key | Type | Unit | Kind | Req | Notes |
|---|---|---|---|---|---|---|
| **Date** | `date` | date | | Input | Yes | |
| **Description** | `description` | text | | Input | Yes | |
| **Category** | `category` | ref | | Input | Yes | A Budget category |
| **Account** | `account_name` | ref | | Input | Yes | An account name |
| **Amount** | `amount` | money | currency | Input | Yes | Sign convention: confirm with the scripts |
| **Service (optional)** | `service_name` | ref | | Input | | Links a bill payment to its service |
| **Notes** | `notes` | text | | Input | | |
| **Kind** | `kind` | enum | | Calculated | | Taken from the category's kind (assumed) |

### 3.9 Settings

**Settings fields** (source tab: Settings)

| Field | Key | Type | Unit | Kind | Req | Notes |
|---|---|---|---|---|---|---|
| **Owner name** | `owner_name` | text | | Input | | Shown on the Dashboard |
| **Upcoming bills window** | `upcoming_window_days` | count | days | Input | Yes | |
| **Balance stale days** | `balance_stale_days` | count | days | Input | Yes | Flags balances older than this |
| **Spending source** | `spending_source` | enum | | Input | Yes | Which tab the Budget counts |
| **Palette, appearance** | `palette`, `appearance` | enum | | Input | | Display only |
| **Billing cycle start day** | `cycle_start_day` | day of month | 1 to 31 | Input | | |
| **Dropdown lists** | `lists.*` | list | | Input | | See section 4 |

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

**Allowed values table.** Lists marked *values not read* come from Settings and are checked when the scripts are read.

| List | Values | Status |
|---|---|---|
| **Budget kind** | Expense, Income, Transfer | Observed |
| **Expense categories** | Home, Utilities, Groceries, Dining, Auto, Medical, Finance, Subscription, Leisure, Giving, Health & Wellness, Shopping, Household, Personal Care, Business | Observed |
| **Income categories** | Paycheck, Side Income, Other income | Observed |
| **Transfer categories** | Transfer | Observed |
| **Rate types** | Purchase, balance transfer, cash advance, penalty, promotional | Observed in the headers |
| **Spending source** | Transactions, and at least one other option | Values not read |
| **Account classifications, billing frequencies, service statuses, address labels** | Settings dropdown lists | Values not read |
| **Rewards unit** | Points, miles, cash back | Proposed |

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
| **99 Archive** | Superseded exports and closed accounts | Proposed |

- **One original:** keep each document once, and use a shortcut where it supports a second record.
- **Names:** folder names use the institution's name or a nickname, never an account number, password or security code.

## 7. Settings and priorities

**Observed settings versus suggested priorities.** Observed values are what the tracker is set to; the order is a suggestion, not the owner's ranking.

| Item | Value | Source |
|---|---|---|
| **Spending source** | Transactions | Observed in the owner's copy |
| **Upcoming bills window** | 30 days | Observed |
| **Balance stale days** | 30 days | Observed |
| **Budget warnings** | 75% and 85% used | From the project reference; confirm with the scripts |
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

## 10. Never and change log

- **Never** store passwords, full account numbers, card numbers, security codes or street addresses in a field, folder name or example.
- **Never** put private workbook links or real balances in this repository.
- **Never** count a Transfer as spending.
- **Never** delete a field's history: retire it with a date.

**Change log table.**

| Date | Source | Change | Open questions |
|---|---|---|---|
| **20 Dec 2026** | Owner's copy headers, template tabs, folder layout | First version ([PLAT-250](https://github.com/GemsForge/platform/issues/250)) | Where the build scripts live in Git; the values of four Settings lists; the transaction amount sign |

**To do:** the owner approves or edits this entry. **To do:** once the build scripts are in Git, check every field against them and clear the workbook-only note.
