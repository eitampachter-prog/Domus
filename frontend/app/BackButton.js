'use client';

import { usePathname, useRouter } from 'next/navigation';

// The screen one level up, for when there is no earlier page to return to (direct link, new tab).
function parentOf(path) {
  if (path.endsWith('/complete')) return path.slice(0, -'/complete'.length);
  if (path.startsWith('/tasks/')) return '/board';
  return '/';
}

export default function BackButton() {
  const path = usePathname();
  const router = useRouter();
  if (path === '/') return null;

  function goBack() {
    const nav = window.navigation;
    if (nav?.currentEntry) {
      // Skip entries of the same screen (status filters, ?msg= after an action),
      // so one press always moves to a different screen.
      const previous = nav.entries()
        .slice(0, nav.currentEntry.index)
        .findLast((entry) => new URL(entry.url).pathname !== path);
      if (previous) nav.traverseTo(previous.key);
      else router.push(parentOf(path));
    } else if (window.history.length > 1) router.back();
    else router.push(parentOf(path));
  }

  return (
    <button type="button" className="back" onClick={goBack}>
      <span aria-hidden="true">→</span> חזרה
    </button>
  );
}
