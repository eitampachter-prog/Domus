'use client';

import Problem from './Problem.js';

export default function RootError({ retry }) {
  return <main id="main"><Problem retry={retry} /></main>;
}
