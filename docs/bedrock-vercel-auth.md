# Wiring Bedrock authentication on Vercel

## Why this document exists

The app supports two AI providers, switched at runtime by the `AI_PROVIDER`
env var:

- `anthropic` (default) — talks to `api.anthropic.com` with an
  `ANTHROPIC_API_KEY`. Works anywhere a single env var is set.
- `bedrock` — talks to Amazon Bedrock's Converse API. Requires **AWS
  credentials**, not a single API key.

On your laptop, Bedrock authentication is easy because you have an AWS SSO
session cached in `~/.aws/sso/`. On Vercel there is no such cache, no
`~/.aws`, and no way to interactively log in. So if you want
`AI_PROVIDER=bedrock` to work in production, you have to give the Vercel
serverless runtime a way to obtain AWS credentials at request time.

This document explains the three realistic options and recommends one.

## What "AWS credentials" actually means

When code calls Bedrock through the AWS SDK, the SDK needs three things in
its environment (or equivalent):

1. An **access key ID** — like a username.
2. A **secret access key** — like a password.
3. (Optional) A **session token** — proves the access key is a temporary,
   freshly-issued one.

These can be either:

- **Long-lived** — created once in the IAM console, never expire. Easy to
  set up but high blast radius if they leak. Anyone with the pair can call
  Bedrock as you until you rotate them.
- **Short-lived** — issued just-in-time by AWS STS (Security Token Service)
  in exchange for proof of identity (an SSO session, an OIDC token, etc.).
  Expire within minutes to hours. If they leak, the damage window is tiny.

The decision below is really: how does Vercel prove identity to AWS so it
can be issued short-lived credentials, or do we just hand it long-lived
ones?

## The three options

### Option A — Long-lived IAM user credentials (simplest, weakest)

Create an IAM user dedicated to this app, attach a Bedrock-only policy,
generate an access key pair, paste both values into Vercel as environment
variables. The SDK picks them up automatically.

| Pros | Cons |
|---|---|
| 15-minute setup, zero new AWS infrastructure | Credentials never expire — if they leak, attacker has Bedrock access until you rotate |
| Works the same way locally and in prod | You must remember to rotate periodically (90 days is a common policy) |
| Reuses concepts you already know (IAM users, env vars) | Two long-lived secrets per environment to manage in Vercel |

When this is acceptable: low-traffic apps, prototypes, single maintainer,
no compliance pressure. Probably fine for Spice & Advice today.

### Option B — IAM Roles Anywhere (medium effort, medium strength)

AWS Roles Anywhere lets workloads outside AWS authenticate using **X.509
client certificates**. Vercel holds a private key/cert, presents it to AWS
STS, receives short-lived credentials in return. No long-lived AWS keys
ever live in Vercel.

Honestly, this is more friction than OIDC for our use case. Roles Anywhere
shines when the caller can't speak OIDC but can hold a cert (think: VMs in
on-prem datacenters, IoT devices). Vercel can speak OIDC natively, so
Option C is strictly better.

Mentioning it here only so you don't waste time investigating it.

### Option C — OIDC federation from Vercel to AWS (recommended long-term)

Vercel's serverless runtime can mint an **OIDC token** that proves it's
running a deploy of your project. AWS STS can be configured to trust
Vercel's OIDC issuer and exchange that token for **short-lived AWS
credentials** scoped to an IAM role you define. The SDK in the route then
uses those credentials transparently.

Net effect: no AWS keys exist anywhere outside AWS. Vercel proves its own
identity per request. Credentials expire in ~1h.

| Pros | Cons |
|---|---|
| No long-lived AWS secrets in Vercel | One-time AWS setup is ~30 min the first time you do it |
| Per-request, short-lived credentials — leak window measured in minutes | Slightly more moving parts to debug if it breaks |
| Standard pattern: GitHub Actions, GitLab, CircleCI, Vercel all support it | Requires a recent enough Vercel plan with OIDC enabled (check Vercel project settings) |
| Auditable: every credential issuance shows up in AWS CloudTrail with the OIDC subject (which Vercel project + env) | |

## Recommendation

- **Right now, today, while traffic is low and you're the only user:**
  Option A is acceptable. Create a dedicated IAM user, scope its policy
  tightly (Bedrock `Converse` + `InvokeModel` on `anthropic.*` model ARNs
  only), set the env vars on Vercel, flip `AI_PROVIDER=bedrock`. Plan
  to rotate the keys every 90 days.
- **Before any meaningful production traffic:** migrate to Option C.

There is no shame in shipping Option A first and migrating later — the
code does not change at all. The AWS SDK's credential chain picks up env
vars the same way it picks up OIDC-federated credentials. Only Vercel's
env settings and AWS IAM change.

## Recommended rollout: dual-provider with Anthropic default

The safest production rollout is to set up **both** providers in Vercel
but leave `AI_PROVIDER` unset, so the deployed app uses Anthropic by
default. Bedrock keys sit ready but inactive. You can flip to Bedrock
later by adding `AI_PROVIDER=bedrock` and redeploying; you can roll back
just as fast by deleting that env var.

### Phase 1 — Anthropic on Vercel (5 min, immediate)

1. Generate an Anthropic API key at
   <https://console.anthropic.com/settings/keys>. Set a monthly usage
   limit so the bill is bounded.
2. In Vercel Project → Settings → Environment Variables, add:
   - `ANTHROPIC_API_KEY` = `sk-ant-...` (Sensitive on, Production + Preview)
3. Redeploy the latest production deployment.
4. Verify by opening a recipe in the deployed app and clicking "Improve
   this recipe" — should return suggestions in 5–15 s.

After this phase, testers can use both AI features on the deployed URL.

### Phase 2 — Add Bedrock credentials, leave them dormant (20 min)

Do everything in **Option A — concrete steps** above, **except** for
setting `AI_PROVIDER`. Specifically, set these Vercel env vars:

- `AWS_ACCESS_KEY_ID` (Sensitive)
- `AWS_SECRET_ACCESS_KEY` (Sensitive)
- `AWS_REGION` = `us-west-2`
- `BEDROCK_MODEL_ID` = `us.anthropic.claude-sonnet-4-5-20250929-v1:0`

**Do not** set `AI_PROVIDER`. With it unset, the route handler resolves
to Anthropic and ignores the AWS vars entirely. No redeploy needed at
this point — the env vars are inert until used.

### Phase 3 — Switch to Bedrock (1 min, whenever you're ready)

1. Add Vercel env var: `AI_PROVIDER` = `bedrock` (Production + Preview).
2. Redeploy.
3. Verify the AI endpoints work; check Vercel runtime logs for
   `provider: "bedrock"` tagged errors if anything fails.

### Rolling back from Bedrock to Anthropic

- Delete the `AI_PROVIDER` env var (or set it to `anthropic`).
- Redeploy.
- Anthropic takes over immediately. No code change, no AWS work.

This is the recovery path if Bedrock has a regional outage or you hit a
rate-limit issue that doesn't apply to the Anthropic direct API.

## Option A — concrete steps

1. **In the AWS console (account `829182231932`, or wherever production
   should run; can be the same as the dev `claude` profile or a separate
   prod account):**
   - IAM → Users → Create user. Name: `spice-and-advice-bedrock-prod`.
   - Skip console access; this is a programmatic-only user.
   - Attach an inline policy:
     ```json
     {
       "Version": "2012-10-17",
       "Statement": [{
         "Effect": "Allow",
         "Action": [
           "bedrock:InvokeModel",
           "bedrock:InvokeModelWithResponseStream",
           "bedrock:Converse",
           "bedrock:ConverseStream"
         ],
         "Resource": [
           "arn:aws:bedrock:us-west-2::foundation-model/anthropic.*",
           "arn:aws:bedrock:us-west-2:*:inference-profile/us.anthropic.*"
         ]
       }]
     }
     ```
   - Create access key for that user. Copy both values into a secret store.
2. **In the Vercel project settings → Environment Variables:**
   - `AI_PROVIDER` = `bedrock`
   - `AWS_REGION` = `us-west-2`
   - `AWS_ACCESS_KEY_ID` = (paste from step 1)
   - `AWS_SECRET_ACCESS_KEY` = (paste from step 1)
   - `BEDROCK_MODEL_ID` = `us.anthropic.claude-sonnet-4-5-20250929-v1:0`
   - Scope these to `Production` (and optionally `Preview` if you want PRs
     to hit Bedrock too).
3. **Redeploy.** The route should now use Bedrock in production.
4. **Set a calendar reminder** to rotate the access key every 90 days.

## Option C — concrete steps (do this later)

High-level, with links to authoritative docs rather than copy-pasting them
here (those steps change as Vercel/AWS update their UIs):

1. **Enable OIDC for your Vercel project.** Vercel docs:
   <https://vercel.com/docs/security/secure-backend-access/oidc>
2. **In AWS IAM, create an OIDC identity provider** pointing at Vercel's
   issuer URL (e.g. `https://oidc.vercel.com`). Trust audience = your
   Vercel account ID.
3. **Create an IAM role** with the same Bedrock policy as Option A. Its
   trust policy allows the OIDC provider to assume the role, and uses a
   `Condition` on `sub` to scope assumption to a specific Vercel
   project/environment (so previews can't impersonate prod).
4. **In Vercel, set env vars:**
   - `AI_PROVIDER` = `bedrock`
   - `AWS_REGION` = `us-west-2`
   - `AWS_ROLE_ARN` = the IAM role you just created
   - `AWS_WEB_IDENTITY_TOKEN_FILE` is set automatically by Vercel's OIDC
     integration in many setups; otherwise inject the OIDC token via
     `AWS_WEB_IDENTITY_TOKEN` per Vercel's docs.
   - `BEDROCK_MODEL_ID` = `us.anthropic.claude-sonnet-4-5-20250929-v1:0`
5. **No `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`.** That's the
   point.
6. **Verify in AWS CloudTrail:** every Bedrock call shows up as an
   `AssumeRoleWithWebIdentity` followed by `Converse`, attributed to the
   role you created.

## What does *not* change in either option

- `src/lib/ai/bedrock.ts` — uses the SDK's default credential provider
  chain, which picks up env vars, OIDC, SSO, instance roles, all
  identically.
- `src/lib/ai/provider.ts` — only reads `AI_PROVIDER`, `AWS_REGION`,
  `BEDROCK_MODEL_ID`.
- The `claude` SSO profile you use locally — that keeps working
  independently. Local dev and prod auth are fully decoupled.

## Cost note

Bedrock charges per input/output token, billed to whichever AWS account
owns the IAM identity. If your prod IAM user lives in a different account
than your dev `claude` profile, prod usage shows up on that account's
bill. Worth knowing if you're sharing an account with someone or have a
budget alert configured.
