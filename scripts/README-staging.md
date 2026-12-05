# Pilot Book staging bootstrap

This script creates two disposable test accounts and their regulatory profiles in the isolated staging project only.

## Safety
- The script refuses to run unless `SUPABASE_URL` is exactly `https://osotssamisglowbcwfaj.supabase.co`.
- It requires an administrative secret key in a local environment variable.
- Never commit the secret key, put it in source code, or paste it into ChatGPT.
- Generated passwords are printed once to the terminal. Save them in a password manager.
- The script creates users with confirmed email addresses and creates matching rows in `public.pilot_profiles`.

## Run on Windows PowerShell

1. In Supabase Dashboard, open the **pilot-book-staging** project → **Project Settings → API Keys**.
2. Copy the project's **Secret key** (or legacy `service_role` key, if that is what the dashboard offers). Do not use the publishable key.
3. Open PowerShell in the repository root.
4. Set the environment variables for this PowerShell window only:

```powershell
$env:SUPABASE_URL = "https://osotssamisglowbcwfaj.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY = Read-Host "Paste the staging Secret/service_role key"
node .\scripts\create-staging-test-users.mjs
Remove-Item Env:\SUPABASE_SERVICE_ROLE_KEY
```

The script creates:
- `pilot.faa.test@pilotbook.dev` — FAA profile
- `pilot.easa.test@pilotbook.dev` — EASA profile

Save both generated passwords securely. Do not run the script a second time unless you first intentionally remove/recreate the test users in the staging Auth dashboard.
