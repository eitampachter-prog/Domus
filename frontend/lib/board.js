// Board filters. Pure functions, so they are tested without a server or a database.
import { CATEGORIES } from './labels.js';

export const STATUS_FILTERS = [['', 'הכול'], ['open', 'פתוחות'], ['claimed', 'נלקחו'], ['needs_review', 'בבדיקה'], ['completed', 'הושלמו']];

const text = (value) => (typeof value === 'string' ? value.trim() : '');

// Offers only values the household really has. Anything else in the URL is ignored.
export function boardFilters(tasks, params = {}) {
  const categories = Object.keys(CATEGORIES).filter((c) => tasks.some((t) => t.category === c));
  const areas = [...new Set(tasks.map((t) => text(t.area)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'he'));
  const pick = (value, allowed) => (allowed.includes(text(value)) ? text(value) : '');
  const selected = {
    status: pick(params.status, STATUS_FILTERS.map(([v]) => v)),
    category: pick(params.category, categories),
    area: pick(params.area, areas),
  };
  const shown = tasks.filter((t) => (!selected.status || t.status === selected.status)
    && (!selected.category || t.category === selected.category)
    && (!selected.area || text(t.area) === selected.area));
  return { categories, areas, selected, shown };
}

export function boardHref(selected) {
  const query = new URLSearchParams(Object.entries(selected).filter(([, v]) => v)).toString();
  return query ? `/board?${query}` : '/board';
}
