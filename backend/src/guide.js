// The house guide: short notes about the home that any member may add, edit or remove.
// It is separate from chores, so nothing here reads or changes points.
const MAX_TIPS = 100;
const clean = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export function guide({ sql, api, member }) {
  const fail = (c, status, error) => c.json({ error }, status);
  const tipId = (c) => (/^\d{1,9}$/.test(c.req.param('id')) ? Number(c.req.param('id')) : null);
  const read = async (c) => {
    const body = (await c.req.json().catch(() => null)) ?? {};
    const tip = { title: clean(body.title, 60), body: clean(body.body, 500), area: clean(body.area, 40) || null };
    return tip.title && tip.body ? tip : null;
  };

  // With ?area= only the tips of that room are returned. The AI names rooms freely, so
  // "המטבח" and "מטבח" count as the same room.
  api.get('/guide', member, async (c) => {
    const hid = c.get('me').household_id;
    const area = clean(c.req.query('area'), 40) || null;
    const tips = await sql`
      SELECT g.id, g.title, g.body, g.area, g.updated_at, m.name AS updated_by_name
      FROM guide_tips g JOIN members m ON m.id = g.updated_by
      WHERE g.household_id = ${hid}
        AND (${area}::text IS NULL OR regexp_replace(g.area, '^ה', '') = regexp_replace(${area}::text, '^ה', ''))
      ORDER BY g.area NULLS FIRST, g.id`;
    return c.json({ tips });
  });

  api.post('/guide', member, async (c) => {
    const me = c.get('me');
    const tip = await read(c);
    if (!tip) return fail(c, 400, 'invalid');
    const [row] = await sql`INSERT INTO guide_tips (household_id, title, body, area, updated_by)
      SELECT ${me.household_id}, ${tip.title}, ${tip.body}, ${tip.area}, ${me.id}
      WHERE (SELECT count(*) FROM guide_tips WHERE household_id = ${me.household_id}) < ${MAX_TIPS}::int RETURNING id`;
    return row ? c.json({ id: row.id }, 201) : fail(c, 409, 'full');
  });

  api.put('/guide/:id', member, async (c) => {
    const me = c.get('me');
    const tip = await read(c);
    if (!tip) return fail(c, 400, 'invalid');
    const rows = await sql`UPDATE guide_tips SET title = ${tip.title}, body = ${tip.body}, area = ${tip.area},
      updated_by = ${me.id}, updated_at = now() WHERE id = ${tipId(c)}::int AND household_id = ${me.household_id} RETURNING id`;
    return rows.length ? c.json({ ok: true }) : fail(c, 404, 'not_found');
  });

  api.delete('/guide/:id', member, async (c) => {
    const rows = await sql`DELETE FROM guide_tips WHERE id = ${tipId(c)}::int AND household_id = ${c.get('me').household_id} RETURNING id`;
    return rows.length ? c.json({ ok: true }) : fail(c, 404, 'not_found');
  });
}
