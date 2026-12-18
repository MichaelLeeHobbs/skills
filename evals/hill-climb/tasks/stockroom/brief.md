# Parts stock table

**What it is.** One screen that holds a community bike workshop's parts list as a table people work in: they count stock, fix mistakes, change suppliers and put together an order. It answers: what do we have, what is it worth, and what do we need to order?

**Who uses it.** A volunteer who looks after the parts shelves on a Saturday, with a phone in one hand and a box of parts in the other, or at the workshop laptop afterwards. They know the parts by name and by bin, not by SKU.

**What the job needs**

- N1. See every part, and sort by any column.
- N2. Narrow the list by category, by supplier and to parts below their reorder level, and find a part by name or SKU.
- N3. Change a count, bin or cost in place, and see the change take effect.
- N4. Select several parts and change them together: supplier, category, marked to order, or removed.
- N5. Undo a change made by mistake, including a change to many parts at once.
- N6. See how many parts are shown and what the stock shown is worth.
- N7. Add a new part.
- N8. Take the parts shown away as a file or as text to paste into an email to a supplier.

Anything beyond these has to earn its place by helping keep the shelves stocked.

**Rules**

- One self-contained HTML file: inline CSS and JavaScript, no libraries, no external fonts, images or requests. It works offline in a current Chrome.
- The table starts with the parts in `facts.md`, and every rule comes from there. Invent no part, supplier or price. Changes last while the page is open.
- It works at 1280 px and at 390 px wide, with mouse, touch and keyboard.
- The workshop is called Sprocket Hall.
