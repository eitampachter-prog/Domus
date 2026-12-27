import { cache } from 'react';
export const features=cache(async()=>{
  if(!process.env.BACKEND_URL)return {};
  try {
    const res=await fetch(process.env.BACKEND_URL+'/features',{cache:'no-store',signal:AbortSignal.timeout(4000)});
    return res.ok?await res.json():{};
  } catch {return {};}
});
