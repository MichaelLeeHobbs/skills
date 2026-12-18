# Flood claims explainer

**What it is.** One long page of data journalism: a local newsroom's investigation into whether home insurance claims show floods the official record missed. It is read top to bottom by some and searched by others. It answers: how many floods were missed, how do we know, and how far can the method be trusted?

**Who uses it.** A resident of the valley who followed a link from the newsroom's home page, reading on a phone or a laptop. They are curious and sceptical, and have no training in statistics. Some come back to look up their own district or a year they remember.

**What the job needs**

- N1. Get the main finding from the first screen, with the number that matters.
- N2. Move through a long page knowing where they are, and jump to any part.
- N3. Understand the method well enough to trust or doubt it, without statistics training.
- N4. See the events over the 28 years, and each event on its own.
- N5. Look up one district or one year.
- N6. Know the limits: what the data cannot say.
- N7. Find the sources and how to repeat the work.
- N8. Send someone a link to one part of the page.

Anything beyond these has to earn its place by helping a reader understand and judge the finding.

**Rules**

- One self-contained HTML file: inline CSS and JavaScript, no libraries, no external fonts, images or requests. It works offline in a current Chrome.
- Every fact and number comes from `facts.md`, or is worked out from it. Invent no event, place, person, source or quote.
- It works at 1280 px and at 390 px wide, with mouse, touch and keyboard.
- The newsroom is called The Wenmere Ledger.
