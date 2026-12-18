# Invoice editor

**What it is.** The screen a small joinery firm uses to write an invoice: a dense working screen for someone who fills it in many times a week. It answers: what do we bill this customer, how much tax is on it, and what do they still owe?

**Who uses it.** The firm's office manager, at a desk with a keyboard, sometimes on a phone in a customer's hallway. They know the customers and the price list. They want to move fast with the keyboard and never send an invoice with a wrong total.

**What the job needs**

- N1. Pick the customer, which brings in their address, payment terms and tax treatment, or add a new customer without leaving the invoice.
- N2. Add lines from the price list or as free text, each with quantity, unit, unit price, discount and tax rate.
- N3. Group lines under headings, and put a note between lines.
- N4. See the subtotal, the discounts, the tax at each rate and the total change as they type.
- N5. Set the invoice date and see the due date that the terms give, and change the terms for this invoice.
- N6. Record a deposit already paid and see the balance due.
- N7. Be stopped before saving an invoice with a missing or wrong field, told which field and why.
- N8. Save a draft, see the invoice as the customer will, and mark it as sent.

Anything beyond these has to earn its place by getting a correct invoice out sooner.

**Rules**

- One self-contained HTML file: inline CSS and JavaScript, no libraries, no external fonts, images or requests. It works offline in a current Chrome.
- Every customer, price, tax rate and rule comes from `facts.md`. Invent no customer, item, price or rate. Nothing is really sent.
- It works at 1280 px and at 390 px wide, with mouse, touch and keyboard.
- The product is called Tallyworks.
