// the film sends two pirates at a time: for the beasts they are sent far away
export default [
  { name: 'fight', wait: 300, n: 6, gap: 1200 },
  { name: 'kraken', stage: `(g, s) => { s.fs = []; const own = s.spawnShip.bind(s); s.spawnShip = (k, x, z, o) => own(k, x + 400, z, o); s.spawnBeast('kraken', { x: s.S.x + 9, z: s.S.z + 13 }); }`, wait: 3500, n: 6, gap: 1300 },
  { name: 'serpent', stage: `(g, s) => { s.be = null; s.spawnBeast('serpent', { x: s.S.x + 9, z: s.S.z + 13 }); }`, wait: 3500, n: 5, gap: 1300 },
];
