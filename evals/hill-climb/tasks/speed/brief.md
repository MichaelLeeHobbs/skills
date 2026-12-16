# Speed feel screen

**What it is.** One screen that lets someone feel how fast an AI model would answer on a computer they do not own yet. They pick a computer and a model, press go, and watch an answer arrive at that speed.

**Who uses it.** Someone about to spend money on a computer for running AI at home. "34 tokens a second" means little to them. Watching text appear does.

**What the job needs**

- N1. Pick a computer.
- N2. Pick a model, and be told when it will not fit on that computer.
- N3. Pick how much the model is compressed, and understand what that trades away.
- N4. Choose what to ask: a ready-made example or their own words.
- N5. Watch the answer arrive at the speed and after the delay that setup would have.
- N6. Put two setups side by side and run them together.
- N7. Know whether a speed was measured or estimated.
- N8. Read the numbers behind what they just felt.

Anything beyond these has to earn its place by helping with the same decision.

**Rules**

- One self-contained HTML file: inline CSS and JavaScript, no libraries, no external fonts, images or requests. It works offline in a current Chrome.
- Every number comes from `facts.md` or is worked out from it with the formulas there. Invent no computer, model or speed.
- It works at 1280 px and at 390 px wide, with mouse, touch and keyboard.
- The product is called Tempo.
