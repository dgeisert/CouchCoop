// Snailkeep films itself: node tools/film.mjs --stills, then --site in coop-snailkeep, and copy media/site/ to public/media/snailkeep/.
// This file only makes the cover: node tools/cover.mjs snailkeep
export default {
  url: 'index.html', size: [1114, 800], seconds: 6,
  cover: { lines: ['Snailkeep'], picture: '../coop-snailkeep/media/title.jpg', crop: [0, 0, 1350], title: 'top:auto;bottom:24px' },
  async play({ wait }) { await wait(1000); },
};
