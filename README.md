# Advocate Diary Pro

Multi-advocate court case diary (sold to advocates). Separate from the private family app.

- Website: Netlify site `advocate-diary-pro` (https://advocate-diary-pro.netlify.app)
- Database + server functions: Supabase project `advocate-diary-pro` (Mumbai)

## Accounts
- **Admin**: creates advocate accounts, switches them on/off, resets passwords, views any advocate's cases (read-only). First-time setup at `/setup` (works once, only for the email in `admin_emails`).
- **Advocate**: own diary only. Must set own password at first login.
- **Clerk**: signs in on the Clerk tab with the advocate's email + clerk password set by the advocate.

## AI
Each advocate adds their own key (Claude, ChatGPT, Gemini, DeepSeek, Grok, Mistral, OpenRouter) in Settings. Keys are stored encrypted (`ai_secrets`, server-only). Used for Ask AI, smart Excel import and Data Cleanup.

## Files
- `supabase/schema.sql` — tables, security rules, functions
- `supabase/functions/*` — server functions (`_shared` = common code + AI providers)
- `src/lib/smartImport.ts` — reads any Excel layout and converts rows
