# Smart Grocery Planner Frontend

Next.js 16 App Router frontend using TypeScript, Tailwind CSS, TanStack Query,
React Hook Form/Zod-compatible patterns, Framer Motion, and Playwright/Vitest testing.

## Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Set `NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1`.
The frontend uses signed HttpOnly backend cookies with `credentials: include`.

## Checks

```bash
npm test
npm run type-check
npm run lint
npm run build
npx playwright install chromium
npm run test:e2e
```
