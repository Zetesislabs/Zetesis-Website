# Zetesis platform worker

Serves **platform.zetesislabs.com**: a plain chat interface for students, plus class forms.
The chat's behaviour comes from the system prompt in `src/system-prompt.js`. Admins can
override it from `/admin` (saved versions live in D1; the newest wins).

This replaced the Decision Engineering studio on the same Cloudflare Worker in December 2026.
The studio's code is archived in `legacy/` and is no longer deployed. Its D1 tables are left as
they were; migration `0009_chat_platform.sql` only adds new tables. The studio's old routes on
zetesislabs.com and the instructor host now redirect to the platform.

## What students see

- `/`: the model opens the case automatically. Returning students resume the latest chat.
  **Continue case** advances without recording an invented student answer. **Forms** shows how many open forms
  the student has not filled in yet.
- `/responses`: the forms open at that moment. `/responses/<form>` opens one directly.
  Older links such as `/test-1` redirect there.
- `/how-to-use`: narrated, captioned Patty Joint example and one-page handout.

Students join with their email and the class code. The email is their identity:
joining again with the same email (on any device) signs in to the same chats and responses.
Emails are not verified, so anyone with the class code could type a classmate's email.

## Forms

Defined in `src/forms.js`: `test-1` (1A), `test-1b`, `test-2` (2A), `self-review` (2B), `focus-group`.

The class has five separate forms. Access times remain editable from Admin. The first
chat message is a case opening, not a student response. Test 1A is the student's
own submission. Finish & summarise posts the current conversation ID to
`/api/forms/test-1b/summarise`. It writes only the 1B summary and its source marker,
never the solo fields. The old summary path remains an alias for open tabs.
1B has independent revisions, access and exports. Other forms make no model calls.

- `GET /api/forms`: the forms open now, with the student's status on each.
- `GET /api/forms/:slug`: one open form and the student's saved answers.
- `POST /api/forms/:slug`: creates the student's response (201) or updates it (200), except read-only 1B.
  Every submission is also kept in `form_response_revisions`.
- A form that is not open returns 403 for both GET and POST.

A form is open while `opens_at <= now` and `closes_at` is empty or later than now
(`form_access` table; times are ISO 8601 UTC). No row means closed. Set the times on the
**Access** tab in `/admin` (shown in the viewer's time zone), or with SQL:

```sql
INSERT INTO form_access (form, opens_at, closes_at, updated_at)
VALUES ('test-1', '<opens, e.g. YYYY-MM-DDTHH:MM:00.000Z>', '<closes, or NULL>', strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT(form) DO UPDATE SET opens_at = excluded.opens_at, closes_at = excluded.closes_at, updated_at = excluded.updated_at;
```

## Admin (`/admin`)

- One tab per form: live responses (each student's current answers), a hide-names mode and a
  large-text mode for discussing answers in class, a CSV of current answers and a CSV of every
  version.
- **Access**: open and close times per form, plus Open now and Close now.
- **Chats**: every student's transcripts, and a JSON export of all chats.
- **System prompt**: edit the prompt; changes reach students within about 15 seconds.

## Secrets

- `OPENAI_API_KEY`: already set on this Worker.
- `PLATFORM_CLASS_CODE`: the code students type to join.
- `PLATFORM_ADMIN_KEY`: the key for `/admin`.

Never commit either code or course material to this public repository. For a preview, use
`wrangler versions upload --secrets-file <private-file> --preview-alias mock`, not
`secret put` (which deploys). Add the course material through Admin > System prompt.
Confirm the saved prompt includes the current teaching instructions: it replaces the default.

## Model and limits

Set in `wrangler.toml`: `CHAT_MODEL` (GPT-6.3 Astra, low reasoning effort, no fallback),
per-student and per-day spending limits, and standard input, cached input and output rates.
The app checks recorded spend before each turn; it cannot see the provider's credit balance.

## Deploy

```sh
npx wrangler d1 export zetesis_decision_manifold_studio --remote --output backup.sql
npx wrangler d1 migrations apply zetesis_decision_manifold_studio --remote
npx wrangler deploy
```

## Local development

```sh
node test/class-platform.mjs
npm run migrate:local
npm run dev
```

`npm run dev` uses canned model replies (`AGENT_API_MODE=fixture`), the class code `local-class`
and the admin key `local-admin`.
