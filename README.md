# couchcoop.io

The site that hosts the games. Plain HTML and CSS; the build copies each game to `/play/<id>/`.

```sh
npm start          # build, then http://localhost:8090 with its own relay
npm run sql        # write supabase/setup.sql after changing games.json
npm test           # also runs the database file in a small Postgres in memory
npm run stats      # open the statistics on this computer (dashboards/index.html)
npm run test:stats # a visitor, the counting and the dashboards, on this machine (needs Google Chrome)
npm run test:vote  # votes for the next game with simulated phones and online players (needs Google Chrome)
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
  Its order is not what players see: the front page and its TV shuffle the games on every visit. The picker and the vote keep this order.
- `kind`, `session` and `best` in `games.json` make the filters for co-op or versus, session length and best player count. The groups they
  fall into are in `tools/filters.mjs`; the search box finds the same words.
- `public/` is copied as it is. `js/` has a script for each page; `switch.js` and `platform.js` are added to every game.
- `public/intro/` has the Jamference intro. The build adds `intro.js` to every game's main page, where it plays over the game while
  it loads. To change the intro, replace `jamference.mp4` and build. Games have nothing to do with it.
- `skip` in `games.json` lists files of a game that are not published.
- The build gives every page a security policy: only this site's scripts run, and pages may talk only to the relay and Supabase.
- Public games are switched off by `PUBLIC_GAMES` in `../base-game/web/couchkit/util.js`. Set it to true and build to bring them back, in
  the games and here. The privacy text and terms then need their lines about public games again.
- The front page's couch picture is `public/scene.png`, one picture pixel for each half art pixel. Its TV
  screen is see-through: `js/home.js` plays the games' card films behind it in turn. The label on top of the TV opens the game that is on. Cards show `media/<id>/tile.webp`, the film of the
  game at 627 x 450, so that it is sharp on fine screens; `tools/film.mjs` makes it with the cover. The three pictures on a game's page,
  `shot1-3.jpg`, are real play with a card of text over it: the words are in `promo/cards.mjs`, the pictures under them in `promo/play/`, and
  `node tools/promo.mjs cards [id]` puts them together. To take new pictures of play, see the top of `tools/promo.mjs`.
- The players, the couch and their phones are drawn by `tools/couch.mjs` (`node tools/couch.mjs` paints `scene.png` again). The build puts
  the phones on the page as an SVG, and `site.css` moves the thumbs.
- `public/share.jpg` (1200 x 630) is the picture for shared links to every page except the games' own. After adding games: `node tools/share.mjs`.
- When the legal texts or what is stored changes, change `updated` in `site.json`. Fill in `ico` there once the company is registered.

## Add or update a game

The Controls pictures on a game's page come from the game's own `js/controls.js`; the build stops without it.

`../base-game/docs/PLATFORM.md` has the checklist, including the animated gif (418 x 300) every game needs before it is published. For Survivor Dungeon Co-op, run its
`tools/build-itch.sh` first: the site uses `export/itch`.

## Moving between games

After a game, or from a lobby, "Play something different" takes the main screen, its phones and its online players to
another game with the same room code, in the same way of playing. In couch games any phone can choose it.

- The build adds `public/switch.js` to every game page and controller. It holds the picker and the moving; its comment
  lists what a game can call. `modes` in `games.json` decides which games are offered.
- A main screen opens as `/play/<id>/index.html?room=CODE&host=couch` (or `online`, `solo`). A game must accept both.
- Room codes stay the same because each game's rooms have their own prefix on the relay.
- **Let everyone vote** in the same picker, once two people have joined: every phone and online player gets the list, and the main screen
  counts. It takes 30 seconds, or 5 more once everyone has voted. A tie is drawn at random; if nobody votes, everyone stays. The
  main screen itself has one vote, for whoever plays there with keys or gamepads. `npm run test:vote` tries it in real browsers.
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

Statistics and error reports are optional, and each waits for its own yes (the question is in `public/js/site.js`, the answer holds for half a
year). Everything else is needed for what the player asked for. Counting anything new means it must fit what the popup and the legal pages
say, or those change first, `couchcoop.choice` gets a new meaning, and everyone is asked again.

`couchcoop_plays` has a number for each game, day and kind (opened, joined, rooms, players, rounds, groups that went on to another
game). `couchcoop_errors` has what broke, for 90 days. Look at both in Supabase's Table Editor.

## Statistics

Open `dashboards/index.html` (double-click it, or `npm run stats`): overview, all games, one game, visitors, pages, accounts and health, straight
from Supabase. "Example data" shows them with made-up numbers. The folder is never published.

- `public/stats.js` is on every page, game and phone. It sends single facts to add up, such as "a visit from a phone". There is no visitor
  number: the browser itself works out whether a visit is the first today, this week or ever, from `couchcoop.seen`, and sends only the answer.
- `couchcoop_stats` has a total for each day, game, fact and answer. `couchcoop_count_stats` lists the facts it takes; others are ignored. 25 months are kept.
- **Only people who said yes are counted**, and games never ask: someone who comes straight to a game or a phone controller by a link or QR code, and
  never answered on the site, is not in the numbers. Accounts, scores and bug reports come from the database itself, and count everyone.
- `dashboards/key.js` opens them. It is on this computer only, and git ignores it. The database has just its fingerprint, and the key opens nothing but these
  totals, the errors and the bug reports. No secret Supabase key is needed. For another computer, copy the file there yourself. If it gets
  out: `npm run stats:key -- --new`, then run `supabase/setup.sql`.
- Anyone can send made-up numbers, as with every counter on the web. There is a limit to how many different ones a day can have.

## Bug reports

`"bugReports"` in `site.json` turns them on or off, with their lines in the Privacy Policy and Cookies page. Until `setup.sql` has been run
for a new game, its reports are saved under the game `platform`, with the real name first in `details`.

"Report a bug" is on every pause screen, on phones too, and on each game's page. The form is `couchkit/report.js`, and `js/report.js`
sends it, without anything about who sent it. Read them in `couchcoop_reports` in the Table Editor: `at` is when, `page` is where
(main screen, phone, or the site), and `details` has the moment in the game, the browser, the site's version and recent errors.
Tick `done` when one is dealt with. They are deleted after 180 days, and at most 300 a day are taken.

## Set up once

1. **Supabase**: run `supabase/setup.sql` in the SQL Editor, add
   `https://couchcoop.io/account/` under Authentication, URL Configuration, Redirect URLs, then fill in `.env.local` (see `.env.example`). Without it
   the site works without accounts. Both values are public; never put a secret key there.
2. **Vercel**: `npx vercel login`, `npm run build`, then `npx vercel link --cwd dist`. The link is kept between builds.
3. **Domains**: add couchcoop.io, www.couchcoop.io, couchcoop.ai and www.couchcoop.ai to the Vercel project, and enter
   the records it shows at GoDaddy.

Live play runs through the relay on Fly.io (`jamference-multi`); Supabase holds accounts, saves, friends, scores, counts and error reports.
