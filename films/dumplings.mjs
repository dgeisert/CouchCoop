// The cover film of Dumplings Can't Climb is made by the game's own tool, which plays its best tricks one after another:
//   cd ../coop-goofy-climbing && node tools/film.mjs --stills && node tools/film.mjs --site
export default { url: 'index.html', async play() { throw new Error('Film this game with its own tool: see films/dumplings.mjs.'); },
  cover: { picture: '../coop-goofy-climbing/media/cheer.jpg', size: [1920, 1200], crop: [200, 0, 1512], lines: ['Dumplings', "Can't Climb"], title: 'color:#fff6e0' } };
