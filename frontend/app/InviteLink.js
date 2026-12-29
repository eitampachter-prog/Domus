'use client';
import {useState} from 'react';

// Sends the household invite link: the device share sheet, or the clipboard where there is none.
export default function InviteLink({code}){
  const [msg,set]=useState(''),[link,url]=useState('');
  const text='הזמנה להצטרף לבית שלנו ב־Domus';
  async function send(){
    const invite=location.origin+'/invite/'+code;
    set('');
    try{
      if(navigator.share)await navigator.share({title:'Domus',text,url:invite});
      else {await navigator.clipboard.writeText(invite);set('הקישור הועתק. אפשר להדביק אותו בהודעה.');}
    }catch(e){
      if(e.name==='AbortError')return;
      url(invite);set('לא הצלחנו לשתף. אפשר להעתיק את הקישור מכאן:');
    }
  }
  return <div>
    <button type="button" className="wide" onClick={send}>שליחת קישור לבית</button>
    <p><a className="touch-link" target="_blank" rel="noreferrer" href="#" onClick={e=>{e.currentTarget.href='https://wa.me/?text='+encodeURIComponent(text+' '+location.origin+'/invite/'+code);}}>שליחה בוואטסאפ (נפתח בלשונית חדשה)</a></p>
    <p role="status">{msg}</p>
    {link&&<p className="code" dir="ltr">{link}</p>}
  </div>;
}
