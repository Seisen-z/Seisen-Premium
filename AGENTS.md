# Seisen Premium: agent notes

## Pushing to GitHub
- Remote is `origin` (https://github.com/Seisen-z/Seisen-Premium.git), branch `main`.
- `GITHUB_TOKEN` is in `.env.local` (git-ignored). Use it for pushes; never print it, commit it, or write it into git config or the remote URL.
- Git reports "dubious ownership" for this folder, so pass the exception per command instead of changing global config:

```bash
T=$(grep -m1 '^GITHUB_TOKEN=' .env.local | cut -d= -f2- | tr -d '\r"')
AUTH=$(printf 'x-access-token:%s' "$T" | base64 -w0)
git -c "safe.directory=E:/Website/Seisen Premium" -c "http.extraheader=Authorization: Basic $AUTH" push origin main
```

- Only stage the files you changed (`git add app lib components ...`), never `.env*`.

## Premium pricing and keys
- Plans live in `lib/premium-plans.ts` (weekly 4.99, monthly 11.99, lifetime 19.99 EUR). PayPal, crypto, Robux, the premium page, checkout and the home page all read from it.
- Keys come from Junkie (`lib/server/junkie.ts`, env `JUNKIE_API_KEY` / `JUNKIE_PROVIDER_ID` / `JUNKIE_SERVICE_ID`). Validity per tier is set there; lifetime has no expiry.
- Old tier names (quarterly, semiannual, annual) are kept in email, client dashboard and db code only so existing orders still display.
- Stock is per tier in admin → Store; a tier with 0 stock shows "Out of stock".
