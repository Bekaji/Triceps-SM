# Video editor

Users edit short videos inside Triceps before publishing: trim, reorder, speed, text, captions, music, voice-over, looks and format. It works the same on web and mobile.

## What users can do

| Feature | Status |
|---|---|
| Trim and split clips, reorder them, delete them | Engine ✅ · UI M5 |
| Speed per clip, 0.5x to 2x | Engine ✅ · UI M5 |
| Fade in from black | Engine ✅ · UI M5 |
| Text overlays: position, box or outline, colour, start and end time; wraps and resizes to fit | Engine ✅ · UI M5 |
| Captions, timed text at the bottom | Engine ✅ · UI M5 |
| Auto-captions from speech | M5 (speech-to-text provider) |
| Music track and voice-over track with their own volume; mute original sound | Engine ✅ · UI M5 |
| Voice-over in the user's own voice | M5, consent-gated (see CONSENT.md) |
| Looks: warm, cool, mono, vivid | Engine ✅ · UI M5 |
| Format: 9:16, 1:1, 4:5, 16:9 with smart crop | Engine ✅ (centre crop) · subject-aware crop later |
| AI assists: cut silences, suggest a hook, pick the best 30s | M5+ |
| Stickers, transitions between clips, keyframed motion | Later |

## How it works

```
 App (web or mobile)                         API                      Render worker
 ───────────────────                         ───                      ─────────────
 Upload clips ───────────────────────────►  store original  ────────► probe (length, size, sound)
 Edit: live preview from the                save edit project
 original files + the edit project ──────►  (JSON, versioned)
 Tap Export ─────────────────────────────►  queue render job ───────► FFmpeg → MP4 (H.264/AAC)
                                                                      check: under 60s, right size
 Preview the final ◄─────────────────────── render ready ◄────────── store result
 Schedule ───────────────────────────────►  Publish head
```

- **Edits never change the originals.** An edit is a small JSON document (`packages/video/src/project.ts`), so undo, versions and "edit again later" come for free.
- **Preview is live in the app** from the original clips plus the edit project. Only Export renders a real file.
- **Rendering happens on the server with FFmpeg** (`packages/video/src/render.ts`). Phones vary too much for reliable on-device encoding, and the maintained mobile FFmpeg wrapper was retired in 2025.
- **Every render is checked:** the project is validated first (trims inside the source, text inside the timeline, under 60 seconds), the output is cut just under 60 seconds whatever happens, and the result is measured with `ffprobe` afterwards.
- **Safe with user input:** FFmpeg runs without a shell, user text is written to files rather than placed in the filter graph, and file paths with special characters are refused.

## Music

Platforms don't let other apps use their in-app licensed music libraries. Triceps offers:
1. A royalty-free music library licensed for social use (vendor to be chosen).
2. The user's own audio, which they confirm they have the rights to.

Users who want a trending platform sound add it in the platform's own app after publishing. Triceps says this clearly in the editor.

## Output

1080 × 1920 (9:16) by default, H.264 + AAC in MP4 with fast start, 30 fps, always under 60 seconds. AI-generated parts are labelled for platform disclosure rules.
