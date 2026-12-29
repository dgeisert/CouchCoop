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
| `/join/?code=CODE`, `/j/CODE` | Finds which game a code belongs to, from the relay's list of rooms |

A game running on the site makes QR codes for the site by itself. couchcoop.ai and the www addresses redirect to couchcoop.io.

## Add or update a game

1. Add it to `games.json`: `source` is the folder with its `index.html` and `controller.html`, `prefix` its room prefix.
2. Add a cover at `public/covers/<id>.jpg` (630 x 500 or larger) and its id to the list in `supabase/couchcoop.sql`.
3. Run `npm run deploy`. For Survivor Dungeon Co-op, run its `tools/build-itch.sh` first: the site uses `export/itch`.

## Set up once

1. **Supabase**: run `supabase/couchcoop.sql` in the SQL Editor, then fill in `.env.local` (see `.env.example`). Without it
   the site works and play counts are off. Both values are public; never put a secret key there.
2. **Vercel**: `npx vercel login`, `npm run build`, then `npx vercel link --cwd dist`. The link is kept between builds.
3. **Domains**: add couchcoop.io, www.couchcoop.io, couchcoop.ai and www.couchcoop.ai to the Vercel project, and enter
   the records it shows at GoDaddy.

Live play runs through the relay on Fly.io (`jamference-multi`); Supabase only holds play counts.
