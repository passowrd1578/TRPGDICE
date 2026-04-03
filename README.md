# TRPGDICE

Making a TRPG dice rolling site with a Next.js, TypeScript, Prisma, and SQLite base.

## Getting started

```bash
npm install
copy .env.example .env
npm run prisma:push
npm run prisma:generate
npm run dev
```

## Project structure

- `src/app`: Next.js App Router pages
- `src/app/api/users/route.ts`: starter API route for Prisma connectivity
- `src/lib/db.ts`: Prisma Client singleton
- `prisma/schema.prisma`: base SQLite schema

## Suggested next steps

1. Build the dice notation parser
2. Add preset CRUD for saved dice expressions
3. Add recent rolls or session history UI
4. Decide whether user accounts are required
