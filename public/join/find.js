// Which game is a room code for? The relay lists its rooms as "<game prefix><code>"; games.json gives the prefixes.
export const cleanCode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 8);
export function findRooms(code, rooms, games) {
  const c = cleanCode(code).toLowerCase();
  if (c.length < 4) return [];
  return games.filter((g) => rooms.some((r) => r.room === g.prefix + c)).map((g) => {
    const online = rooms.find((r) => r.room === g.prefix + c).where === 'Online';
    return { ...g, url: `/play/${g.id}/` + (online ? 'index.html?join=' : 'controller.html?room=') + c.toUpperCase() };
  });
}
