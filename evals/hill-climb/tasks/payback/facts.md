# Facts: payback screen

All names and figures are made up for this exercise.

## Computers

| Computer | Memory options and list price | Memory a model can use | Watts while working | Speed factor |
|---|---|---|---|---|
| Alder Mini | 24 GB $899, 48 GB $1,499 | 75% | 60 | 1.0 |
| Alder Studio | 64 GB $2,699, 128 GB $4,299 | 75% | 150 | 2.4 |
| Birch Laptop | 32 GB $2,199, 64 GB $2,999 | 75% | 80 | 1.6 |
| Cedar Tower | 24 GB $2,349, 48 GB $4,099 | 95% | 420 | 4.0 |

## Models to run at home

Speed is in tokens written per second at speed factor 1.0. Multiply by the computer's factor. Quality is a score out of 100.

| Model | Memory needed | Speed at 1.0 | Quality | Good at |
|---|---|---|---|---|
| Finch 8B | 7 GB | 42 | 41 | quick chat, short summaries |
| Heron 14B | 12 GB | 26 | 52 | writing, translation |
| Heron 32B | 24 GB | 13 | 63 | coding help, long documents |
| Osprey 35B Lite | 26 GB | 48 | 60 | coding help, fast answers |
| Osprey 80B Lite | 52 GB | 30 | 69 | coding with an agent |
| Condor 120B | 78 GB | 11 | 76 | hard questions |

## Hosted models they may pay for today

Price is per million tokens, read / written.

| Hosted model | Price | Quality |
|---|---|---|
| Nimbus Small | $0.30 / $1.20 | 62 |
| Nimbus | $2.00 / $8.00 | 78 |
| Nimbus Max | $5.00 / $20.00 | 88 |

## How people use it

A token is about three quarters of a word. Read share is how much of the total the model reads instead of writes.

| Kind of use | Typical tokens a day | Read share |
|---|---|---|
| Chatting and questions | 50,000 | 67% |
| Writing and drafting | 40,000 | 33% |
| Summarising documents | 300,000 | 90% |
| Coding help | 500,000 | 80% |
| Coding with an agent | 3,000,000 | 94% |

## Formulas

- Hosted cost a day = tokens read x read price + tokens written x written price.
- Home hours a day = tokens written / (model speed x speed factor) / 3600. Reading is counted as free.
- Electricity a day = hours x watts / 1000 x price per kWh. The default is $0.17 per kWh.
- Saving a day = hosted cost - electricity. Payback days = price paid / saving a day.
- If the saving is zero or less, it never pays for itself. If home hours pass 24, the computer cannot keep up.

Worked example: Alder Mini 24 GB at $899, Heron 14B, coding help at 500,000 tokens a day, replacing Nimbus, $0.17 per kWh. Hosted cost is $1.60 a day, electricity about $0.01, payback about 566 days, or 1.5 years.
