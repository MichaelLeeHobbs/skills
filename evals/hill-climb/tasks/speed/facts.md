# Facts: speed feel screen

All names and figures are made up for this exercise.

## Computers

Memory is what a model can use. Bandwidth sets writing speed. Reading speed is in tokens a second for an 8B model at 4-bit.

| Computer | Kind | Memory | Bandwidth | Reading speed |
|---|---|---|---|---|
| Alder Mini 24 | small desktop | 18 GB | 120 GB/s | 450 |
| Alder Studio 64 | desktop | 48 GB | 410 GB/s | 1,400 |
| Alder Studio 128 | desktop | 96 GB | 820 GB/s | 2,600 |
| Birch Laptop 32 | laptop | 24 GB | 270 GB/s | 900 |
| Cedar Card 16 | graphics card | 15 GB | 450 GB/s | 5,200 |
| Cedar Card 24 | graphics card | 23 GB | 940 GB/s | 9,800 |
| Cedar Card 32 | graphics card | 31 GB | 1,790 GB/s | 16,000 |

## Models

Size is the download size at 4-bit. Active size is the part read for each token written. It is smaller than the size for the Lite models, which is why they are fast.

| Model | Size | Active size | Billions of parameters |
|---|---|---|---|
| Finch 8B | 5 GB | 5 GB | 8 |
| Heron 14B | 9 GB | 9 GB | 14 |
| Heron 32B | 19 GB | 19 GB | 32 |
| Osprey 35B Lite | 21 GB | 3 GB | 35 |
| Osprey 80B Lite | 46 GB | 5 GB | 80 |
| Condor 120B | 70 GB | 70 GB | 120 |

## Compression

| Level | Size and active size, against 4-bit | What it trades away |
|---|---|---|
| 8-bit | x 1.9 | almost nothing lost, half the speed |
| 5-bit | x 1.2 | very little lost |
| 4-bit | x 1.0 | a small loss, the usual choice |
| 3-bit | x 0.8 | noticeable mistakes on hard questions |

## Formulas

- Fits when size + 2 GB is no more than the computer's memory.
- Writing speed = bandwidth / active size x 0.65, in tokens a second, capped at 220.
- Delay before the first word = 0.25 s + tokens in the question / (reading speed x 8 / billions of parameters).
- A token is about four characters of English.

Worked example: Finch 8B, 4-bit, on Alder Mini 24 writes 15.6 tokens a second.

## Measured or estimated

These four were measured, all at 4-bit. Every other speed is estimated.

| Computer | Model | Measured tokens a second |
|---|---|---|
| Alder Mini 24 | Finch 8B | 17 |
| Alder Studio 64 | Osprey 35B Lite | 71 |
| Cedar Card 24 | Finch 8B | 118 |
| Cedar Card 24 | Heron 32B | 34 |

## Example questions

| Name | Tokens in the question | Length of the answer |
|---|---|---|
| Short chat | 40 | 180 tokens |
| Explain some code | 900 | 350 tokens |
| Summarise a long report | 12,000 | 300 tokens |
