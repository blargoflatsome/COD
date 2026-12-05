# Catacombs of Despair

Public campaign site the players read (lore, NPCs, locations, mechanics, session journal). Nuxt 4, Nuxt Content 3, Nuxt UI 4, Tailwind 4. Mentok `coding.md` applies; below are only this project's additions and overrides. Start with [README.md](README.md) (layout, Journal frontmatter).

## Content
- Never invent lore, rules, names, dates or session events; ask. Facts come from the user.
- No GM secrets or spoilers in `content/` unless the user OKs it. `navigation: false` only hides from the menu; add every hidden page to `public/robots.txt`.
- GM vault `F:\D&D\oblivion-vault` (skill `catacombs-vault-gm`): read only, never edit. Copy only what the user OKs for players.
- Keep the user's words; fix typos only when asked or clearly a slip. New text: plain, short sentences like existing pages.
- Content lives in `content/` (folder = URL), not Vue files. Journal sessions, quests, campaigns follow `content.config.js`; a new field changes the schema and README together.
- Images: `.webp` in `public/images/<area>/` with `alt`, `width`, `height`.
- Moved/renamed pages get a redirect in `routeRules` (`nuxt.config.ts`).
- Confirm before deleting or renaming pages or images.

## Code
- Reuse `app/components/` (e.g. `::Tabz{tabs="A, B"}`, `components/journal/*`), Nuxt UI, and theme colours from `main.css` / `app.config.ts` (`text-muted`, `bg-elevated`, `border-default`, `--color-*`). Lint rejects Tailwind numbered greys.
- modern-web-guidance notes: 1–2 lines in replies.
- Secrets: `.env` (not `.env.local`).
- Wrong folder: vault prep, `/inspire`, rules questions → vault folder; Grid Explorer → `F:\websites\grid-explorer`; My Brain → `F:\websites\myBrain`. Say so.

## Checks and deploys
- After a change: `npm run lint`, `npm run build` (type-checks), `npm run check:a11y` (axe in `tests/`; add new pages). View changed pages in dev at desktop and phone width. No screenshots unless asked.
- Push/merge to `master` deploys to https://catacombsofdespair.netlify.app/. Batch small content edits.
- Commands: `npm run dev` (localhost:3000), `build`, `generate`, `lint`, `typecheck`.
- `content.config.js` change not showing: stop dev, delete `.nuxt` and `node_modules/.cache`, restart.
