# Advocate Diary — private

Private case diary for Mr. Rakesh Arora. Only his Google account (Advocate mode) and one clerk login can open it.

- **Setup:** see [SETUP.md](SETUP.md)
- **Stack:** React + Vite (hosted on Netlify), Supabase (database, login, server functions)
- **Database rules:** `supabase/schema.sql`
- **Server functions:** `supabase/functions/` (AI Assistant, AI Cleanup, clerk password)

## Modes
| Feature | Advocate | Clerk |
|---|---|---|
| View all cases, search, print | ✅ | ✅ |
| See Vakil names (lists, search, filter, AI) | ✅ | ❌ hidden |
| Change date / reserve / declared / missing / reactivate | ✅ | ✅ |
| WhatsApp messages (opens WhatsApp; you press Send) | ✅ | ✅ |
| AI Assistant | ✅ | ✅ |
| Add / edit / delete cases | ✅ | ❌ |
| Trash, History & Undo, Data Cleanup, Settings | ✅ | ❌ |

## Local development
```
cp .env.example .env   # fill in your Supabase URL and anon key
npm install
npm run dev
```
