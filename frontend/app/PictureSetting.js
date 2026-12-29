'use client';

import { useState } from 'react';
import { setPicture } from './actions.js';
import { squared, uploadError, uploadPhoto } from './upload.js';

// Upload, replace or remove a profile picture. `target` is 'me' or 'household'.
export default function PictureSetting({ target, current, what }) {
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(file) {
    setBusy(true);
    setStatus(file ? 'מעלים את התמונה…' : 'מסירים את התמונה…');
    try {
      const id = file ? (await uploadPhoto(file, squared)).id : null;
      const { ok } = await setPicture(target, id);
      if (!ok) throw new Error('failed');
      setStatus(file ? 'התמונה נשמרה.' : 'התמונה הוסרה.');
    } catch (error) {
      setStatus(uploadError(error));
    }
    setBusy(false);
  }

  return (
    <div className="picture-setting">
      <label className="button file secondary">{current ? 'החלפת' : 'העלאת'} {what}
        <input type="file" accept="image/*" aria-disabled={busy} onClick={(e) => { if (busy) e.preventDefault(); }} onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file && !busy) save(file);
        }} />
      </label>
      {current && <button type="button" className="secondary" aria-disabled={busy} onClick={() => { if (!busy) save(null); }}>הסרת {what}</button>}
      <p role="status" className="hint">{status}</p>
    </div>
  );
}
