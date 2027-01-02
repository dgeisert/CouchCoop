// The words on the promo pictures: three cards for each game, laid over a picture of play by `node tools/promo.mjs cards [id]` (see there).
// The site reads the titles from here too, for who cannot see the pictures (tools/build.mjs).
//   ink: the card's text and edge; paper, text: other colours for a dark card; font: another font for the titles
//   cards: [{ title: [lines], text, chips: [words], place: 'tl t tr l r bl b br', w: width of 1920, size: of the title (made smaller when a line does not fit), css,
//             zoom: [times, x, y] shows a part of the picture, with the middle at x, y (0 to 1) }]
const fonts = new URL('../../coop-snowball-fight/web/assets/fonts/', import.meta.url).href;
const CHIP = ['#d83a50', '#2f6fd6', '#23864d', '#a8620a'];
const at = { tl: 'left:64px;top:60px', t: 'left:0;right:0;margin:auto;top:32px', tr: 'right:64px;top:60px', l: 'left:64px;top:50%;translate:0 -50%', r: 'right:64px;top:50%;translate:0 -50%', bl: 'left:64px;bottom:64px', b: 'left:0;right:0;margin:auto;bottom:34px', br: 'right:64px;bottom:64px' };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export const page = (g, c, picture) => {
  const [z, x, y] = c.zoom || [1, 0.5, 0.5], off = (v, k) => Math.min(0, Math.max(k - k * z, k / 2 - v * k * z)), mid = 'tb'.includes(c.place), tilt = c.tilt ?? (c.place.includes('l') ? -1.3 : mid ? 1 : 1.4);
  return `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Title; src: url('${fonts}display.ttf'); } @font-face { font-family: Body; src: url('${fonts}body.ttf'); }
body { margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: #000; } img { position: absolute; width: ${1920 * z}px; height: ${1080 * z}px; left: ${off(x, 1920)}px; top: ${off(y, 1080)}px; object-fit: cover; }
.card { position: absolute; box-sizing: border-box; width: ${c.w || (mid ? 1240 : 820)}px; ${at[c.place]}; ${c.css || ''}; rotate: ${tilt}deg; text-align: ${mid ? 'center' : 'left'}; background: ${g.paper || '#fff'}; color: ${g.text || g.ink}; border: 7px solid ${g.ink}; border-bottom-width: 17px; border-radius: 42px; padding: 34px 46px 32px; box-shadow: 0 20px 46px #0006; }
h2 { font: 400 ${c.size || 92}px/1.02 ${g.font || 'Title'}; margin: 0 0 14px; letter-spacing: .005em; white-space: nowrap; } p { font: 700 41px/1.28 Body; margin: 0; text-wrap: ${mid ? 'balance' : 'pretty'}; }
.chips { display: flex; gap: 12px; margin-bottom: 20px; justify-content: ${mid ? 'center' : 'start'}; } .chips span { font: 400 34px/1 Title; color: #fff; border: 5px solid ${g.ink}; border-radius: 99px; padding: 9px 22px 11px; }
</style><img src="${picture}"><div class="card">${c.chips ? `<div class="chips">${c.chips.map((t, i) => `<span style="background:${CHIP[i % 4]}">${esc(t)}</span>`).join('')}</div>` : ''}<h2>${c.title.map(esc).join('<br>')}</h2><p>${esc(c.text)}</p></div>
<script>document.fonts.ready.then(() => { const h = document.querySelector('h2'); for (let s = ${c.size || 92}; s > 50 && h.scrollWidth > h.clientWidth; s -= 2) h.style.fontSize = s + 'px'; });</script>`;
};

export const CARDS = {
  'acorn-rangers': { ink: '#3b2a1a', cards: [
    { title: ['Run, bounce,', 'glide!'], text: '24 levels through a forest in the sky, full of platforms that swap when you jump.', place: 'br', zoom: [1.25, 0.6, 0.42] },
    { title: ['Your friends are trampolines'], text: 'Bounce off a head to get higher, swap powers, and pop the bubble of anyone who fell.', place: 'b', zoom: [1.25, 0.45, 0.6] },
    { title: ['Stomp the smog'], text: 'Four worlds, four boss fights, and nine powers to find and share.', place: 'b', zoom: [1.3, 0.5, 0.75] },
  ] },
  'bonk-brigade': { ink: '#33213f', cards: [
    { title: ['Bonk together!'], text: 'Launch a goblin, keep it in the air, and let your friends join the combo.', place: 'b', zoom: [1.15, 0.6, 0.57] },
    { title: ['Eight lands. Eight bosses.'], text: 'Get off the red marks before they go off, then hit back.', place: 'b', zoom: [1.15, 0.57, 0.57] },
    { title: ['Everybody gets a power'], text: 'Six heroes, each with their own combo and a star power that helps the whole team.', place: 'b', zoom: [1.2, 0.6, 0.58] },
  ] },
  brass: { ink: '#2b1a14', font: 'Rockwell, serif', cards: [
    { title: ['The orders are up here.', 'The levers are not.'], size: 72, text: 'Shout what the letter says, and hope that somebody is near the right machine.', place: 'bl', w: 1040, zoom: [1.09, 0.54, 0.459] },
    { title: ['Mind the kraken'], size: 86, text: 'Hammer its arms off the ship, put out the fires, and keep reading orders.', place: 'b' },
    { title: ['ALL HANDS!'], size: 92, text: 'When the bell rings, everybody jumps, winds, runs, or stands very, very still.', place: 'b' },
  ] },
  brinebound: { ink: '#1d2f4a', cards: [
    { chips: ['Steer', 'Load', 'Fire!'], title: ['One ship.', 'Everybody works.'], text: 'One steers, one runs for cannonballs, and somebody has to mend the hole.', place: 'br', zoom: [1.3, 0.42, 0.45] },
    { title: ['It has got the ship!'], text: 'Slash the tentacles and fire the cannons. It is only a very worried kraken.', place: 'b', zoom: [1.35, 0.45, 0.56] },
    { title: ['A whole ocean to explore'], text: 'Trade, storm strongholds and follow the lights. Your world is saved for everybody aboard.', place: 'b', zoom: [1.3, 0.4, 0.58] },
  ] },
  captcha: { ink: '#2b2350', cards: [
    { title: ['Who are the AIs?'], text: 'Everybody at this party says they are human. A few of them are lying.', place: 't' },
    { title: ['Your card is a secret'], text: '32 roles, each with a power of its own. Read yours on your phone, then bluff.', place: 'bl', w: 1000 },
    { title: ['Vote with your feet'], text: 'Accuse somebody, hear them out, and unplug every AI before the upload is done.', place: 'b' },
  ] },
  'castle-clobber': { ink: '#2b2350', cards: [
    { title: ['Your camp is your army'], text: 'Every turn, a copy of the whole camp marches down the road to fight.', place: 'b', zoom: [1.6, 0.3, 0.62] },
    { title: ['Gold now, or more later?'], text: 'Dig the mine, or buy one more grunt. Send your teammates whatever you can spare.', place: 'b', zoom: [1.9, 0.42, 0.5] },
    { title: ['Humans, elves, orcs, dwarves'], text: 'Four peoples that play their own way, and great beasts for whoever studies the pact.', place: 'b', zoom: [1.8, 0.68, 0.5] },
  ] },
  dumplings: { ink: '#43230f', cards: [
    { chips: ['Grab', 'Swing', 'Let go!'], title: ['Hang on to', 'each other'], text: 'Two noodle arms hold towels, noodles, drawers and friends.', place: 'bl', w: 760 },
    { title: ['Toast is transport'], text: 'Toasters launch you, hobs burn your bottom, and friends pull you up.', place: 'tl', w: 780 },
    { title: ['Nobody gets', 'left behind'], text: 'Get every dumpling on to the plate at the top. And somebody has to carry the raw egg.', place: 'tl', w: 780 },
  ] },
  grumblewick: { ink: '#35285c', cards: [
    { title: ['Build by day'], text: 'Walls, towers and troops: 13 kinds of building, with five levels each.', place: 'b' },
    { title: ['Hold by night'], text: 'Hordes of hundreds come down the roads, and they want your lantern off.', place: 't' },
    { title: ['Or go and find them first'], text: 'Call your troops, leave the light, and hunt twelve mini-bosses in the wild.', place: 'b', zoom: [1.2, 0.4, 0.58] },
  ] },
  'hurry-scurry': { ink: '#3b2436', cards: [
    { title: ['One word. Five seconds.'], text: '118 tiny jobs, and the clock runs faster and faster.', place: 'b' },
    { chips: ['Tilt', 'Shake', 'Swipe', 'Wind'], title: ['Your phone is every tool'], text: 'Hatch the egg, dry the dog, land the pancake. Or do not move at all.', place: 't' },
    { title: ['Four hearts for everybody'], text: 'Every fourth job is for the whole team at once.', place: 't' },
  ] },
  'little-big-hunt': { ink: '#2a2350', cards: [
    { title: ['Tiny hunters. Huge monsters.'], text: 'Twelve hunts in six storybook lands, with something much bigger at the end of each.', place: 't' },
    { title: ['Crimson means move!'], text: 'Learn its tricks, dash through the trouble, and hit what it throws straight back.', place: 't' },
    { chips: ['Dash', 'Slide', 'Bounce'], title: ['Four weapons, twice your size'], text: 'Long jumps, wall jumps and seven charms to make the hunt your own.', place: 't' },
  ] },
  meowy: { ink: '#4a2c1d', cards: [
    { chips: ['Chop', 'Boil', 'Bake'], title: ['Dinner is nearly ready'], text: 'Cook every dish on the menu and get it to the table before the guests arrive.', place: 'b', zoom: [1.62, 0.55, 0.52] },
    { title: ['The cats', 'have plans'], size: 66, text: 'Boop them off the counters, and clean up after them.', place: 'br', w: 560 },
    { title: ['Too many cooks? Never.'], text: 'Up to eight chefs share one kitchen, through 40 levels and an endless dinner.', place: 'b', zoom: [1.7, 0.5, 0.53] },
  ] },
  'not-raccoons': { ink: '#34264a', cards: [
    { title: ['Two raccoons. One coat.'], text: 'One is the legs. The other is the arms, and does all the talking.', place: 'b', zoom: [1.5, 0.3, 0.62] },
    { title: ['Just act natural'], text: 'Fix the hat, the moustache and the tail before anybody looks.', place: 'br', w: 800, zoom: [1.3, 0.4, 0.545] },
    { title: ['Snacks to the wagon!'], text: 'Fill the coat, empty it, and do not look suspicious.', place: 'l', w: 700 },
  ] },
  'queens-favour': { ink: '#33213f', cards: [
    { title: ['Race across the kingdom'], text: 'Be the first to reach the Queen, before she travels on. Mind the trolls.', place: 'tl', w: 860, css: 'left:32px;top:32px' },
    { title: ['A mini game every round'], text: '12 of them, and your phone is something else in each: reins, a cauldron, a treasure map.', place: 'b', css: 'bottom:176px' },
    { title: ['Charm the Queen'], text: 'Dance, duel and outwit the court. Her last favours can still turn everything around.', place: 't', css: 'top:60px' },
  ] },
  'rusty-zephyr': { ink: '#3a2418', font: 'Rockwell, serif', cards: [
    { chips: ['Steer', 'Load', 'Patch'], title: ['More jobs', 'than hands'], size: 80, text: 'Feed the boiler, load the guns and patch the holes, all at once.', place: 'tr', w: 720 },
    { title: ['It has us!'], size: 76, text: 'Pry off the tentacles before the Cloud Kraken takes the ship.', place: 'l', w: 540 },
    { title: ['Twelve voyages'], size: 68, text: 'Rescue castaways, guard a train, race a storm, and face the Dreadnought.', place: 'l', w: 520 },
  ] },
  saddlewing: { ink: '#2a2350', cards: [
    { title: ['Catch what shines'], text: 'Your mount knows the way. You steer, shoot, roll, and grab every coin.', place: 'b', zoom: [1.35, 0.5, 0.6] },
    { title: ['Everything red hurts'], text: 'Roll through the shots. Somebody in a bubble? Fly in and pop it.', place: 'b', zoom: [1.35, 0.5, 0.6] },
    { title: ['Ten lands, and then the sky'], text: 'Eight mounts with their own powers, forks in the road, and bosses with a trick.', place: 'b', zoom: [1.35, 0.5, 0.62] },
  ] },
  snailkeep: { ink: '#37264d', cards: [
    { title: ['Defend the snail!'], text: 'It fell asleep with a castle on its back, and everybody wants a nibble.', place: 'br' },
    { title: ['Build. Upgrade. Repeat.'], text: 'Run to a place and choose what stands there: freeze them, burn them, or roll boulders.', place: 'b' },
    { title: ['That one is big'], text: 'Call badgers, squirrels and hedgehogs to fight beside you. Four bosses are on the road.', place: 'b' },
  ] },
  snowball: { ink: '#22305c', cards: [
    { chips: ['Hold', 'Aim', 'Release!'], title: ['One throw.', 'The whole squad.'], text: 'Charge up, aim the landing spot, and everybody in your squad lets fly together.', place: 'bl', zoom: [1.25, 0.6, 0.49] },
    { title: ["Two hits and you're out!"], text: 'Pick up free teammates as you run past, grow your squad, and storm the rival forts.', place: 'b', zoom: [1.3, 0.3, 0.5] },
    { title: ['Flags, hills, last one standing'], size: 84, text: 'Four ways to fight, for two to four teams. The computer fills every empty place.', place: 'b', zoom: [1.35, 0.45, 0.42] },
  ] },
  survivor: { ink: '#e0a84a', paper: '#1b1220f2', text: '#ffe3ad', cards: [
    { title: ['Your hero fights by itself'], text: 'You move, dodge and time your ability while hundreds close in.', place: 'br' },
    { chips: ['Move', 'Dash', 'Ability'], title: ['Get out of the circle'], text: 'Every floor ends with a boss, and every run unlocks something for the next.', place: 'b', zoom: [1.4, 0.7, 0.6] },
    { title: ['Clear a room. Pick a power.'], text: '18 classes, and upgrades to choose between the doors.', place: 'b' },
  ] },
  trundle: { ink: '#3c2413', cards: [
    { title: ['Stop, thief!'], text: 'Bandits run off with your crates. Knock them over and carry the goods back.', place: 'b', zoom: [1.4, 0.4, 0.55] },
    { title: ['Buy cheap. Sell far away.'], text: 'Fill the wagon, pick a road, and bring everything safely to a town that wants it.', place: 'bl', w: 900 },
    { title: ['New wheels, new lands'], text: 'Eight lands, from meadows to snow and fire, with five big beasts who think the road is theirs.', place: 'b', zoom: [1.15, 0.5, 0.56] },
  ] },
  'wave-wars': { ink: '#3b2d5c', cards: [
    { title: ['One board. One silly army.'], text: 'Everybody puts critters on the same board, then it fights by itself.', place: 'b', zoom: [1.2, 0.4, 0.58] },
    { title: ['Three the same make one better'], size: 84, text: '36 critters in six types and six families, and they make each other stronger.', place: 'b', zoom: [1.4, 0.45, 0.64] },
    { title: ['Brace for the boss'], text: 'One after every five waves. Put the bear in front, and cheer together.', place: 'b', zoom: [1.3, 0.5, 0.61] },
  ] },
  wildwake: { ink: '#24443a', cards: [
    { title: ['Wake the dead ground'], text: 'Dust and rust give way to green wherever the little spirits go.', place: 'b', zoom: [1.15, 0.5, 0.56] },
    { title: ['A city without a house'], text: 'Plant berries, ponds and burrows, and the animals come home.', place: 'b', zoom: [1.15, 0.5, 0.56] },
    { title: ['Where you plant matters'], text: '33 plants, homes and workshops to fit together, in chains up to five steps long.', place: 'b' },
  ] },
};
