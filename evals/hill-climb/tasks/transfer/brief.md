# Send-money screen

**What it is.** One screen, in steps, for sending money from the United States to a person abroad. It answers: how much will they get, what does it cost, when will it arrive, and did I give the right details?

**Who uses it.** Someone sending money abroad for the first time, to family or to a person they pay. They know how much they want to send or how much the other person needs. They have the recipient's bank details in a message, typed the way that person wrote them.

**What the job needs**

- N1. Say how much to send, either as what they pay or as what the recipient gets, and see the other amount worked out.
- N2. Pick the country the money goes to. The currency follows from it.
- N3. See the fee, the rate and the exact amount the recipient gets, before going further.
- N4. Choose how they pay, and see how that changes the fee and when the money arrives.
- N5. Enter the recipient's details, with only the fields that country needs, and be told at once when a detail has the wrong shape.
- N6. Go back and change an earlier answer without typing the later ones again.
- N7. Check everything on one review step, including when it will arrive, then send.
- N8. Get a reference to track the transfer.

Anything beyond these has to earn its place by helping the money reach the right person at a cost the sender understands.

**Rules**

- One self-contained HTML file: inline CSS and JavaScript, no libraries, no external fonts, images or requests. It works offline in a current Chrome.
- Every rate, fee, limit and format comes from `facts.md`. Invent no country, currency, fee or rule. Nothing is really sent.
- It works at 1280 px and at 390 px wide, with mouse, touch and keyboard.
- The product is called Ferrylane.
