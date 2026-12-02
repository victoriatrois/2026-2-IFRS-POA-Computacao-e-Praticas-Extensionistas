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

## Backend authentication

The login screen at `/login` uses the backend `POST /auth/login` endpoint. Set
`NEXT_PUBLIC_API_URL` to the backend origin when it is not available at
`http://localhost:8080`. Access and rotating refresh tokens are kept for the
current browser session; protected API requests send the access token and
automatically renew it after an expired-token response. Signing out revokes the
refresh token through `POST /auth/logout`.

The administrator homepage at `/homepage` (the root `/` redirects to it) loads
the current or most recent edition from `GET /api/events/edition`, using the
authenticated session. Its phase, actions, and counts come from the backend.
Actions without an implemented screen appear dimmed, show a tooltip saying the
feature is not available yet, and log that message to the console when
activated. The backend `dev` profile bypasses JWT
authentication, so use the protected configuration when testing this page.
The first request after evaluations start can automatically assign unassigned
projects to administrators.

The import form at `/importacao` requires the start date for evaluations,
independently of the import date. The multipart `POST /api/projects/import` field
`evaluationStartAt` uses an ISO date such as `2027-09-10`. The backend stores
midnight in `America/Sao_Paulo` (Brasília time). The date is required for a new
event; when supplied for an existing event (identified by name or ID), it
updates that event after the import succeeds. Imports targeting an existing
event may omit the field to retain its current value. Dates whose midnight does
not exist or is ambiguous in that time zone are rejected.

Run the homepage contract tests with Node.js 22.6 or newer:

```bash
node --experimental-strip-types --test src/app/homepage/edition.test.mjs
```

You can start editing the administrator homepage by modifying
`src/app/homepage/AdminHomepage.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
