# Voice and likeness consent

Triceps can create voice-overs and short videos in a user's own voice and likeness. That power is easy to misuse, so the rules are built into the code (`packages/ai/src/consent.ts`), not only into policy:

1. **Self only.** A likeness profile belongs to one user and can be used only for that user's own connected accounts.
2. **Explicit, signed consent.** Before training, the user reads the consent statement and types their full name. Triceps stores the statement version and a timestamp.
3. **Checked on every use.** `assertConsent` runs before every voice or video generation. It fails if consent is missing, revoked, outdated, or belongs to another user.
4. **Revocable.** Revoking consent removes the sample references and the provider model ID. Phase 1 adds deletion of the stored files and the provider-side model.
5. **Disclosure.** Generated media carries an "AI-generated with Triceps" label, so the user can meet each platform's AI-content disclosure rules.
6. **Under 60 seconds.** Scripts are measured before rendering, and any render that comes back at 60 seconds or longer is rejected.

Phase 1 adds liveness and identity checks on uploaded samples (the user reads a randomly generated phrase), so that people cannot upload recordings of someone else.
