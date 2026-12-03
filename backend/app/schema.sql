CREATE TABLE IF NOT EXISTS profiles (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, currency TEXT NOT NULL DEFAULT 'USD',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- amount is always positive; kind says whether it is money out or money in.
-- auto = 1 when the category was predicted by the model and never confirmed by the user.
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES profiles(id),
  date TEXT NOT NULL, description TEXT NOT NULL, amount REAL NOT NULL CHECK (amount > 0),
  kind TEXT NOT NULL CHECK (kind IN ('expense','income')), category TEXT NOT NULL,
  auto INTEGER NOT NULL DEFAULT 0, confidence REAL NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_tx_user_date ON transactions(user_id, date);
CREATE TABLE IF NOT EXISTS budgets (
  user_id INTEGER NOT NULL REFERENCES profiles(id), category TEXT NOT NULL, monthly_limit REAL NOT NULL CHECK (monthly_limit > 0),
  PRIMARY KEY (user_id, category)
);

CREATE TABLE IF NOT EXISTS goals (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES profiles(id), name TEXT NOT NULL,
  target REAL NOT NULL CHECK (target > 0), saved REAL NOT NULL DEFAULT 0 CHECK (saved >= 0),
  deadline TEXT, icon TEXT NOT NULL DEFAULT 'savings', created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_goals_user ON goals(user_id);
