This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## AI provider configuration

Two API routes call a Claude model:

- `POST /api/recipe-improve` — recipe improvement suggestions (text in, JSON out)
- `POST /api/import-recipe-photo` — recipe extraction from images (multimodal)

Both routes go through `src/lib/ai/provider.ts`, which selects an implementation
at runtime based on the `AI_PROVIDER` environment variable. The selection is
**additive and backwards compatible** — leaving `AI_PROVIDER` unset preserves
the previous behavior exactly.

| `AI_PROVIDER` | Implementation | Required env |
| --- | --- | --- |
| _unset_ or `anthropic` (default) | Anthropic Messages API directly | `ANTHROPIC_API_KEY`; optional `ANTHROPIC_MODEL` |
| `bedrock` | Anthropic Claude via Amazon Bedrock Converse | AWS credentials (SDK default chain), optional `AWS_REGION` (default `us-west-2`), optional `BEDROCK_MODEL_ID` (default `us.anthropic.claude-sonnet-4-5-20250929-v1:0`) |

### Local development with Bedrock

```bash
export AI_PROVIDER=bedrock
export AWS_PROFILE=your-sso-profile     # must have bedrock:InvokeModel + Converse
export AWS_REGION=us-west-2
aws sso login --profile "$AWS_PROFILE"
npm run dev
```

The SDK will use the SSO session cached in `~/.aws/sso`. No long-lived AWS
keys live in the app.

### Production / Vercel with Bedrock — known gap

Vercel does not have access to your local SSO cache. To run with
`AI_PROVIDER=bedrock` in production you need one of:

1. **Static IAM user credentials** stored as Vercel env vars
   (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`). Long-lived; rotate
   regularly. Acceptable for low-traffic apps; not preferred.
2. **AWS IAM Roles Anywhere** with X.509 client certs, or
3. **OIDC federation from Vercel to AWS** (preferred long-term — short-lived
   credentials, no static keys). Requires setting up an AWS IAM identity
   provider for Vercel's OIDC issuer.

Until one of these is in place for the deployed environment, leave
`AI_PROVIDER` unset in Vercel so production keeps using the existing
`ANTHROPIC_API_KEY` path.

### Image format note

Bedrock's Converse API supports JPEG, PNG, WEBP, and GIF only. The photo
import endpoint also accepts HEIC/AVIF (validated by file signature); when
`AI_PROVIDER=bedrock` and a HEIC/AVIF photo is uploaded, the provider returns
a clear `502` with a message indicating the unsupported format. Convert
client-side to a supported format before retry. The Anthropic direct provider
accepts the broader set.
