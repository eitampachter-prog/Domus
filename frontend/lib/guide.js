// House guide helpers. Pure functions, so they are tested without a server.
export const IDEAS = ['ברז המים הראשי', 'לוח החשמל', 'פינוי אשפה ומיחזור', 'מכונת הכביסה', 'טלפון של ועד הבית'];
export const AREAS = ['מטבח', 'סלון', 'חדר אמבטיה', 'שירותים', 'מרפסת', 'כניסה', 'חדר שינה'];

// Groups keep the server's order: the whole home first, then room by room.
export function byArea(tips) {
  const groups = new Map();
  for (const tip of tips) groups.set(tip.area, [...(groups.get(tip.area) ?? []), tip]);
  return [...groups].map(([area, items]) => ({ area, title: area ?? 'לכל הבית', items }));
}

// Ideas the home has not written about yet.
export const ideasLeft = (tips) => IDEAS.filter((idea) => !tips.some((t) => t.title === idea));

// Rooms to suggest: the usual ones and any the home already uses.
export const areasFor = (tips) => [...new Set([...AREAS, ...tips.map((t) => t.area).filter(Boolean)])];
