# Authentication setup (V35)
Nothing here needs doing until you decide to publish.

## Email (working, code unchanged from V34)
Supabase Auth handles sign-up, the confirmation email, login and password reset. Links return to `https://batamarkoz.ir/`.
Manual setting before publishing: Supabase > Authentication > URL Configuration: Site URL `https://batamarkoz.ir`,
Redirect URLs include `https://batamarkoz.ir/`. Keep older URLs while you still use them.
Supabase's built-in email sender is heavily rate limited: set up your own SMTP sender before inviting users.

## Phone (built, switched off)
Browser -> Supabase creates the code -> "Send SMS" hook (`supabase/functions/send-sms`) -> provider -> user types code -> Supabase checks it.
`phoneAuth: false` in `supabase-config.js` keeps sending disabled. The provider call is not written, so the hook always fails.
That switch only controls this app: keep the Phone provider OFF in the Supabase dashboard until step 5.

## When you buy SMS service
Ask Payamoon for: official API documentation for OTP/pattern SMS, API key or username/password, sender number,
approved message pattern and its ID, IP restrictions, and whether servers outside Iran can call their API.
1. A developer writes `sendWithProvider` from that documentation (errors must fail; finish within 5 seconds).
2. `supabase functions deploy send-sms --no-verify-jwt`
3. Dashboard > Authentication > Hooks > Send SMS (HTTPS): function URL, generate the secret.
4. `supabase secrets set SEND_SMS_HOOK_SECRET="v1,whsec_..."` and the provider credentials. Never in browser files.
5. Enable the Phone provider (confirmation on, 6 digits, short expiry) and set a low hourly SMS limit.
   Do not enable CAPTCHA: the app sends no captcha token, so email login would break.
6. Test your own number, set `phoneAuth: true`, raise VERSION in `sw.js`, run `python3 extras/tools/lock_version.py`, upload.

## Linking email and mobile
With `phoneAuth: true`, Account & sync offers "Add mobile number" (code by SMS) or "Add email" (confirmation email).
The same account and data are kept. Supabase refuses a number or email already used elsewhere; accounts are never merged.
Keep "Confirm email" and "Secure email change" on. A phone-first user who adds an email sets a password with "Reset password".
Merging two EXISTING accounts is not implemented. Linking has not been run against real Supabase.
