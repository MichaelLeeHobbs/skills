# Session planner

**What it is.** One screen where the manager of a climbing gym plans next week's classes on a calendar, mostly by dragging them. It answers: what runs when, where and with whom, and does the week work for every instructor and room?

**Who uses it.** The gym's manager, at the front desk computer between customers or on a phone on the gym floor. They know the instructors and the rooms well. They are interrupted often and come back to the screen halfway through a change.

**What the job needs**

- N1. See the week at a glance: what is on, in which room, and who teaches it.
- N2. Move a session to another time or day by dragging it, and also without a mouse.
- N3. Change how long a session lasts by dragging its end.
- N4. Put the sessions still waiting for a slot onto the week.
- N5. See a clash before or as they drop a session: an instructor or room already busy, or a time outside an instructor's hours or the gym's opening hours. Know why it clashes.
- N6. Look at one day as well as the whole week, and get around the week on a phone.
- N7. Open a session to see and change its details, such as the room or the instructor.
- N8. See each instructor's hours for the week, as the plan changes.

Anything beyond these has to earn its place by helping the week run without clashes.

**Rules**

- One self-contained HTML file: inline CSS and JavaScript, no libraries, no external fonts, images or requests. It works offline in a current Chrome.
- The week starts with the sessions in `facts.md`, and every rule comes from there. Invent no session, instructor, room or rule. Changes last while the page is open.
- It works at 1280 px and at 390 px wide, with mouse, touch and keyboard.
- The gym is called Basecamp Wall.
