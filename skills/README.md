# skills

One folder per skill, grouped into areas. The `skills` CLI walks this tree and installs each folder
containing a `SKILL.md` into whichever agents it detects, so the grouping is for humans browsing the repo
and costs nothing at install time. Skills are addressed by name, not path:

```bash
npx skills add MichaelLeeHobbs/skills --skill postmortem
```

## The areas

| Area | What goes here |
|---|---|
| `operations/` | Running things that are already live. Incidents, investigations, audits, infrastructure health. |
| `agent-workflow/` | Directing the agent itself. Delegation, context files, orchestration. Meta-work rather than the work. |
| `clean-room/` | Specifying a system you can observe but must not copy. Reverse-engineering by operating the thing, capturing behaviour without transcribing implementation. |
| `requirements/` | Keeping a Software Requirements Specification in the repo: writing it, challenging it, proving it. |
| `media/` | Getting usable text out of video and other media. |

Add an area when three skills want it, or when one skill names a mode of work no existing area covers.
`clean-room/` and `media/` are the second case: specifying from observation, without copying
implementation, and turning media into text are jobs no other area covers.

Required shape and the rules every skill follows: [../AGENTS.md](../AGENTS.md).
