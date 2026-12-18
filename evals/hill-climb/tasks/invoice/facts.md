# Facts: invoice editor

All names, addresses, prices and tax rules are made up for this exercise.

## The firm

Larkspur Joinery Ltd, 4 Mill Yard, Ashby Fold AF3 2LT. Tax number AF 482 1907 33. Prices are in pounds sterling (£). The next invoice number is INV-0142, and each new invoice takes the next number.

## Customers

| Customer | Contact | Address | Terms | Tax |
|---|---|---|---|---|
| Hollins & Wray Architects | Priya Hollins | 22 Canal Street, Ashby Fold AF1 4RD | 30 days | standard |
| Joan Okafor | | 9 Larch Close, Brindle AF7 1QS | due on receipt | standard |
| Ashby Fold Primary School | Business manager | School Lane, Ashby Fold AF2 8NN | 14 days | standard |
| Brindle Housing Co-operative | Tom Esk | 3 Station Row, Brindle AF7 3PL | end of the following month | standard |
| Vandermeer Interieur BV | Lotte Vandermeer | Kade 14, 2311 AB Leidwijk, Netherlands | 30 days | reverse charge |

A new customer needs a name and an address. Terms default to 30 days and tax to standard.

## Price list

| Code | Item | Unit | Price | Tax rate |
|---|---|---|---|---|
| W-OSW | Oak sash window, made to measure | each | 1,240.00 | standard |
| W-PCW | Painted casement window, made to measure | each | 680.00 | standard |
| D-OFD | Oak front door, made to measure | each | 1,850.00 | standard |
| D-INT | Internal door, fitted | each | 310.00 | standard |
| S-STR | Softwood staircase, straight flight | each | 2,400.00 | standard |
| K-BAS | Oak kitchen base unit | each | 420.00 | standard |
| F-SKR | Oak skirting board | metre | 18.50 | standard |
| F-ARC | Oak architrave set | set | 46.00 | standard |
| L-DAY | Fitting, one joiner | day | 280.00 | standard |
| L-HLF | Fitting, one joiner | half day | 150.00 | standard |
| L-SRV | Site survey and measure | each | 95.00 | standard |
| E-DRF | Draught-proofing | window | 65.00 | reduced |
| E-SEC | Secondary glazing panel | each | 210.00 | reduced |
| T-DEL | Delivery within 20 miles | each | 45.00 | standard |
| T-WST | Waste removal | load | 60.00 | standard |

A free-text line has a description, a unit, a price and a tax rate the user chooses.

## Tax

- Standard rate 20%. Reduced rate 5%, for energy-saving work only. Zero rate 0%.
- A reverse-charge customer is charged 0% on every line, and the invoice must carry the words "Reverse charge: the customer accounts for the tax."

## Rules

- Line amount = quantity x unit price x (1 - discount), rounded to the penny. Discount is a percentage from 0 to 100.
- Line tax = line amount x the line's tax rate, rounded to the penny. Tax is shown as a total for each rate.
- Total = sum of line amounts + sum of line tax. Balance due = total - deposits paid.
- Quantities may have up to two decimal places, and must be above zero.
- Due date: the invoice date plus the days in the terms; "due on receipt" is the invoice date; "end of the following month" is the last day of the month after the invoice date.
- An invoice needs a customer, an invoice date and at least one line, and every line needs a description, a quantity above zero and a price of 0 or more. A deposit cannot be more than the total.
- An invoice is a draft until it is marked as sent. A sent invoice cannot be edited.

Worked example: 2 internal doors and half a day of fitting, standard rate, no discount. Lines £620.00 and £150.00, tax at 20% £154.00, total £924.00.
