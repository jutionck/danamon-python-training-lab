# Banking Practice Dataset: Data Dictionary

Synthetic data for the Python for AI Architects module. **Not real customer data.**
All names, ids, and amounts are randomly generated. Amounts are in Indonesian Rupiah (IDR).

## customers.csv  (500 rows)
| column | type | notes |
|---|---|---|
| customer_id | str | primary key, e.g. `C0001` |
| name | str | random Indonesian name |
| segment | str | Retail / Priority / Private / SME |
| region | str | one of 8 cities |
| join_date | date | ISO `YYYY-MM-DD` |
| age | int | 19 to 72 |

## accounts.csv  (1,018 rows)
| column | type | notes |
|---|---|---|
| account_id | str | primary key, e.g. `A00001` |
| customer_id | str | foreign key to customers |
| account_type | str | Savings / Checking / Credit / Loan |
| balance | float | IDR |
| open_date | date | ISO |
| status | str | active / dormant / closed |

## transactions.csv  (8,000 rows)
| column | type | notes |
|---|---|---|
| txn_id | str | primary key, e.g. `T000001` |
| account_id | str | foreign key to accounts |
| timestamp | datetime | `YYYY-MM-DD HH:MM:SS` |
| amount | float* | IDR. **~1% of rows are intentionally messy** (blank, or a thousands-separated string like `1,250,000.00`) for error-handling practice |
| currency | str | always `IDR` |
| merchant_category | str | grocery, transport, dining, ... (a few blanks on purpose) |
| channel | str | mobile / atm / web / branch / pos |
| is_fraud | int | 0 / 1 (~2% positive) |

\* `amount` is deliberately not fully clean so participants practise `try/except` parsing.
