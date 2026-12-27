'use client';
import {useState} from 'react';
import {createAuthClient} from '@neon/auth/next';

export default function Providers({flags}){
  const [msg,set]=useState('');
  const [busy,wait]=useState(false);
  async function login(provider,email){
    wait(true);
    set('');
    try {
      const auth=createAuthClient();
      const callbackURL=location.origin+'/join';
      const r=provider==='magic'?await auth.signIn.magicLink({email,callbackURL}):await auth.signIn.social({provider,callbackURL});
      if(r.error)throw Error();
      if(provider==='magic')set('בדקו בתיבת הדואר אם התקבל קישור כניסה.');
    }catch{set('הכניסה דרך הספק אינה זמינה. אפשר להמשיך עם סיסמה.');}
    finally{wait(false);}
  }
  return <>
    {['google','apple'].filter(k=>flags[k]).map(k=><p key={k}><button className="secondary wide" disabled={busy} onClick={()=>login(k)}>המשך עם {k==='google'?'Google':'Apple'}</button></p>)}
    {flags.magic&&<details className="box"><summary>כניסה בקישור חד־פעמי</summary>
      <form onSubmit={e=>{e.preventDefault();login('magic',new FormData(e.currentTarget).get('email'));}}>
        <label>כתובת מייל<input type="email" name="email" dir="ltr" required /></label>
        <button disabled={busy}>שליחת קישור כניסה</button>
      </form></details>}
    <div role="status">{msg}</div>
  </>;
}
