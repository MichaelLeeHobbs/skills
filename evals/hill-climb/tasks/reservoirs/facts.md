# Facts: reservoir dashboard

All places and figures are made up for this exercise.

## What it covers

Water stored in the reservoirs of Avelland, a country of 12 regions, for the week ending Sunday 14 March 2027. The figures are updated every Monday by 10:00; the next update is Monday 22 March 2027.

## Regions

The tile column and row place each region on a 4 by 4 grid map of the country, column 0 in the west and row 0 in the north. Empty cells are sea. Capacity is in gigalitres (GL): one gigalitre is a billion litres. "Full" is the share of capacity holding water.

| Region | Tile column | Tile row | Capacity (GL) | Full now | Normal for this week | Full a week ago | Full a year ago |
|---|---|---|---|---|---|---|---|
| Highcairn | 1 | 0 | 412 | 71% | 80% | 69% | 84% |
| Northmarch | 2 | 0 | 655 | 58% | 78% | 57% | 81% |
| Saltmere | 3 | 0 | 188 | 83% | 82% | 84% | 79% |
| Westfold | 0 | 1 | 520 | 74% | 79% | 73% | 88% |
| Ridgeway | 1 | 1 | 930 | 61% | 81% | 60% | 83% |
| Coldharbour | 2 | 1 | 305 | 49% | 77% | 50% | 72% |
| Easthaven | 3 | 1 | 240 | 86% | 84% | 85% | 80% |
| Tarnside | 1 | 2 | 710 | 77% | 80% | 75% | 85% |
| Midvale | 2 | 2 | 1,180 | 69% | 79% | 70% | 82% |
| Lowmoor | 0 | 2 | 275 | 52% | 76% | 54% | 71% |
| Brackenhurst | 1 | 3 | 390 | 80% | 78% | 79% | 76% |
| Southreach | 2 | 3 | 460 | 66% | 75% | 64% | 77% |

## Status

Status comes from how far "full now" is from "normal for this week", in percentage points:

| Difference from normal | Status |
|---|---|
| -5 or above | Normal |
| below -5, down to -15 | Below normal |
| below -15, down to -25 | Drought watch |
| below -25 | Drought |

## The whole country

National figures weight each region by its capacity: the water held in all regions over the capacity of all regions, to one decimal place. This week the country is 67.9% full against a normal of 79.1%, a difference of -11.2 points: below normal. A week ago it was 67.3% full, and a year ago 81.1%.

## The past 12 months, the whole country

| Month end | Full | Normal |
|---|---|---|
| March 2026 | 82% | 80% |
| April 2026 | 83% | 82% |
| May 2026 | 81% | 81% |
| June 2026 | 77% | 78% |
| July 2026 | 71% | 74% |
| August 2026 | 64% | 70% |
| September 2026 | 58% | 67% |
| October 2026 | 57% | 68% |
| November 2026 | 60% | 72% |
| December 2026 | 63% | 76% |
| January 2027 | 65% | 79% |
| February 2027 | 67% | 80% |

## Method

- Normal for a week is the median of that same week's figure over the 30 years 1997 to 2026: the middle value, so one very wet or very dry year does not move it much.
- Each region's figure is the water held in all its reservoirs over their total capacity, measured on Sunday at midnight.
- Readings come from the National Water Office of Avelland. A region with a missing reading shows last week's figure and says so. This week every reading arrived.
