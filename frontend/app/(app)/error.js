'use client';

import Problem from '../Problem.js';

// The household layout around this screen already has the main landmark.
export default function ScreenError({ retry }) {
  return <Problem retry={retry} />;
}
