'use client';

import { useEffect, useState } from 'react';

// Screen readers announce a status only when its text changes after the page is there,
// so the text goes in after the first render and leaves again once it has been read.
export default function Announce({ text }) {
  const [said, say] = useState('');
  useEffect(() => {
    const on = setTimeout(() => say(text), 100);
    const off = setTimeout(() => say(''), 5000);
    return () => { clearTimeout(on); clearTimeout(off); };
  }, [text]);
  return <p role="status" className="sr">{said}</p>;
}
