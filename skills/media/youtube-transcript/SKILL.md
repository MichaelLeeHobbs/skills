---
name: youtube-transcript
description: >-
  Get the transcript (captions) of a YouTube video as clean text. Use whenever you need what was said
  in a YouTube video: summarizing or quoting a talk or tutorial, researching a topic from a video,
  pulling a source for a doc, or when the user shares a youtube.com or youtu.be link and wants its
  content. Works where fetching the YouTube page fails (403 or an empty page). Handles manual and
  auto-generated captions, prose or timestamped output, and long videos. Needs yt-dlp. NOT for
  downloading the video or its audio.
---

# YouTube transcript

A plain web fetch of a YouTube page returns a 403 or an empty shell, so get the captions with
[yt-dlp](https://github.com/yt-dlp/yt-dlp), then turn them into text with this skill's script.

## 1. Download the captions

Make a new empty folder for this video, then run (quote the URL, it often contains `&`):

```bash
yt-dlp --skip-download --write-subs --write-auto-subs --sub-langs "en,en-orig" \
  --sub-format "json3/vtt" --write-info-json --no-progress \
  -o "<folder>/%(id)s.%(ext)s" "<youtube url>"
```

- For another language, replace both `en` with its code (`de,de-orig`). Keep the list exact: a pattern
  such as `en-.*` also pulls YouTube's machine translations, and the extra requests get rate-limited.
- yt-dlp accepts any YouTube link form (`watch?v=`, `youtu.be/`, `/shorts/`, `/live/`, `/embed/`) or a
  bare video ID.
- A non-zero exit with a `.json3` or `.vtt` file in the folder is still usable (one of several tracks
  can fail with HTTP 429). With no caption file, run `yt-dlp --list-subs "<url>"`: if it lists a
  regional variant (`en-GB`), rerun with that code; if it lists none, the video has no captions. Say so
  rather than guessing at its content.
- yt-dlp not installed? Ask the user to install it (it is in winget, Homebrew, pip and most package
  managers). An old yt-dlp breaks when YouTube changes; on errors, have it updated before retrying.

## 2. Convert to text

```bash
node <this skill's folder>/scripts/captions-to-text.mjs <folder> [--lang CODE] [--timestamps] [--json] [--out FILE]
```

The script reads local files only. It picks the best caption file for `--lang` (default `en`): the
exact code, then a regional variant (`en-GB`), then the original auto track (`en-orig`), moving to the
next when one holds no text. It reads the
title, channel and length from the `.info.json` beside it. You can also pass one caption file instead
of the folder.

| Flag | Effect |
|---|---|
| `--timestamps`, `-t` | One line per caption, `[M:SS] text`. Default is one paragraph of prose. |
| `--json` | `{id, title, channel, seconds, duration, url, source, file, cues: [{start, text}]}`, `start` in seconds. |
| `--out FILE`, `-o` | Write to a file and print one `Wrote <path> (N words, M cues)` line to stderr. Creates the folder. |
| `--lang CODE` | Caption language to pick, default `en`. |

Text output:

```
# <title>
_<channel> · <length> · <url> · captions: <language>[ (auto-generated)]_

<transcript>
```

| Exit | Meaning | What to do |
|---|---|---|
| 0 | Transcript written. | |
| 1 | No caption text for that language. The message lists the languages present. | Rerun with `--lang` from that list, or report there is no transcript. |
| 2 | Usage error, or a file that is not valid json3 or WebVTT. | Fix the arguments, or download the captions again. |

With `--json`, exits 1 and 2 also print `{error, code, languages}` to stdout.

## Using the transcript

- **Long videos: write to a file.** A 45-minute talk is about 10,000 words. Unless you need every word,
  use `--out <folder>/transcript.md` and search or read the parts you need.
- **Citing a moment:** use `--timestamps` and link `https://youtu.be/<id>?t=<seconds>`.
- **Auto-captions are imperfect:** missing punctuation, misheard names and jargon, no speaker labels.
  The header says `(auto-generated)` when that is the source. Verify names, numbers and URLs before
  relying on them.

## Check

The run worked when the script exits 0 and its output (the `--out` file, or stdout) starts with `# ` followed by the video's title
(or its ID when there was no `.info.json`), and the transcript body is not empty. Exit 1 or 2 means you
have no transcript: report that, never a summary written from the title or description.
