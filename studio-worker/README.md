# Zetesis platform worker

Serves **platform.zetesislabs.com**: a plain chat interface for students and a few class forms.
All of the chat's behaviour comes from the system prompt in `src/system-prompt.js`. Admins can
override it from `/admin` (saved versions live in D1; the newest wins).

This replaced the Decision Engineering studio on the same Cloudflare Worker in December 2026.
The studio's code is archived in `legacy/` and is no longer deployed. Its D1 tables are left as
they were; migration `0007_chat_platform.sql` only adds new tables. The studio's old routes on
zetesislabs.com and the instructor host now redirect to the platform.

## Pages

- `/`: the chat. Students join once with their name, UNI or email, and the class code.
- `/test-1`, `/test-2`, `/self-review`, `/focus-group`: class forms. Edit them in `src/forms.js`.
- `/admin`: live form responses (with a hide-names and large-text mode for discussing answers in
  class), CSV downloads, chat transcripts and a JSON export, and the system prompt editor.

## Secrets (set with `npx wrangler secret put <NAME>`)

- `OPENAI_API_KEY`: already set on this Worker.
- `PLATFORM_CLASS_CODE`: the code students type to join.
- `PLATFORM_ADMIN_KEY`: the key for `/admin`.

Never commit either code to this repository: it is public.

## Model and limits

Set in `wrangler.toml`: `CHAT_MODEL` (default `gpt-5.5`, low reasoning effort), a fallback model,
per-student and per-day spending caps, and token prices used to track spend.

## Deploy

```sh
npx wrangler d1 export zetesis_decision_manifold_studio --remote --output backup.sql
npx wrangler d1 migrations apply zetesis_decision_manifold_studio --remote
npx wrangler deploy
```

## Local development

```sh
npm run migrate:local
npm run dev
```

`npm run dev` uses canned model replies (`AGENT_API_MODE=fixture`), the class code `local-class`
and the admin key `local-admin`.
