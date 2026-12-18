# Facts: send-money screen

All names, rates and fees are made up for this exercise.

## Sending

- Money is sent in US dollars only, from $10 to $10,000 in one transfer.
- The rate is guaranteed for 24 hours from the review step.

## Where it can go

| Country | Currency | 1 US dollar buys |
|---|---|---|
| Mexico | Mexican peso (MXN) | 17.20 |
| Philippines | Philippine peso (PHP) | 56.40 |
| India | Indian rupee (INR) | 83.10 |
| United Kingdom | Pound sterling (GBP) | 0.79 |
| Germany | Euro (EUR) | 0.92 |
| Kenya | Kenyan shilling (KES) | 129.00 |

## How the sender pays

| Pay by | Fee | Arrives |
|---|---|---|
| Bank transfer | $0.99 + 0.45% of the amount sent | in 2 working days |
| Debit card | $0.99 + 1.10% of the amount sent | within an hour |
| Credit card | $0.99 + 2.90% of the amount sent | within an hour |

## Formulas

- Fee = fixed part + percentage x amount sent, rounded to the cent.
- Recipient gets = (amount sent - fee) x rate, rounded to two decimals.
- When the sender starts from what the recipient gets: amount sent = (recipient gets / rate + fixed part) / (1 - percentage), rounded up to the next cent.

Worked example: $500 to Germany by debit card. The fee is $0.99 + $5.50 = $6.49, and the recipient gets ($500 - $6.49) x 0.92 = 454.03 EUR.

## What the recipient's bank needs

Every recipient needs their full name as their bank has it. Email is optional. Spaces and dashes the sender types are ignored when the shape is checked.

| Country | Details | Shape |
|---|---|---|
| Mexico | CLABE | 18 digits |
| Philippines, to a bank | Bank: BDO, BPI, Metrobank or Landbank; account number | 10 to 12 digits |
| Philippines, to a mobile wallet | Wallet: GCash or Maya; mobile number | 11 digits starting 09 |
| India | IFSC; account number | IFSC: 4 letters, then 0, then 6 letters or digits. Account: 9 to 18 digits |
| United Kingdom | Sort code; account number | Sort code: 6 digits, shown as 12-34-56. Account: 8 digits |
| Germany | IBAN | DE followed by 20 digits |
| Kenya | M-Pesa mobile number | 10 digits starting 07 or 01 |

## After sending

The sender gets a tracking reference: FL- followed by 8 digits.
