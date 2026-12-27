import { cache } from 'react';
import { api } from './api.js';

// One request per page view, shared by the page and its title.
export const loadTask = cache((id) => api(`/tasks/${/^\d{1,9}$/.test(id) ? id : 0}`));

export async function taskTitle(params, prefix = '') {
  const r = await loadTask((await params).id);
  return { title: r.ok ? prefix + r.data.task.title : r.status >= 500 ? undefined : 'המטלה לא נמצאה' };
}
