# Payback screen

**What it is.** One screen for someone who pays by use for a hosted AI model and is thinking of buying a computer to run a model at home instead. It answers: how long until the computer has paid for itself, and can it run a model that is good enough?

**Who uses it.** A curious buyer with a price in front of them. They know what they pay for and roughly what they do with AI. They may not know what a token is.

**What the job needs**

- N1. Pick a computer and how much memory it has.
- N2. Use the price they were actually quoted instead of the list price.
- N3. Say how much they use AI in a day, in terms they can answer.
- N4. Pick a model that fits in that computer's memory, knowing how good it is compared with the hosted one.
- N5. Set their own electricity price.
- N6. See the payback time, and see it change as they change things.
- N7. See how the money moves over time, not only the final number.
- N8. Send the result to someone else.

Anything beyond these has to earn its place by helping with the same decision.

**Rules**

- One self-contained HTML file: inline CSS and JavaScript, no libraries, no external fonts, images or requests. It works offline in a current Chrome.
- Every number comes from `facts.md` or is worked out from it with the formulas there. Invent no machine, model, price or rating.
- It works at 1280 px and at 390 px wide, with mouse, touch and keyboard.
- The product is called Evenkeel.
