# couchcoop.io

The site that hosts the games. Plain HTML and CSS; the build copies each game to `/play/<id>/`.

```sh
npm start          # build, then http://localhost:8090 with its own relay
npm run sql        # write supabase/setup.sql after changing games.json
npm test           # also runs the database file in a small Postgres in memory
npm run preview    # deploy to a private preview address on Vercel
npm run deploy     # deploy to couchcoop.io
```

## Addresses

| Address | What |
| --- | --- |
| `/play/<id>/` | A game |
| `/play/<id>/controller.html?room=CODE` | Its phone controller: what QR codes hold |
| `/play/<id>/index.html?join=CODE` | Joining an online game |
| `/games/<id>/` | Details about a game |
| `/live/` | The public games of every game. Hidden for now: it works, but nothing links to it |
| `/scores/`, `/friends/`, `/account/` | Leaderboards, friends, and signing in |
| `/terms/`, `/privacy/`, `/cookies/` | The legal pages. Company details are in `site.json` |
| `/join/?code=CODE`, `/j/CODE` | Finds which game a code belongs to, from the relay's list of rooms |

A game running on the site makes QR codes for the site by itself. couchcoop.ai and the www addresses redirect to couchcoop.io.

## How it is made

- `pages/` holds the pages (a few lines about the page, an empty line, then the content), `templates/` what surrounds them.
- `games.json` is the only list of games. The front page, game pages, filters, sitemap, picker and leaderboards come from it.
- `public/` is copied as it is. `js/` has a script for each page; `switch.js` and `platform.js` are added to every game.
- The build gives every page a security policy: only this site's scripts run, and pages may talk only to the relay and Supabase.
- Public games are switched off by `PUBLIC_GAMES` in `../base-game/web/couchkit/util.js`. Set it to true and build to bring them back, in
  the games and here. The privacy text and terms then need their lines about public games again.
- The front page shows its search box, filters and sort menu from ten games on (`MANY` in `tools/build.mjs`).
- When the legal texts or what is stored changes, change `updated` in `site.json`. Fill in `ico` there once the company is registered.

## Add or update a game

`../base-game/docs/PLATFORM.md` has the checklist, including the cover film. For Survivor Dungeon Co-op, run its
`tools/build-itch.sh` first: the site uses `export/itch`.

## Moving between games

After a game, or from a lobby, "Play something different" takes the main screen, its phones and its online players to
another game with the same room code, in the same way of playing. In couch games any phone can choose it.

- The build adds `public/switch.js` to every game page and controller. It holds the picker and the moving; its comment
  lists what a game can call. `modes` in `games.json` decides which games are offered.
- A main screen opens as `/play/<id>/index.html?room=CODE&host=couch` (or `online`, `solo`). A game must accept both.
- Room codes stay the same because each game's rooms have their own prefix on the relay.
- **Party night** in the same picker plays short rounds of every game, twice round, with 5, 3, 2 and 1 points. The main screen's tab
  keeps the score.
- A phone that was asleep during the move looks for its code in the other games and catches up.

## Accounts, saves, friends and scores

Accounts are the Jamference project's own, so one account works on both sites. Playing never needs one.

- Without an account, saves stay in the browser. With one, `platform.js` also stores them online, on every device.
- Signing in takes an emailed link, or a password.
- A save belongs to one player and is never joined with another. Hats are stored under the game id `platform`.
- Friends find each other by player name. Requests are off until a player allows them; two players who both ask are friends at
  once. The answer to a request is the same whether or not the name exists. Friends see what a friend is playing, and can join
  an invitation.
- `supabase/platform.sql` holds all of it. No table can be read directly: the site only calls functions, and each acts for the
  signed-in player. A score must come with the player's own number times the score (`couchcoop_score_number`). A wrong one marks the player as a
  cheater, who is only on, and only sees, the cheaters' boards. To clear a mark, set `cheater` to false in `couchcoop_profiles` and
  `cheat` to false in their rows of `couchcoop_scores` and `couchcoop_weeks`. Someone who changes the game in their own browser can
  still send a false score, up to the board's limit.
- A player can download or delete their data on the account page. Someone who asks for their sign-in to be deleted: delete the
  user in Supabase, which also removes their Jamference account.
- A player who breaks the rules: delete their row in `couchcoop_profiles`.

## Cookies

Counting what gets played and error reports are optional, and wait for a yes. Everything else is needed for what the player asked
for. Adding anything that tracks people means changing the popup and the legal pages first.

`couchcoop_plays` has a number for each game, day and kind (opened, joined, rooms, players, rounds, groups that went on to another
game). `couchcoop_errors` has what broke, for 90 days. Look at both in Supabase's Table Editor.

## Set up once

1. **Supabase**: run `supabase/setup.sql` in the SQL Editor, add
   `https://couchcoop.io/account/` under Authentication, URL Configuration, Redirect URLs, then fill in `.env.local` (see `.env.example`). Without it
   the site works without accounts. Both values are public; never put a secret key there.
2. **Vercel**: `npx vercel login`, `npm run build`, then `npx vercel link --cwd dist`. The link is kept between builds.
3. **Domains**: add couchcoop.io, www.couchcoop.io, couchcoop.ai and www.couchcoop.ai to the Vercel project, and enter
   the records it shows at GoDaddy.

Live play runs through the relay on Fly.io (`jamference-multi`); Supabase holds accounts, saves, friends, scores, counts and error reports.
