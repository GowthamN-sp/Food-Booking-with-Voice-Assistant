# Savora deployment guide

The maintained step-by-step instructions are in [README.md](README.md#deploy-after-reviewing-and-approving-the-source). They cover local MySQL, Neon PostgreSQL, menu export/import, Render Free, Vercel Hobby, Groq Free, Razorpay Test Mode, environment variables and smoke tests.

Use [Backend/.env.production.example](Backend/.env.production.example) as a reference when filling Render environment variables. Never copy real secrets into tracked files. Read [VALIDATION.md](VALIDATION.md) for measured results and remaining manual checks.

The original legacy MySQL upgrader remains available for existing databases; fresh MySQL/PostgreSQL databases now use normal Django migrations. Do not use the old unmanaged-table deployment procedure for a new Neon database.
