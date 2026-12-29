# couchcoop.io

The site that hosts the games. Plain HTML and CSS; the build copies each game to `/play/<id>/`.

```sh
npm start          # build, then http://localhost:8090
npm test
npm run preview    # deploy to a private preview address on Vercel
npm run deploy     # deploy to couchcoop.io
```

## Addresses

| Address | What |
| --- | --- |
| `/play/<id>/` | A game |
| `/play/<id>/controller.html?room=CODE` | Its phone controller: what QR codes hold |
| `/play/<id>/index.html?join=CODE` | Joining an online game |
| `/scores/`, `/account/` | Leaderboards, and signing in to appear on them |
| `/join/?code=CODE`, `/j/CODE` | Finds which game a code belongs to, from the relay's list of rooms |

A game running on the site makes QR codes for the site by itself. couchcoop.ai and the www addresses redirect to couchcoop.io.

## Add or update a game

1. Add it to `games.json`: `source` is the folder with its `index.html` and `controller.html`, `prefix` its room prefix.
2. Add a cover at `public/covers/<id>.jpg` (630 x 500 or larger) and its id to the list in `supabase/couchcoop.sql`.
3. Run `npm run deploy`. For Survivor Dungeon Co-op, run its `tools/build-itch.sh` first: the site uses `export/itch`.

## Moving between games

After a game, or from a lobby, "Play something different" takes the main screen, its phones and its online players to
another game with the same room code, in the same way of playing. In couch games any phone can choose it.

- The build adds `public/switch.js` to every game page and controller. It holds the picker and the moving; its comment
  lists what a game can call. `modes` in `games.json` decides which games are offered (Survivor is not offered online).
- A main screen opens as `/play/<id>/index.html?room=CODE&host=couch` (or `online`, `solo`). A game must accept both.
- Room codes stay the same because each game's rooms have their own prefix on the relay.
- A phone that was asleep during the move looks for its code in the other games and catches up.

## Leaderboards

Accounts are the Jamference project's own, so one account works on both sites. Playing never needs one.

- A signed-in player with a leaderboard name gets their best score saved, in online and single player games.
- `public/play.js` reads the results of Snowball and Meowy, so those games needed no change. A new game calls
  `window.CouchCoop?.submitScore('<board>', <whole number>)` when a round ends, as the base game does.
- Boards, and the highest score each one accepts, are the list at the end of `supabase/accounts.sql`. Add a line and run it again.
- Scores come from the player's browser, so someone determined can send a false one, up to that limit.
- Survivor Dungeon Co-op has no board yet: it does not share its results with the page.

## Set up once

1. **Supabase**: run `supabase/couchcoop.sql` and then `supabase/accounts.sql` in the SQL Editor, add
   `https://couchcoop.io/account/` under Authentication, URL Configuration, Redirect URLs, then fill in `.env.local` (see `.env.example`). Without it
   the site works and play counts are off. Both values are public; never put a secret key there.
2. **Vercel**: `npx vercel login`, `npm run build`, then `npx vercel link --cwd dist`. The link is kept between builds.
3. **Domains**: add couchcoop.io, www.couchcoop.io, couchcoop.ai and www.couchcoop.ai to the Vercel project, and enter
   the records it shows at GoDaddy.

Live play runs through the relay on Fly.io (`jamference-multi`); Supabase holds accounts, scores and play counts.
