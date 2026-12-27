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

## Rule cards (Combat page)

`content/c/mechanics/combat.md` keeps each rule in a card. The Quick Reference at the top (`::rule-finder`) builds its rows from the cards, so a rule is written once.

```md
:::rule-card{#taunt-hb name="Taunt" cost="attack" hb roll="Intimidation vs Passive Insight" result="Target must attack you on its next turn"}
The full rule, in normal markdown.
:::
```

- Cards sit inside `::div{.rule-cards}` ... `::`.
- `#id` is the link to the rule (`/c/mechanics/combat#taunt-hb`). Keep it when you rename a rule.
- `cost`: `attack`, `action` or `misc`. `hb` marks homebrew.
- `roll` and `dc` are optional and show in the bar at the top of the card. `result` shows only in the Quick Reference.

## Party Finder (`/schedule`)

A scheduler for finding a day the whole party can play. It isn't in the menu; go to `/schedule` directly.

1. Make an event: tick players you've invited before, or type in new names (they're saved for next time). Each player gets their own private link to send them.
2. Players tap the days they're free (or maybe) for this month and next, then hit Save. No accounts. On a new event their days from last time are filled in for them (the same dates, or their usual weekdays), so they only adjust and save.
3. The host page (`/schedule/host/<id>/<key>`) shows the days everyone is free, the days that work if the maybes say yes, and the closest misses. **Set my days** adds the DM's own days.
4. Alerts: install the free **ntfy** app on your phone and subscribe to the event's alert topic (shown when making an event, and under *Alerts and settings*). You get a notification whenever a player saves.

The host link (shown at the top of the host page with a Copy button) is the only way in to the results, so keep it private; anyone with it can see every answer.

`/schedule` lists your events and saved players. They're tied to a secret key kept in that browser, so another device starts with an empty list; open a host link there to add that event.

Where it lives: pages in `app/pages/schedule/`, the calendar in `app/components/schedule/MonthGrid.vue`, helpers in `app/composables/useSchedule.ts`, the API in `server/api/schedule/` (your list is `owner/`) and `server/utils/schedule.ts`. The gray panel style is `.pf` in `main.css`. Data is kept in Netlify Blobs (no setup needed); in `npm run dev` it's kept in `.data/partyfinder`.

## Tavern Games (`/tavern`)

The pub games from the Mini-Games page, played live on everyone's phones. The drinking contest, Bronze Horde, Threes Away, Arm Wrestle and two darts games: 301 and Closest Grouping. The full design is the "Tavern games for the COD site" doc.

**Game night** (the drinking contest; the other games' differences are below)

1. Go to `/tavern/dm` and sign in with GitHub (only usernames in `NUXT_TAVERN_ADMINS` get in). Then open **Characters** and add your players (see [Characters](#characters-taverndmcharacters)).
2. Pick a game to see its setups, and make one ahead of time: the drink, who's playing, NPCs (they roll on their own once every player has drunk, before anyone whose toast went well) and the RP prompts for that scene.
3. **Start** opens a room with a 4-letter code and turns the device you're signed in on into your DM phone. (To move to another device, sign in there and pick the game under Running games.) On the screen everyone watches, go to `/tavern`, type the code and choose **Shared screen** (`/tavern/<code>/screen`). It shows the bar, the code and a QR code, nothing else, and needs no sign-in. The room never sends it anything secret, so it doesn't matter who opens it. Players scan the QR code (or type the code at `/tavern`), pick their character, check their numbers and pick their look. A party member's look is saved back to the party while your DM phone is open, so it stays the same every game. No accounts.
4. You start each round. Players drink (or chug once a game), toast, buy rounds, vote to change the drink between rounds, and cheat. A player's phone doesn't show the bar; that's on the shared screen, where everyone drinks when they roll. It fits one screen: name, Drunk Score and whose turn it is at the top, anything needing an answer (alerts, bought rounds, votes, prompts) right under that, one at a time, and Drink, Moves and Cheats tabs at the bottom.
5. Your DM phone is laid out the same way, and is only for you. At the top: the round, who you're waiting on, and the button to start the next round or close a vote. Under that: NPC choices (bought rounds, votes) and secret alerts, one at a time. The tabs are **Scores** (real Drunk Scores, mugs that were spiked or watered, fakes), **Log** (every roll) and **Game** (how to open the shared screen, and End the game). In Scores, **Cheat** on an NPC plays any cheat for them, with the same checks; the result shows in your alerts. **Edit** on any character changes their numbers, Drunk Score and whether their next save has advantage or disadvantage. **Skip** moves the round on without someone.
6. A room shuts an hour after the last action and nothing is kept. **Clear all** (or ✕ on one game) takes old games off your Running games list.

**Bronze Horde**

- Make a setup with **New Bronze Horde**: the stake everyone puts in, who's playing, and the total each NPC banks at.
- You start the first round. After that a new round starts by itself once everyone has banked or bust. NPCs throw as the players do. **Cheat** on an NPC in Scores plays any cheat for them, and one that goes over 18 waits for you to cheat or take the 0. **Skip** banks what someone has so far.
- Players throw 1, 2 or 3d6, bank, cheat once an outing, and add gold or items to the pot. Your phone shows every outing's real total; the shared screen only shows banked scores, so cheats stay hidden.
- On your phone, **Pot** takes entries out, and **Edit** changes a score, numbers or when an NPC banks.

**Threes Away**

- Make a setup with **New Threes Away setup**: who's playing, and any NPCs. You type the stake before each round.
- Players throw 5d6, keep at least one die and rethrow the rest until all five are kept. 3s are worth 0 and the lowest total takes the pot. You start each round and end the game. Anything still in the pot then is yours to settle at the table.
- A tie goes to a vote on the tied players' phones: a roll-off, or the pot carries over. A split vote is a roll-off. You vote for tied NPCs, and **Close the vote now** settles it without someone.
- NPCs keep 3s and 1s, or their lowest die, as the players throw. The one cheat is **Turn a die**, once a round. To cheat for an NPC, use **Cheat** in Scores before the last player finishes, since NPCs then finish by themselves. **Skip** puts someone out of the round and leaves their stake in.
- Your phone shows everyone's dice. The shared screen only shows how many each player has kept, and their score once they finish.

**Arm Wrestle**

- Make a setup with **New Arm Wrestle setup**: who's playing, and for each NPC their style (Mixes it up, Aggressive or Defensive) and whether they would cheat.
- With two wrestlers there's no bracket. After a win, either of them or you can tap **Rematch**: Grip, the arm and cheats start fresh, and the game counts matches won. If someone else has joined by then, the next match starts a tournament instead. **End the game** when they've had enough.
- With three or more it's a knockout tournament. **Start the tournament** draws the bracket: the party in order, then NPCs, with free passes through the first round if the numbers don't fit. You start each match. The last winner is champion and the game ends.
- Players pick Push, Slam or Hold on their phones. A move locks in when it's tapped, and both show at once. NPCs pick and cheat by themselves, and a match between two NPCs plays out in one go; the shared screen shows it clash by clash.
- Someone who joins during the first round takes on a person with a free pass. If there's no such spot, or the second round has started, they watch.
- Your phone shows both moves and every cheat. The shared screen and the rival's phone get a move only once both have picked. Every clash is explained step by step: on the shared screen, and in the **Log** tab on each phone. Yours has every die. A wrestler's phone has their own dice but only their rival's total, and the shared screen only totals, since the sums would give an elbow off the table away. **Skip** puts a wrestler out, and their rival goes through.

**Darts: 301 and Closest Grouping**

- Make a setup with **New Darts: 301 setup** or **New Darts: Closest Grouping setup**: the stake, who's playing, and which NPCs would cheat. NPCs throw, spend nudges and cheat by themselves. The rules are on the Mini-Games page.
- **Start the game** once everyone's in; after that it runs itself. In 301 the throwing order is drawn at random and people take turns. In Closest Grouping everyone throws, then spends nudges, at the same time.
- Someone who joins 301 late throws last. In Closest Grouping they're in straight away, or from the next round if the groups are already showing.
- Your phone shows every dart and nudge as it happens. The shared screen gets a dart only once it's settled, and what people spent only once everyone has picked, so a lean stays hidden.
- Everyone has their own darts, the same all game: ten colours (`--tavern-dart-*` in `tavern.css`), then the same ten with half the flight white. The dart beside a name says whose they are.
- **Skip** ends someone's turn (301) or sits them out of the round (Closest Grouping). **Edit** changes their score, nudges and numbers.

**How it fits together**

- Rules and what each phone sees: plain TS in `shared/tavern/` (`drinking.ts`, `bronze.ts`, `threes.ts`, `arm.ts` and its `bracket.ts` and `armLog.ts`, `x01.ts` (301) and `grouping.ts` with what they share in `darts.ts`, what they share in `table.ts` and `pot.ts`, cheats, prompts, avatars, views), tested with Vitest: `npm run test:unit`. To add a drinking cheat, add an entry to `CHEATS` in `shared/tavern/cheats.ts`. To add a game, add it to `shared/tavern/games.ts` (its name, icon and one-line description there fill the DM's game picker).
- In the **Log** tab, whether anyone noticed a cheat is green (nobody did) or orange (someone did). The rules mark it on the entry (`cheats`, through `logCheat` in `table.ts`), and `LogLine.vue` colours it.
- Live rooms: a Cloudflare Worker with one Durable Object per room, in `workers/tavern/`. Every die is rolled there.
- The site: pages in `app/pages/tavern/`, components in `app/components/tavern/`, the connection in `app/composables/useTavern.ts`, the DM's API in `server/api/tavern/` and `server/utils/tavern.ts`. The characters, setups and running games are kept in Netlify Blobs (`.data/tavern` in dev).

**The look**

- Tavern pages have their own theme, not the site's: colours, fonts and shared pieces are in `app/assets/css/tavern.css`, switched on by the layout `app/layouts/tavern.vue`. Give a new tavern page `layout: 'tavern'`, and use `TavernPanel` and `TavernButton`.
- Characters are Liberated Pixel Cup (LPC) pixel art. `shared/tavern/looks.ts` says which layers each species and class wears; `app/utils/tavern/` draws them, the bar, the arm wrestling table and the drunk stages.
- All the layers are in one picture, `public/images/tavern/lpc.webp`. To add or change one, edit `LAYERS` in `scripts/lpc-atlas.mjs` and run `node scripts/lpc-atlas.mjs`. It also writes `shared/tavern/lpc.json`, which fills the credits page (`/tavern/credits`), and stops if a layer isn't CC0, CC-BY or OGA-BY.

**Running it locally**

1. Copy `.env.example` to `.env` and `workers/tavern/.dev.vars.example` to `workers/tavern/.dev.vars`. Put the same long random string in `NUXT_TAVERN_CREATE_SECRET` and `ROOM_CREATE_SECRET`.
2. `cd workers/tavern`, `npm install`, `npm run dev` (the Worker, on port 8787). Then `npm run dev` for the site as usual.
3. Sign in at `/auth/dev` (dev only; it signs you in as the first name in `NUXT_TAVERN_ADMINS`), or set up the GitHub app below.
4. To try a player in the same browser, open the game at `http://[::1]:3000/tavern/<code>`: a different address, so you're not signed in there. Add that address to `ALLOWED_ORIGINS` in `.dev.vars`.
5. `TAVERN_WORKER=1 npm run check:a11y` also checks the setup and game pages (needs the Worker running).

**Going live (once)**

1. GitHub OAuth app (github.com/settings/developers): callback URL `https://catacombsofdespair.netlify.app/auth/github`. A second app with `http://localhost:3000/auth/github` for local sign-in.
2. In `workers/tavern`: `npx wrangler login`, `npx wrangler secret put ROOM_CREATE_SECRET`, `npm run deploy`. Note the `workers.dev` address it prints.
3. Netlify environment variables: `NUXT_PUBLIC_TAVERN_URL` (that address), `NUXT_TAVERN_CREATE_SECRET` (same value as the Worker secret), `NUXT_SESSION_PASSWORD` (32+ random characters), `NUXT_TAVERN_ADMINS`, `NUXT_OAUTH_GITHUB_CLIENT_ID`, `NUXT_OAUTH_GITHUB_CLIENT_SECRET`.
4. Redeploy the Worker (`npm run deploy`) whenever `workers/tavern` or `shared/tavern` changes.

## DM Screen (`/dm`)

The DM's tools for running a session, behind the same GitHub sign-in as Tavern Games. It isn't in the menu.

**Adding a tool**

1. Add it to `DM_TOOLS` in `app/utils/dm/tools.ts`: name, one line about it, icon and link. That gives it a card. A tool that lives somewhere else, like Grid Explorer, needs nothing more.
2. Make its page in `app/pages/dm/`, inside `<DmPage title="…">` (title, way back and sign-in) with `definePageMeta({ navigation: false })`. It uses the site's own look (`UCard`, `UButton`), not the Tavern's. Its parts go in `app/components/dm/`.
3. Rules go in `shared/dm/` as plain TS with tests.
4. To save something, use the `dmscreen` storage with keys that start with the tool's name, through a route in `server/api/dm/` that calls `requireAdmin`. Add the handler to `server/utils/dmScreen.ts`.
5. Add the page to `tests/a11y.spec.ts`.

Anything players shouldn't know has to be saved data. What's written in the code can be read in the browser.

### Player characters (on `/dm`)

A fold-out for each campaign with a card for each character, side by side where there's room. Each card has their standout skills, ability scores, saves, passives, resistances, immunities and what they save against with advantage. A name opens their D&D Beyond sheet in a new window.

- Pick a drug on a character and tap **Take** to give them a dose. What they're on, and for how long, shows under it. **Pass time for everyone** is above each campaign's characters. Both are the Drug tracker's own, so the two pages always match. Saves, Undo and everything else stay on the Drug tracker; a link says when there are saves to call for. Characters in no campaign don't have these.
- **Best in the party at** lists the skills where their bonus is +4 or more and higher than everyone else's in the campaign. Ties don't count, and neither do characters with no sheet.
- The numbers are from the last refresh on the Characters page. Characters saved before resistances were read need one refresh to show them.
- Resistances and immunities a player added to their sheet by hand count if they're a plain damage type.

### Drug tracker (`/dm/drugs`)

Tracks the rules in `content/c/mechanics/drugs.md`, one tracker for each campaign. The characters come from the Characters page, by campaign.

- Tap a drug on a character when they take it. Pass time with the buttons; the clock is shared by everyone.
- **Call for** lists the saves to make now, with the DC. Players roll, you tap **Pass** or **Fail**, and the result is applied.
- **Long rest** asks for the addiction saves, then the saves for anything that wears off overnight. When they're all answered, everyone loses 1 normal level of Exhaustion and their doses reset. The dead keep theirs. If whoever had the last save leaves the campaign, tap **Finish long rest**.
- **Undo** goes back up to 20 steps. **Your own drugs** adds ones that aren't on the Drugs page; they're saved per campaign.

**Rules decided**

- An Overdose Check is a Constitution save, from the second dose of the day.
- Each addiction is its own level of Exhaustion, and only that drug takes it away.
- Addicted ends when the DM clears it.
- The 6th level of Exhaustion means Death Saving Throws if a drug caused it, and death if not.
- More cocaine takes away both After Effects: the level of Exhaustion and the Charisma disadvantage. After a long rest it no longer does. If you take a level off by hand, the After Effects level is the one that goes, so more cocaine doesn't take off another.
- Another dose of an active drug starts its time again.
- Someone who is already addicted to a drug makes no more addiction saves for it. Ticking an addiction by hand settles its save.

**How it works**

- `shared/dm/drugs.ts` has the drugs and rules, `drugStore.ts` the saving. Both are tested in `drugs.test.ts`. `DmDrugTime` is the time buttons, shared with `/dm`. A change to the Drugs page has to be made in `KNOWN_DRUGS` too.
- If two devices save at the same moment, one is turned down and told to try again. `server/utils/versionedStorage.ts` does that with Netlify Blobs' conditional saves. In dev it's plain files, which can't check for it.

### Fire tracker (`/dm/fire`)

Rolls the Fire Spread Rules in `content/c/mechanics/fire.md`. Start a fire with its size in 5-foot squares, then tap **Next round** at the top of each round. Change **Squares** by hand when the map says otherwise.

**Rules decided**

- Each fire rolls once a round, using its own size. The Distance roll is how many new squares catch fire.
- A size between two rows of the table uses the lower row.
- Oil that catches keeps its size, and can spread from the round after.
- A fire burns until the DM taps **Put out**. Only oil that didn't catch goes out by itself.

**How it works**

- `shared/dm/fire.ts` has the rules, tested in `fire.test.ts`. A change to the Fire page's table has to be made in `SPREAD` too.
- Fires are kept in that browser only, so another device starts empty.

### Arena tracker (`/dm/arena`)

Tracks the Favor and the Attitude of the Crowd from Arena Fights in `content/c/mechanics/combat.md`. Add the fighters, then tap what happens. Players roll, and you tap **Pass** or **Fail** next to the DC. Hit points and turns aren't tracked.

**Rules decided**

- Each fighter has their own Attitude. They start Indifferent unless you pick another.
- A critical hit used for the Critical Bonus Attack doesn't earn Favor back. Tap only the bonus attack under **Spend Favor**, not **Critical hit** as well.

**How it works**

- `shared/dm/arena.ts` has the rules, tested in `arena.test.ts`. A change to the DCs on the Combat page has to be made there too.
- **Undo** goes back up to 20 steps. The fight is kept in that browser only, so another device starts empty.

### Shadow Walk tracker (`/dm/travel`)

Runs the vault's Travel Rules at the table, one tracker for each campaign with places they all share, and remembers where the party has been. Players roll; you tap what happened. It isn't linked to the Drug tracker's Exhaustion.

**Using it**

1. Add the places they know under **Places**, and tick who has been there. Every campaign shares the places, so each is typed once.
2. In **Journey**, give each player [their link](#players-pages-p) once. It belongs to the character and never changes, unless you tap **New link**.
3. Pick where from and to, tick the Cohesion and tap **Set out** in the bar at the bottom. That locks the hopes.
4. Each Shift: the box with the coloured edge is what to do now. Tap any Road Checks they made, pick who leads, then tap Success or Failure. Each button says what it will do. The track at the top shows each Shift on the way. Change the DC whenever you like.
5. Save the trip at the end. It goes in the **Trip log**, and the next one starts from there.

What just happened, Undo and any error always show in the bar at the bottom of the screen. **Cancel**, there while a walk is on, goes back to planning and saves nothing, for a test or a mistake. **Remove from the log** takes a trip out of the Trip log; Places and who has been there stay as they are. Undo brings back either one.

**Rules decided**

- Cohesion is added to the Lead Walker's roll only. All its bonuses stack. Blind Travel has no number, only a reminder.
- A walk takes 3 successes, however many Shifts that is, or 6 with a Threshold on the way. It costs 1 Exhaustion, plus 1 for each failed Shift, all when it ends. It never goes below 0.
- No failed Shifts is a True Arrival, any is a Shifted Arrival, and ending the walk is Drift.
- Any number of Road Checks a Shift, but never the same one twice in a Shift. Never by the Lead Walker, and against the DC without Cohesion. Scout Ahead (DC -2) and Manage Pace (-1 Exhaustion) are once a walk, passed or failed. Forage / Hunt (-1 Exhaustion) and Leave no Trace can be repeated in later Shifts. A new Stealth total always replaces the old one.
- Making camp ends the walk. If the search fails they can keep looking (+1 Exhaustion), rest anyway with someone on watch, or not rest. A failed watch is an attack, or a nightmare (+1 Exhaustion, no rest).
- An anchored route is DC 5 both ways, for that way of traveling.
- A Threshold on the way is part of the same walk: 3 successes to reach it, then 3 more to the destination, with one entry in the Trip log. At the Threshold you give it a name and a Tier, which adds it to Places with everyone on the walk as having been there, and it says who may be due a Heart Gift. Everything carries across: Cohesion, the DC, Road Checks already used, Stealth and Exhaustion (1 for the whole walk, plus 1 for each failed Shift). A failed Shift on either leg makes it a Shifted Arrival.

**Hopes**

- What a player sends fills in by itself. If you typed one and they send a newer one, you see both and pick.
- Players only hear of a Threshold once they reach it.
- Players see their own hopes, the Shift, successes, Exhaustion, the party's Stealth and the Road Checks. They never see the DC, Cohesion, notes, other players' hopes, or the destination unless you tick **Show players the destination**.

**How it works**

- `shared/dm/travel.ts` has the rules, `roadChecks.ts` the Road Checks (the player page loads only that) and `travelStore.ts` the saving, tested in `travel.test.ts`. `undoStore.ts` is the saving and Undo it shares with the Drug tracker.
- The places are saved once for every campaign (`shared/dm/places.ts`). Who has been there, the trips and the anchored routes stay with each campaign. A place in any campaign's plan or trip can't be removed, and Undo only takes back what its own campaign did.
- A campaign's places from before they were shared join the list when its tracker is next opened. Ones with the same name become one, keeping the Tier and kind of the first to join, and that campaign's Undo starts over.
- Hopes and links have their own keys, so a player can't get in the way of the DM saving. A hope counts for one round, and each trip's end starts a new one, so hopes clear by themselves.
- Open pages ask the server for news: every 5 seconds for players on the road, 20 otherwise, and 10 for the DM while planning. Hidden tabs stop asking.
- Still to come: a trail map of the places and routes.

### Random lists (`/dm/lists`)

Name a list and type its items, one per line. Each list gets a button on the DM Screen that pulls a random item and shows it in a window. **Next** there pulls another, never the one already showing.

- Every item is as likely as the others, and pulling one doesn't take it off the list. Type an item twice to make it twice as likely.
- `shared/dm/lists.ts` has the rules and `collection.ts` the saving, tested in `lists.test.ts`. All the lists are saved together, on the server, so they're the same on every device and players can't read them.
- A list can have a **group**, like Combat. Add groups at the top of the page, or in the **Group** dropdown when you edit a list.
- Drag a list by its dots to sort it or put it in another group, and a group by its dots to move it. The arrows do the same by keyboard, within a group. The DM Screen shows the buttons in the same groups and order. Lists in no group come first.
- A group stays when it's empty, until you delete it. The DM Screen leaves empty groups out. Each group has its own entry in the saved lists (`kind: 'group'`).
- A list changed on another device since the page loaded can't be saved over.

### Loot generator (`/dm/loot`)

Pick a profile (Goblin, Military officer, Blacksmith's workshop) or set the filters by hand, then **Roll loot**. The result shows in a window, with **Roll again**.

- **What to look for** sets each type to Never, Sometimes or Often. Often is three times as likely. **Useful only** and **Flavor only** set them all at once. Mounts and vehicles stay out until you ask for them.
- **Wealth**, **Who has it** and **Where** narrow it down. Ticking two in a group finds either. An item with no tags in a group fits all of it. **Used for** only finds items tagged with that craft, or spell components.
- **Chance of something out of place** can swap one item for something from another wealth, or from a person if a beast had it. Craft filters turn it off.
- **Wealth** uses the SRD's lifestyles, Wretched to Aristocratic. The SRD gives their cost a day but not what they own, so the rest is ours: each finds SRD items worth one day to 30 days of that cost, and carries 2d6 days of it in coins. Wretched is free, so it finds what Squalid does and has no coins. Squalid has no minimum and Aristocratic no maximum.
- It rolls the type first, then the item, so a type with a long list doesn't crowd out the others. Nothing comes up twice in one roll.
- **Your own items** and **Your own profiles** are saved on the server, so players can't read them. A name can have parts that are rolled: `{name}`, `{2d6}`, `{2d6x10}` or `{red/blue}`.

**How it works**

- `shared/dm/loot.ts` has the tags, profiles, coins and rolling; `ownLoot.ts` the saving. Both are tested in `loot.test.ts`.
- `scripts/srd-loot.mjs` makes `shared/dm/srdLoot.json`: the 198 pieces of equipment in the System Reference Document 5.2.1 (CC BY 4.0), from Open5e, its 100 trinkets, from `scripts/srd-trinkets.mjs`, and its spells' Material components, from `scripts/srd-components.mjs`. The script checks the components' prices, and what gets used up, against the spells. The tags, and which type each trinket is, are ours. Change them in the scripts. All 198 prices were checked against Wizards' own PDF on 2026-12-26.
- Spell components that cost something are valuables, and free ones are crafting materials. The 20 raw materials, one for each crafting tool, are ours: the names come from `shared/downtime/craft.ts`, so they match what the Downtime tool asks for. The page says when nothing fits a type a profile looks for, and when it can't fill the number of items asked for.

### Spell Scroll generator (`/dm/scrolls`)

Pick a spell level and a school of magic. It picks a random spell and shows its Spell Scroll in a window: rarity, save DC, attack bonus, how using it works and what the spell does.

- The spells are the 339 in the System Reference Document 5.2, the part of the D&D 5.5 rules that's free to publish (CC BY 4.0, credited on the page). The Player's Handbook's other spells aren't in it. Level 3 and 7 Enchantment and level 7 and 8 Divination have none.
- **Your own spells** adds any others. They need a name, level and school; the rest is optional and left off the scroll if it's empty. They're saved on the server, so players can't read them. `shared/dm/ownSpells.ts` has the rules, tested in `ownSpells.test.ts`.
- `scripts/srd-spells.mjs` makes `shared/dm/spells.json` from Open5e. `shared/dm/scrolls.ts` has the Spell Scroll table.

## Characters (`/dm/characters`)

Every player character, grouped by campaign. Only the DM can open it. The tavern games use the same list.

- **Add from D&D Beyond:** paste the character's link and pick a campaign. The link is remembered. If they're already on the list without a link, pick them under **Whose sheet is it?** so they keep their look and their place in your setups. **Add by hand** is for characters with no sheet.
- **Refresh** one character, a campaign or everyone. Each card shows what changed and when it was last updated. D&D Beyond always wins, so numbers you changed by hand are replaced. The name, look and campaign stay. A game that's already running doesn't change.
- If a sheet can't be read (set to Private, for example), that character keeps the old numbers and shows why. The rest still update.
- Characters saved before this page are under **No campaign yet** until you pick one.

How it works:

- `shared/characters/roster.ts` has the rules and `shared/characters/changes.ts` lists what changed. `server/utils/characters.ts` connects them to storage and D&D Beyond, and the routes are `server/api/tavern/characters*`.
- Each character is saved with their whole sheet (skills, proficiencies, attacks, spells, languages, coins, items) under their own key, and their look under another, so saves at the same moment can't overwrite each other.
- The page refreshes with one request per character, three at a time, to stay inside Netlify's time limit.
- The old `party` list is copied in the first time the characters are read. The old copy stays in storage and isn't used again.

## Players' pages (`/p`)

Each character has one short link, `/p/<code>`, like `/p/K7MQ-R4TX`. It shows their travels and every downtime they're in, so new ones appear without sending anything.

- **Handing it out:** the **Link** menu next to a player, in the Shadow Walk tracker or a downtime. Copy, share, or show a QR code with the code under it.
- **Typing it:** players go to `/p` and type the code. Capitals and the dash don't matter, and codes never have 0, O, 1, I or L.
- **Coming back:** the page is remembered on that device, so `/p` goes straight there. With more than one character it lists them, and **Forget** takes one off that device.
- **New link** makes a new code. The old one and the character's older travel link stop working.
- Anyone with the link can act as that character. There's no account.
- Links from before codes (`/travel/<token>`, `/downtime/<id>/<token>`) still work.

How it works: `shared/characters/links.ts` has the codes, tested in `links.test.ts`. `server/utils/playerLinks.ts` turns a code into the character's travel or downtime token, which never leaves the server. The travel and downtime pages take a code or an old token.

## Downtimes (`/dm/downtimes`)

Players spend the time between sessions on the actions in `content/c/mechanics/downtimes.md`. That page is the source of the rules; the decisions below fill in the rest.

**Using it**

1. On the DM tools page, open **Downtimes** and make one: campaign, title, place and how much time everyone gets. Tick **Gambling is a crime here** if losing should be a Strike.
2. Open each player in the list and give them [their link](#players-pages-p) if they don't have it yet. No account. They only ever see their own character. **Edit** and save to add characters who joined the campaign later.
3. Players see what they qualify for from their saved sheet, and why not for the rest. Refresh the characters first if a sheet was saved before Downtimes existed.
4. Every roll is the site's (on the server) or the player's own dice, typed in and marked as such.
   Relaxing, busking, a day job, hustling, pick pocket and gambling can be done several times in one go, up to what fits in the time left. Each time has its own roll, gold and Strike. It's one action in the log, so **Undo** takes back all of it.
5. Gathering information, robbery targets, mid-game scenes, raising an attribute, magic items and crafting something that isn't listed wait in your **Inbox**. Answer, or say no and they get the time back, and any gold. A robbery is rolled after you allow it. You set how long a scene takes.
6. **Undo** takes back an action with its time, gold, training and Strike. **Remove a Strike** takes one off at that place.
7. **Close** stops new actions. Players can still see results and answers, and a robbery you allow can still be rolled. Only a downtime nobody has used can be deleted. If you shorten one below what someone has used, they have no time left and keep what they did.

Players get a list of gold, items and proficiencies to put on their own sheet, since D&D Beyond can't be written to.

**Rules decided**

- A week is 7 days. Unfinished training, scrolls and crafting carry over to the next downtime.
- Every failed crime is one Strike at that place. Strikes carry over until the DM removes them. Places match by name, ignoring capitals.
- Hustling is two rolls, Performance and Sleight of Hand. Robbery is two rolls, Stealth and Sleight of Hand. Both rolls have to pass, and they need proficiency in both.
- Pit fights: the multiplier applies to the final payout, Basic is x1, and attack bonuses come from the sheet.
- A tool check uses the tool's ability from the 2024 rules (Dice are Wisdom) plus the Proficiency Bonus.
- Transcribing follows the 2024 rules. Copying a spell: Wizards only, a level they can prepare, 2 hours and 50 gp per level (1 hour and 10 gp from their own book into a spare). From a Spell Scroll it's an Arcana check, DC 10 + the level, and the scroll is destroyed either way. Scribing a scroll: a prepared spell, with Arcana or Calligrapher's Supplies; times and costs are `SCROLLS` in `rules.ts`.
- Hustling and robbery: the lower total picks the row in the table, and failing one or both rolls is one Strike.
- Backing out of a pit fight still spends the week.
- 8 hours of copying is a day, and spells can share a day. A failed copy from a scroll still costs its time and gold.
- Crimes are still allowed at 5 Strikes.
- How much raising an attribute gives is up to the DM's answer.
- Crafting follows the 2024 rules. Each tool has its own raw materials, like Blacksmith Raw Materials; the names are ours. The player types how much of them they already have, in gp, and buys the rest. Half an item's price rounds down to a copper, and part of a day counts as a whole one.
- A character who helps halves the time, and spends their own days with Help Someone Craft. The site doesn't check that they did.
- For a magic item, the DM checks the tool, the rarity and if the raw materials can be found.
- Copying a spell, scribing a scroll and crafting need the gold up front. Gold is the sheet's coins plus gold won or spent in Downtime since the sheet was last refreshed, so it's off if you refresh before a player updates their sheet. 1 pp is 10 gp.
- Gambling can go into debt. If the gold doesn't cover losing every time at the chosen DC, the player is warned that someone will come to collect and they will gain an enemy, and can go ahead. The result says how much they owe; the rest is up to the DM.
- Losing at gambling is a Strike only where the DM ticked that it's a crime.

**How it works**

- `shared/downtime/rules.ts` has the tables and who qualifies, `craft.ts` what each tool makes and what it takes, `actions.ts` what each action does, `store.ts` the saving. All tested in `store.test.ts`.
- Each action is its own key in the character's log. Time left, training and Strikes are counted from the log, so undoing is deleting one entry, and saves at the same moment can't overwrite each other. If two together would go over the time, at least one is turned down. A repeated action keeps each time in `tries`; which ones repeat is `REPEATS` in `rules.ts`.
- Routes: `server/api/tavern/downtimes*` for the DM, `server/api/downtime/` for players, both through `server/utils/downtimes.ts`. A pit fight's DC isn't sent to the player until they know it.
- Pages: `app/pages/dm/downtimes.vue` and `app/pages/downtime/`, with parts in `app/components/downtime/`.

## D&D Beyond import

Reads a character sheet from its link. The sheet's Character Privacy has to be **Public**.

- `shared/dndbeyond/sheet.ts` does all of it and has no imports, so another project can copy that one file. `sheetId(link)` gets the id and `fetchSheet(id)` returns the character: abilities, saves, skills, passives, tool, weapon and armour proficiencies, attacks, spells, languages, coins and items. `tools`, `attacks` and `spells` are missing on sheets saved before they were added, until a refresh. Use it on a server or in a Node script; D&D Beyond blocks browsers on other sites.
- On this site, the Characters page uses it. `shared/tavern/fromSheet.ts` turns a sheet into a tavern character.
- D&D Beyond has no official API, so this can break when they change something. Start with `sheet.ts`, and run `npm run test:unit` after a fix.
- Bonuses that only sometimes apply are left out.

## Hidden pages

Add `navigation: false` to a page's frontmatter to keep it out of the menu. Anyone with the link can still open it, so also add its path to `public/robots.txt` to keep search engines away.

## If changes don't show up

If you change `content.config.js` and the site still acts the old way, stop the dev server, delete `.nuxt` and `node_modules/.cache`, and start again.
