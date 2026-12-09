# Setup guide — Advocate Diary (private app)

You do this once. Take it step by step; each step says exactly where to click.
**Never paste any secret key or password into a chat.**

---

## Part A — Supabase (the database)

### A1. Copy two values you will need later
Supabase → your project → **Project Settings → API** (or **Data API**).
Note down:
- **Project URL** (looks like `https://abcd1234.supabase.co`)
- **anon public** key (long text starting `eyJ...`). This one is safe to put in the website.

Do **not** copy the `service_role` key anywhere.

### A2. Create the tables and security rules
1. Supabase → **SQL Editor** → **New query**.
2. Open `supabase/schema.sql` from this repository, copy everything, paste it in.
3. Click **Run**. It should say *Success*.

### A3. Turn on "Sign in with Google"
**In Google Cloud** (console.cloud.google.com, signed in with any Google account you control):
1. Top bar → **Select a project → New project** → name it `Advocate Diary` → Create.
2. Menu → **APIs & Services → OAuth consent screen** (may be called *Google Auth Platform*).
   - User type: **External**. App name: `Advocate Diary`. Support email: yours. Save.
   - Under **Audience / Publishing status**, click **Publish app** (only basic email/profile is used, so no review is needed).
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**
   - Application type: **Web application**
   - **Authorized redirect URIs → Add URI:** `https://YOUR-PROJECT.supabase.co/auth/v1/callback`
     (use your Project URL from A1 + `/auth/v1/callback`)
   - Create. Keep the **Client ID** and **Client secret** window open.

**Back in Supabase:**
4. **Authentication → Sign In / Providers → Google** → turn **on**, paste Client ID and Client secret → Save.
5. **Authentication → Sign In / Providers → Email**: leave it ON and keep **Confirm email ON** (the clerk login uses it).

### A4. Upload the three server functions
For each folder in `supabase/functions/` (`ai-assistant`, `cleanup-suggest`, `set-clerk-password`):
1. Supabase → **Edge Functions → Deploy a new function → Via Editor**.
2. Name it **exactly** like the folder (e.g. `ai-assistant`).
3. Delete the sample code, paste the whole `index.ts` from that folder → **Deploy**.

### A5. Add the Gemini key (for AI Assistant & AI Cleanup)
Supabase → **Edge Functions → Secrets** (or *Manage secrets*) → **Add new secret**
- Name: `GEMINI_API_KEY`
- Value: your key from aistudio.google.com → Save.

---

## Part B — Netlify (the website)

1. Netlify → **Add new site → Import an existing project → GitHub** → choose `rakesh-diary`.
2. Build settings fill in automatically (from `netlify.toml`). Before deploying, open **Environment variables** and add:
   - `VITE_SUPABASE_URL` = Project URL from A1
   - `VITE_SUPABASE_ANON_KEY` = anon public key from A1
3. Click **Deploy**. When done you get an address like `https://something.netlify.app`.
   You can rename it: **Site configuration → Change site name** (e.g. `rakesh-diary`).

### B2. Tell Supabase the website address
Supabase → **Authentication → URL Configuration**
- **Site URL:** your Netlify address (e.g. `https://rakesh-diary.netlify.app`)
- **Redirect URLs → Add URL:** the same address.

---

## Part C — First use

1. Open the Netlify address → **Advocate → Sign in with Google** with `advrakesharoraajm@gmail.com`.
   Any other Google account is refused.
2. **Settings → Copy cases from old app.** Wait until it says how many were copied
   (the old app had about 3,449). The old app is only read, never changed.
3. Check **Court Diary** numbers look right.
4. **Settings → Clerk login** → set a clerk password (8+ characters).
5. Try **Clerk** on the login screen with that password.
6. Check the WhatsApp message text in **Settings**.

When your dad is happy, the old Lovable app can be switched off. After that, delete
`src/lib/oldApp.ts` and the "Copy cases from old app" button.

---

## What is protected, and how
| | |
|---|---|
| Only Dad's Google account (and the clerk) can log in | The database blocks every other account from even being created |
| Data can't be read with the public key | Database rules check who is logged in on every request |
| Clerk can't edit details, delete, undo or open Settings | Checked by the database, not only hidden on screen |
| No passwords inside the website code | Google sign-in + server-checked clerk password |
| Mistakes can be undone | History & Undo (30 days), Trash (30 days) |
| Idle screen | Auto logout after 30 minutes of no use |
