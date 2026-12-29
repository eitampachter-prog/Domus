'use client';
import {useState} from 'react';
import {createAuthClient} from '@neon/auth/next';

const GoogleG = () => <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.5l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.5 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.2 5.5-4.7 7.2l7.6 5.9c4.4-4.1 6.9-10.1 6.9-17.6z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.100 0 24s.9 7.600 2.600 10.800l7.900-6.100z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.600-5.900c-2.100 1.400-4.900 2.300-8.300 2.300-6.300 0-11.600-4-13.500-9.800l-7.900 6.100C6.500 42.600 14.600 48 24 48z"/></svg>;

export default function Providers({flags}){
  const [msg,set]=useState('');
  const [busy,wait]=useState(false);
  async function login(provider,email){
    if(busy)return;
    wait(true);
    set('');
    try {
      const auth=createAuthClient();
      const callbackURL=location.origin+'/join';
      const r=provider==='magic'?await auth.signIn.magicLink({email,callbackURL}):await auth.signIn.social({provider,callbackURL});
      if(r.error)throw Error();
      if(provider==='magic')set('כדאי לבדוק בתיבת הדואר אם התקבל קישור כניסה.');
    }catch{set('הכניסה דרך הספק אינה זמינה. אפשר להמשיך עם סיסמה.');}
    finally{wait(false);}
  }
  return <>
    {['google','apple'].filter(k=>flags[k]).map(k=><p key={k}><button className="secondary wide provider" aria-disabled={busy} onClick={()=>login(k)}>{k==='google'&&<GoogleG />}המשך עם {k==='google'?'Google':'Apple'}</button></p>)}
    {flags.magic&&<details className="box"><summary>כניסה בקישור חד־פעמי</summary>
      <form onSubmit={e=>{e.preventDefault();login('magic',new FormData(e.currentTarget).get('email'));}}>
        <label>כתובת מייל<input type="email" name="email" dir="ltr" required /></label>
        <button aria-disabled={busy}>שליחת קישור כניסה</button>
      </form></details>}
    <div role="status">{msg}</div>
  </>;
}
