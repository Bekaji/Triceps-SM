# How we build Triceps

## The loop
1. **Pick the next milestone** from [ROADMAP.md](ROADMAP.md).
2. **Branch** from `main`: `feat/m<N>-<short-name>` (for example `feat/m2-linkedin`).
3. **Build with tests.** API tests run against a real Postgres database, not mocks.
4. **Check locally:** `pnpm typecheck && pnpm test`.
5. **Push and open a pull request.** CI must be green.
6. **Review.** The product owner checks the behaviour, and a second reviewer (human or Claude) checks the code.
7. **Merge to `main`.** `main` always works.

## Milestones
| # | Milestone | Done when |
|---|---|---|
| M1 | Accounts and database | Users sign up and log in; posts, accounts and skills persist; tokens are encrypted. |
| M2 | LinkedIn live | A real user connects LinkedIn and a scheduled post appears on their profile. |
| M3 | Web dashboard | Log in, brand setup, composer with AI drafts, calendar, analytics page. |
| M4 | X, Meta, TikTok | Each goes live as its platform app review is approved. |
| M5 | Media studio | Images, then consented voice, then videos under 60 seconds. |
| M6 | Mobile and scale | Expo app, skills editor, teams, billing. |

## Running in parallel (not code)
- Submit the **Meta App Review** and **TikTok Content Posting API** audit as early as possible.
- Have a lawyer review the **consent statement**, privacy policy and terms.

## Rules
- Never commit secrets. `.env` is git-ignored, and `.env.example` documents every variable.
- Database changes are new files in `packages/db/migrations`. Never edit a migration that has shipped.
- Every query that reads user data is scoped to the signed-in user.
