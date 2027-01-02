export default [
  { name: 'day', wait: 500, n: 4, gap: 2500 },
  { name: 'trial', stage: `async (g, s) => { s.setReady ||= 0; const a = s.all.filter((p) => p.alive); for (let i = 0; i < 400 && s.ph !== 'trial'; i++) { if (s.ph === 'day') s.accuse?.(a[1].id, a[4].id); await new Promise((r) => setTimeout(r, 100)); } }`, wait: 3500, n: 5, gap: 2000 },
];
