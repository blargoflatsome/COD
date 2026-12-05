# Catacombs of Despair

The campaign website: lore, NPCs, mechanics and the session journal. Built with Nuxt 4, Nuxt Content and Nuxt UI.

## Running it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build (also type-checks)
npm run lint
npm run check:a11y # accessibility check (WCAG 2.2 AA) of the main pages
```

`npm run build` uses its own folders (`.nuxt-build`, `.data/content/build.sqlite`), so it's safe to run while `npm run dev` is running. The first time you run `check:a11y`, install its browser with `npx playwright install chromium`. GitHub runs lint, typecheck and the accessibility check on every pull request (`.github/workflows/check.yml`).

## Where things live

| What | Where |
| --- | --- |
| Lore, NPC, mechanics pages | `content/c/**.md`. The folder is the URL: `content/c/npc/silas.md` is `/c/npc/silas` |
| Images | `public/images/`. Use `.webp` (much smaller than `.png`) |
| Despair flaw table | `tables/flaws.json` |
| Site colours, fonts, page styles | `app/assets/css/main.css` |

## The Journal (`/journal`)

All in `content/journal/`:

- **Campaigns**: `campaigns/c01.yml`, one per party. `slug` is the id used everywhere else; `party` lists members and their notes (`npc: true` marks an NPC).
- **Sessions**: `sessions/c01-s03.md`, one per session. Frontmatter: `title`, `campaign` (a campaign slug), `session` (number), `summary`, optional `played` date (`2026-11-21`), `leftOff` (list), `tags`, `meanwhile`. The text below the frontmatter is the full write-up. The newest session's `leftOff` becomes "Where We Left Off".
- **Quests**: `quests/<name>.md`. Frontmatter: `title`, `campaign` (a campaign slug, or `shared` to show it on the World tab), `status` (`active` or `completed`), `order`, `tags`.

## Party Finder (`/schedule`)

A scheduler for finding a day the whole party can play. It isn't in the menu; go to `/schedule` directly.

1. Make an event: tick players you've invited before, or type in new names (they're saved for next time). Each player gets their own private link to send them.
2. Players tap the days they're free (or maybe) for this month and next, then hit Save. No accounts. On a new event their days from last time are filled in for them (the same dates, or their usual weekdays), so they only adjust and save.
3. The host page (`/schedule/host/<id>/<key>`) shows the days everyone is free, the days that work if the maybes say yes, and the closest misses. **Set my days** adds the DM's own days.
4. Alerts: install the free **ntfy** app on your phone and subscribe to the event's alert topic (shown when making an event, and under *Alerts and settings*). You get a notification whenever a player saves.

The host link (shown at the top of the host page with a Copy button) is the only way in to the results, so keep it private; anyone with it can see every answer.

`/schedule` lists your events and saved players. They're tied to a secret key kept in that browser, so another device starts with an empty list; open a host link there to add that event.

Where it lives: pages in `app/pages/schedule/`, the calendar in `app/components/schedule/MonthGrid.vue`, helpers in `app/composables/useSchedule.ts`, the API in `server/api/schedule/` (your list is `owner/`) and `server/utils/schedule.ts`. The gray panel style is `.pf` in `main.css`. Data is kept in Netlify Blobs (no setup needed); in `npm run dev` it's kept in `.data/partyfinder`.

## Hidden pages

Add `navigation: false` to a page's frontmatter to keep it out of the menu. Anyone with the link can still open it, so also add its path to `public/robots.txt` to keep search engines away.

## If changes don't show up

If you change `content.config.js` and the site still acts the old way, stop the dev server, delete `.nuxt` and `node_modules/.cache`, and start again.
