<div align="center">

# ExpenseWise

### Smart expense tracking with automatic categories, subscription detection, savings goals and spending forecasts

Add or import transactions and ExpenseWise sorts them into categories, finds your subscriptions, tracks budgets and savings goals, scores your financial health, flags unusual charges and predicts next month.

![CI](https://github.com/YOUR_USERNAME/expensewise/actions/workflows/ci.yml/badge.svg)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)
![scikit-learn](https://img.shields.io/badge/scikit--learn-F7931E?logo=scikitlearn&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green)

</div>

<p align="center">
  <img src="screenshots/02-overview.png" alt="ExpenseWise overview with monthly spending, category breakdown, six month trend and unusual spending alerts" width="900">
</p>

---

## What it does

Most expense trackers make you sort every purchase by hand and only show you the past. ExpenseWise does the sorting for you and looks ahead.

- **Automatic categories.** A text classifier reads descriptions like "Pret a Manger 4481" and picks Dining. Correct it once and the model learns your habits.
- **Budgets with projections.** Set a monthly limit per category and see where each one is heading by month end, not just where it is today.
- **Unusual spending alerts.** An Isolation Forest flags charges far above your normal amount for their category.
- **Next month forecast.** A trend model predicts total and per-category spending, with a likely range.
- **CSV import.** Upload a bank export. Dates, signs and duplicates are handled and categories are filled in for you.
- **Subscriptions and bills.** Recurring payments are detected from your history (weekly to yearly), with next charge dates, yearly cost, price-rise warnings and possibly-cancelled flags.
- **Savings goals.** Pick a picture, set a target and deadline, and see the monthly amount needed against what you actually save.
- **Financial health score.** A 0 to 100 score from savings rate, budget discipline, spending stability and fixed costs, with a plain-language explanation of each.
- **Spending patterns.** Which weekdays you spend most and which categories moved most versus last month.
- **Edit and export.** Edit any transaction and export everything to CSV that imports straight back in.
- **Illustrated interface, multi-currency display, light and dark themes, and a layout that works on phones.**

## Screenshots

<p align="center">
  <img src="screenshots/01-welcome.png" alt="Welcome screen with an illustration of a phone showing a spending dashboard" width="900">
</p>

### Bills, subscriptions and goals

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="screenshots/05-bills.png" alt="Bills and subscriptions page with detected recurring payments" width="100%">
      <p align="center"><sub><b>Bills</b>: recurring payments found automatically.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="screenshots/06-goals.png" alt="Savings goals page with illustrated goal cards" width="100%">
      <p align="center"><sub><b>Goals</b>: illustrated targets with monthly saving advice.</sub></p>
    </td>
  </tr>
</table>

### Transactions, budgets and insights

<table>
  <tr>
    <td width="50%" valign="top"><img src="screenshots/03-transactions.png" alt="Transactions with category icons, edit and export" width="100%"><p align="center"><sub><b>Activity</b>: category icons, edit, import and export.</sub></p></td>
    <td width="50%" valign="top"><img src="screenshots/08-edit.png" alt="Edit transaction dialog" width="100%"><p align="center"><sub><b>Edit</b>: change description, amount, date or category.</sub></p></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="screenshots/04-budgets.png" alt="Budgets page with progress bars" width="100%"><p align="center"><sub><b>Budgets</b>: limits and month end projections.</sub></p></td>
    <td width="50%" valign="top"><img src="screenshots/07-insights.png" alt="Insights page with forecast and unusual spending" width="100%"><p align="center"><sub><b>Insights</b>: forecast by category and flagged charges.</sub></p></td>
  </tr>
</table>

### Dark mode and mobile

<p align="center"><img src="screenshots/09-dark.png" alt="Welcome screen in dark mode" width="700"></p>
<p align="center"><img src="screenshots/10-mobile.png" alt="Overview, bills and goals on a phone" width="900"></p>

The overview page (health score, upcoming bills, weekday spending) is in [screenshots/02-overview.png](screenshots/02-overview.png).

All screenshots use generated demo data.

## How it works

**Category classifier** (`backend/app/ml.py`). Descriptions are cleaned (store numbers removed) and turned into TF-IDF features over character n-grams, then a logistic regression picks the category. It is trained on a built-in set of about 1,200 labelled merchant phrases. Every category you confirm or correct is added as a training example with four times the weight, so each user gets a model tuned to their own merchants. Low-confidence predictions fall back to "Other", and expenses can never be labelled "Income".

**Unusual spending.** For each category with at least five transactions the median amount is computed. An Isolation Forest examines every expense using its size and its ratio to that median. A charge is flagged only when the forest calls it an outlier *and* it is at least twice the category median, which keeps alerts explainable ("7.5 times your usual Dining spend").

**Forecast.** The last six complete months are fitted with a linear regression to predict next month, with a range based on the residual spread. With fewer than three months it falls back to the average. The same is done per category.

**Budget projection.** Fixed costs (rent, bills) are expected to land at their usual amount. Variable categories blend the current run rate with the usual monthly spend, trusting the run rate more as the month goes on.

**Subscription detection** (`backend/app/insights.py`). Charges are grouped by cleaned merchant name. A group counts as recurring when it has three or more charges (two for yearly), the gaps cluster around weekly, fortnightly, monthly, quarterly or yearly, and the amounts are stable (coefficient of variation under 25%). The next date uses calendar months, so "the 8th" stays the 8th. A payment is flagged as possibly cancelled when it is overdue by half an interval.

**Health score.** Weighted average of savings rate (35%), budget discipline (30%), fixed costs as a share of income (20%) and spending stability (15%). Missing factors are left out and the weights re-normalised.

**Savings goals.** Monthly amount needed = remaining / months to deadline, compared with your average net saving over the last three complete months.

## CSV format

```csv
date,description,amount
2026-03-01,Monthly salary,3000
2026-03-02,Tesco supermarket,-54.20
2026-03-03,Uber trip,-12.00
```

Dates can be `YYYY-MM-DD` or `DD/MM/YYYY`. If the file contains negative amounts, negatives are spending and positives are income; otherwise every row is spending. Optional `category` and `type` columns are respected. The Export button writes this same format, so a backup re-imports cleanly. Duplicate rows are skipped and bad rows are reported.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, hand-written SVG charts, plain CSS |
| Backend | Python, FastAPI, Pydantic |
| ML | scikit-learn (TF-IDF, logistic regression, Isolation Forest, linear regression), NumPy |
| Database | SQLite with plain SQL |
| Quality | pytest (12 tests), GitHub Actions CI |

## Architecture

```
React (Vite)  --REST/JSON-->  FastAPI  -->  ml.py (scikit-learn)
                                 |
                              SQLite (profiles, transactions, budgets, goals)
```

## Run it locally

**Backend (Windows PowerShell)**
```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```
If PowerShell blocks the activate script, run `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` once and try again.

**Backend (macOS / Linux)**
```bash
cd backend && python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt && python -m uvicorn app.main:app --reload
```
The API runs at http://localhost:8000 with interactive docs at http://localhost:8000/docs.

**Frontend (second terminal)**
```bash
cd frontend
npm install
npm run dev
```
Open http://localhost:5173 and choose **Start with demo data**.

**Tests**
```bash
cd backend
python -m pytest -q
```

## API overview

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/profiles`, `/demo/{id}` | Create an account, load demo data |
| POST | `/transactions` | Add a transaction (category predicted if omitted) |
| GET | `/transactions/{id}` | List with filters: `month`, `category`, `q`, `limit`, `offset` |
| PATCH | `/transactions/{id}` | Edit description, amount, date or category (category edits teach the model) |
| POST | `/suggest-category`, `/import` | Predict a category, import a CSV |
| GET / PUT | `/budgets/{id}` | Budgets with spent, projected and status |
| GET | `/summary/{id}`, `/trend/{id}` | Monthly totals, categories, six month trend |
| GET | `/subscriptions/{id}`, `/health-score/{id}`, `/patterns/{id}` | Recurring payments, health score, weekday and category patterns |
| GET / POST / DELETE | `/goals/{id}`, `/goals`, `/goals/{gid}` | Savings goals; `POST /goals/{gid}/contribute` adds or withdraws |
| GET | `/export/{id}` | Download all transactions as CSV |
| GET | `/forecast/{id}`, `/anomalies/{id}`, `/alerts/{id}` | Forecast, unusual charges, smart alerts |

## Project structure

```
expensewise/
├── backend/
│   ├── app/            FastAPI app, ML models, demo data generator, SQL schema
│   └── tests/          pytest suite
├── frontend/           React + Vite interface
├── screenshots/        README images
└── .github/workflows/  CI
```

## Roadmap

- Net worth tracking and multiple accounts
- Recurring-payment reminders by email
- Receipt scanning with OCR
- User accounts with authentication
- Docker setup and online demo

## 📜 License
 
MIT. See [LICENSE](LICENSE).


## 👩‍💻 Author

Nethmi Fernando

GitHub: @hiranyafernando164-lang