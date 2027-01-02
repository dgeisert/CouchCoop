// Four phones, played here as in films/survivor.mjs: the lobby, the dungeon from above with the game's own bars, and a boss. F9, F11 and Shift+F1 are the game's filming keys.
import film from '../films/survivor.mjs';
const near = { ...film }, far = { ...film, async play(o) { const keys = o.page.keyboard, no = async () => {}; await film.play({ ...o, page: new Proxy(o.page, { get: (p, k) => (k === 'keyboard' ? { down: no, up: no, press: (key, q) => (key === 'F9' ? keys.press(key, q) : no()) } : typeof p[k] === 'function' ? p[k].bind(p) : p[k]) }) }); } };
export default [{ name: 'room', film: far, wait: 2500, n: 7, gap: 1500 }, { name: 'boss', keys: ['F11'], wait: 3000, n: 7, gap: 1500 }, { name: 'horde', film: near, wait: 0, n: 7, gap: 900 }];
