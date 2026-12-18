# Facts: flood claims explainer

All places, people, organisations and figures are made up for this exercise.

## The question

Can home insurance claims show floods that the official record missed? The Wenmere valley keeps a flood register, written by the regional council from reports made at the time. People in the valley say some floods never made it in. This piece tests that with 28 years of claims.

## The data

- **Claims.** Wenmere Mutual, the valley's largest home insurer, gave every water-damage claim from 1 January 1998 to 31 December 2025: the day the damage happened and the district. No names or addresses. 18,940 claims in all.
- **The register.** The Wenmere Flood Register, 1998 to 2025, published by the regional council: each flood's date and the districts it reached.
- **Checks.** Rain gauge records from the valley's river authority, hail reports from its three weather stations, and the archive of the local newspaper, the Wenmere Courier.

## The districts

| District | Homes | Share insured with Wenmere Mutual |
|---|---|---|
| Ashcombe | 14,200 | 41% |
| Brayton Mill | 9,800 | 36% |
| Corran | 6,100 | 44% |
| Dunsley | 11,500 | 33% |
| Eskby | 4,300 | 39% |
| Fellside | 3,900 | 35% |

Across the valley, about 38% of homes are insured with Wenmere Mutual.

## The method, step by step

1. Count water-damage claims for each district and day.
2. Flag a day in a district when its claims are at least 5 times the median of the 30 days before it, and at least 12. The median is the middle value, so one bad day before does not raise the bar much. The 12 stops a quiet district being flagged for 3 claims instead of none.
3. Join flagged days that fall within 3 days of each other, in the same or a neighbouring district, into one event.
4. Check each event against the register: it is in the register when the register has a flood within 3 days of it in at least one of its districts.
5. For events not in the register, look for other evidence: 40 mm of rain or more in a day at a gauge in the district, a hail report, or a Courier story about flooding within a week.
6. Drop events caused by hail: hail damages roofs and windows and shows up in claims the same way.

## What it found

- 64 flagged days, joined into 34 events.
- 3 events were hail, leaving 31 floods.
- 19 of the 31 are in the register. 12 are not.
- Of those 12, 8 are confirmed another way: 5 by Courier stories and 3 by rain gauges. 4 have no other evidence and stay unconfirmed.
- The 12 missing floods were smaller: 264 claims between them, against 3,062 for the 19 in the register.
- Every flood in the register from 1998 to 2025 was found by the method.

## Every event

| # | First day | Districts | Days flagged | Most claims in a day | Claims in all | Cause | In the register | Other evidence |
|---|---|---|---|---|---|---|---|---|
| 1 | 1998-10-27 | Brayton Mill, Corran | 3 | 46 | 98 | flood | yes |  |
| 2 | 1999-06-12 | Eskby | 1 | 14 | 14 | flood | no | none found |
| 3 | 2000-11-03 | Ashcombe, Brayton Mill, Dunsley | 4 | 133 | 301 | flood | yes |  |
| 4 | 2000-11-29 | Corran | 2 | 31 | 52 | flood | yes |  |
| 5 | 2001-08-18 | Dunsley | 1 | 19 | 19 | hail | n/a | hail at Dunsley weather station |
| 6 | 2002-07-30 | Fellside | 2 | 22 | 37 | flood | no | rain gauge: 61 mm in 3 hours at Fellside Moor |
| 7 | 2004-01-09 | Brayton Mill | 2 | 27 | 44 | flood | yes |  |
| 8 | 2005-09-14 | Ashcombe | 1 | 16 | 16 | flood | no | newspaper: cellars flooded on Mill Lane |
| 9 | 2007-06-25 | Corran, Dunsley | 3 | 58 | 121 | flood | yes |  |
| 10 | 2007-07-21 | Corran | 2 | 24 | 41 | flood | no | newspaper: river over the footbridge at Corran Ford |
| 11 | 2008-01-17 | Eskby, Fellside | 2 | 29 | 47 | flood | yes |  |
| 12 | 2009-05-26 | Dunsley | 1 | 13 | 13 | flood | no | none found |
| 13 | 2009-11-19 | Ashcombe, Brayton Mill, Corran, Dunsley | 5 | 212 | 488 | flood | yes |  |
| 14 | 2010-08-03 | Ashcombe | 1 | 21 | 21 | hail | n/a | hail at Ashcombe weather station |
| 15 | 2011-02-11 | Brayton Mill | 2 | 25 | 39 | flood | no | rain gauge: 74 mm in a day at Brayton weir |
| 16 | 2012-04-28 | Dunsley, Eskby | 2 | 33 | 58 | flood | yes |  |
| 17 | 2012-09-24 | Corran | 1 | 18 | 18 | flood | yes |  |
| 18 | 2012-11-21 | Ashcombe | 2 | 37 | 61 | flood | yes |  |
| 19 | 2013-07-05 | Fellside | 1 | 12 | 12 | flood | no | none found |
| 20 | 2014-02-07 | Ashcombe, Brayton Mill | 2 | 49 | 83 | flood | yes |  |
| 21 | 2015-12-05 | Ashcombe, Brayton Mill, Corran, Dunsley, Eskby | 4 | 268 | 702 | flood | yes |  |
| 22 | 2015-12-26 | Brayton Mill, Corran | 2 | 71 | 119 | flood | yes |  |
| 23 | 2016-06-23 | Dunsley | 1 | 17 | 17 | flood | no | newspaper: school closed by flooding on Dunsley Road |
| 24 | 2017-08-09 | Eskby | 1 | 15 | 15 | hail | n/a | hail at Eskby weather station |
| 25 | 2018-03-02 | Corran | 1 | 14 | 14 | flood | yes |  |
| 26 | 2019-06-10 | Ashcombe, Dunsley | 2 | 41 | 70 | flood | yes |  |
| 27 | 2019-11-08 | Brayton Mill | 1 | 20 | 20 | flood | no | rain gauge: 58 mm in 6 hours at Brayton weir |
| 28 | 2020-02-16 | Ashcombe, Brayton Mill, Corran, Dunsley, Eskby, Fellside | 3 | 241 | 590 | flood | yes |  |
| 29 | 2021-07-13 | Fellside | 1 | 13 | 13 | flood | no | none found |
| 30 | 2021-10-30 | Corran, Dunsley | 2 | 38 | 66 | flood | yes |  |
| 31 | 2022-08-17 | Ashcombe | 1 | 26 | 26 | flood | no | newspaper: flash flood through the market square |
| 32 | 2023-10-20 | Brayton Mill, Corran | 2 | 44 | 79 | flood | yes |  |
| 33 | 2024-01-02 | Eskby, Fellside | 2 | 30 | 51 | flood | yes |  |
| 34 | 2025-09-06 | Dunsley | 1 | 16 | 16 | flood | no | newspaper: houses on Beck Lane flooded |

## Three missing floods

- **Corran, 21 July 2007.** A month after a flood that did make the register, a summer storm put the river over the footbridge at Corran Ford. The Courier ran a photograph. 41 claims over two days. The council's report for that summer lists only the June flood.
- **Brayton Mill, 11 February 2011.** The gauge at Brayton weir recorded 74 mm of rain in a day. 39 claims, most from the streets below the weir. No report reached the council.
- **Ashcombe, 17 August 2022.** A flash flood ran through the market square in under an hour. 26 claims in a day. Shopkeepers told the Courier nobody came to look.

## What the method cannot see

- Floods that damage fewer than 12 insured homes in a district on one day.
- Homes not insured with Wenmere Mutual: about 62% of the valley. Renters often insure only their belongings, and many have no insurance.
- Damage not claimed for: claims below the excess, or households afraid their premium will rise.
- Boundaries: Brayton Mill and Corran were redrawn in 2011. Claims before then were moved to the new districts by postcode, which may place a few homes wrongly.
- It cannot say how deep a flood was or how many homes it reached, only that claims rose.

## How to repeat it

The claims table, the register as a table and the analysis code are published with the piece, so anyone can rerun it. Changing the threshold from 5 times to 4 times finds 6 more events, all small; changing it to 6 times loses 2 of the 12 missing floods.

## Words a reader may not know

- **Median:** the middle value when the numbers are put in order.
- **Excess:** the part of a claim the household pays itself.
- **Register:** the council's official list of floods.

## Credits

Reporting and analysis by the data desk of The Wenmere Ledger. Published 4 March 2027.
