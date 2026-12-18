# Facts: parts stock table

All names, parts and prices are made up for this exercise.

## Rules

- A part is below its reorder level when it has fewer on hand than its reorder level. A part at its reorder level is not below it.
- Stock value = on hand x unit cost. Costs are in US dollars.
- A SKU is two letters for the category, a dash and three digits, and no two parts share one. A bin is a letter and a digit.
- Counts are whole numbers from 0 up. Costs are from $0.01 up, to the cent.
- Changing a count sets Last counted to today's date.
- Suppliers: Northgate Cycle Supply, Pellam Parts, Orrin & Daughters.
- Categories and their SKU letters: Brakes BR, Tyres and tubes TT, Drivetrain DT, Cables CB, Lights LT, Bearings BG, Workshop supplies CN.
- A part marked to order stays marked until someone clears it. None are marked at the start.

## Parts

| SKU | Part | Category | Bin | On hand | Reorder at | Unit cost | Supplier | Last counted |
|---|---|---|---|---|---|---|---|---|
| BR-101 | Rim brake pads, road | Brakes | A1 | 18 | 10 | $3.40 | Pellam Parts | 2027-02-01 |
| BR-102 | Rim brake pads, V-brake | Brakes | A1 | 6 | 12 | $2.90 | Pellam Parts | 2027-02-08 |
| BR-103 | Disc brake pads, resin | Brakes | A2 | 9 | 10 | $7.80 | Pellam Parts | 2027-02-15 |
| BR-104 | Disc brake pads, sintered | Brakes | A2 | 14 | 8 | $9.60 | Northgate Cycle Supply | 2027-02-22 |
| BR-105 | Disc rotor 160 mm | Brakes | A3 | 3 | 4 | $18.50 | Pellam Parts | 2027-02-03 |
| BR-106 | Disc rotor 180 mm | Brakes | A3 | 5 | 4 | $21.00 | Northgate Cycle Supply | 2027-02-10 |
| BR-107 | Brake levers, flat bar, pair | Brakes | A4 | 2 | 3 | $14.20 | Orrin & Daughters | 2027-02-17 |
| BR-108 | Hydraulic brake bleed kit | Brakes | A4 | 1 | 1 | $32.00 | Northgate Cycle Supply | 2027-02-24 |
| TT-201 | Inner tube 700c, Presta valve | Tyres and tubes | B1 | 22 | 15 | $4.10 | Northgate Cycle Supply | 2027-02-05 |
| TT-202 | Inner tube 700c, Schrader valve | Tyres and tubes | B1 | 11 | 10 | $3.90 | Northgate Cycle Supply | 2027-02-12 |
| TT-203 | Inner tube 26 in, Schrader valve | Tyres and tubes | B2 | 7 | 10 | $3.60 | Orrin & Daughters | 2027-02-19 |
| TT-204 | Inner tube 29 in, Presta valve | Tyres and tubes | B2 | 9 | 8 | $4.80 | Pellam Parts | 2027-02-26 |
| TT-205 | Tyre 700 x 28c | Tyres and tubes | B3 | 6 | 6 | $19.00 | Northgate Cycle Supply | 2027-02-07 |
| TT-206 | Tyre 26 x 2.1 | Tyres and tubes | B3 | 4 | 4 | $17.50 | Orrin & Daughters | 2027-02-14 |
| TT-207 | Puncture patch kit | Tyres and tubes | B4 | 30 | 20 | $1.20 | Orrin & Daughters | 2027-02-21 |
| TT-208 | Tyre levers, set of 3 | Tyres and tubes | B4 | 12 | 10 | $2.50 | Pellam Parts | 2027-02-02 |
| DT-301 | Chain, 8-speed | Drivetrain | C1 | 10 | 8 | $9.90 | Northgate Cycle Supply | 2027-02-09 |
| DT-302 | Chain, 10-speed | Drivetrain | C1 | 5 | 6 | $16.40 | Northgate Cycle Supply | 2027-02-16 |
| DT-303 | Chain, 11-speed | Drivetrain | C1 | 4 | 4 | $21.80 | Pellam Parts | 2027-02-23 |
| DT-304 | Cassette 8-speed 11-32 | Drivetrain | C2 | 3 | 3 | $18.90 | Orrin & Daughters | 2027-02-04 |
| DT-305 | Cassette 11-speed 11-34 | Drivetrain | C2 | 1 | 2 | $39.00 | Northgate Cycle Supply | 2027-02-11 |
| DT-306 | Chain quick links, pair | Drivetrain | C3 | 25 | 15 | $2.20 | Pellam Parts | 2027-02-18 |
| DT-307 | Freewheel 6-speed | Drivetrain | C3 | 2 | 2 | $12.60 | Orrin & Daughters | 2027-02-25 |
| DT-308 | Bottom bracket 68 mm | Drivetrain | C4 | 3 | 2 | $15.70 | Northgate Cycle Supply | 2027-02-06 |
| CB-401 | Brake inner cable | Cables | D1 | 40 | 25 | $1.10 | Orrin & Daughters | 2027-02-13 |
| CB-402 | Gear inner cable | Cables | D1 | 35 | 25 | $0.95 | Orrin & Daughters | 2027-02-20 |
| CB-403 | Brake housing 5 mm, per metre | Cables | D2 | 18 | 20 | $1.80 | Pellam Parts | 2027-02-01 |
| CB-404 | Gear housing 4 mm, per metre | Cables | D2 | 22 | 20 | $2.10 | Pellam Parts | 2027-02-08 |
| CB-405 | Cable end crimps, bag of 50 | Cables | D3 | 4 | 3 | $3.00 | Orrin & Daughters | 2027-02-15 |
| LT-501 | Front light, USB | Lights | E1 | 8 | 5 | $11.50 | Northgate Cycle Supply | 2027-02-22 |
| LT-502 | Rear light, USB | Lights | E1 | 3 | 5 | $8.90 | Northgate Cycle Supply | 2027-02-03 |
| LT-503 | Reflector set | Lights | E2 | 15 | 10 | $2.40 | Orrin & Daughters | 2027-02-10 |
| BG-601 | Headset bearings 1-1/8 in | Bearings | F1 | 4 | 3 | $13.20 | Pellam Parts | 2027-02-17 |
| BG-602 | Hub bearing balls 1/4 in, bag | Bearings | F1 | 6 | 4 | $2.80 | Orrin & Daughters | 2027-02-24 |
| BG-603 | Pedal bearing set | Bearings | F2 | 2 | 3 | $6.40 | Pellam Parts | 2027-02-05 |
| CN-701 | Chain lube 100 ml | Workshop supplies | G1 | 12 | 8 | $5.60 | Northgate Cycle Supply | 2027-02-12 |
| CN-702 | Degreaser 1 L | Workshop supplies | G1 | 3 | 4 | $9.20 | Northgate Cycle Supply | 2027-02-19 |
| CN-703 | Grease tub 500 g | Workshop supplies | G2 | 5 | 3 | $11.80 | Pellam Parts | 2027-02-26 |
| CN-704 | Disposable gloves, box of 100 | Workshop supplies | G2 | 2 | 2 | $7.50 | Orrin & Daughters | 2027-02-07 |
| CN-705 | Shop rags, bag | Workshop supplies | G3 | 6 | 4 | $4.20 | Orrin & Daughters | 2027-02-14 |

At the start, 11 parts are below their reorder level, and the stock is worth $2,045.75.
