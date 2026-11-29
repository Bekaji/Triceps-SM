# Camera, microphone and media permissions

| Permission | Used for | When Triceps asks |
|---|---|---|
| Camera | Recording a video to edit or post; likeness samples | The first time the user taps **Record video** |
| Microphone | Sound in recorded videos; voice-overs; voice samples | The first time the user taps **Record** |
| Photos and videos | Choosing existing media to edit or post | The first time the user taps **Choose from library** |

## Rules
- **Ask at the moment of use, never at launch or install.** iOS, Android (6.0 and later) and browsers all ask at runtime; install-time grants no longer exist. Asking in context is also what app store reviewers expect.
- **Explain first.** Before the system prompt, a short Triceps screen says what the permission is for. The same reasons are in `apps/mobile/app.json`.
- **"Don't allow" is respected.** The feature shows why it can't work and a button to open Settings. Nothing else in the app is blocked.
- **Nothing records in the background.** The camera and microphone are on only while the record screen is open, with a visible recording indicator.
- **The web needs HTTPS.** Browsers only allow camera and microphone on secure pages.
- **Voice and likeness samples** also need signed consent (see CONSENT.md), separate from the device permission.

Code: `apps/mobile/lib/permissions.ts` (iOS and Android), `apps/web/lib/capture.ts` (browser).
