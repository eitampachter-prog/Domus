'use client';

import Problem from './Problem.js';

// Replaces the root layout when the layout itself fails, so it brings its own document.
export default function GlobalError({ retry }) {
  return (
    <html lang="he" dir="rtl">
      <body style={{ fontFamily: 'system-ui, sans-serif', background: '#fbf6e9', color: '#141414', textAlign: 'center' }}>
        <main id="main"><Problem retry={retry} /></main>
      </body>
    </html>
  );
}
