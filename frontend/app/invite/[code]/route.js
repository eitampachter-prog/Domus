import { NextResponse } from 'next/server';
import {features} from '../../../lib/features.js';
export async function GET(request,{params}){
  const {code}=await params;
  if(!/^[A-Z2-9]{6}$/.test(code)||!(await features()).invites)return new Response(null,{status:404});
  const response=new NextResponse(null,{status:303,headers:{Location:'/join','Cache-Control':'no-store'}});
  response.cookies.set('domus-invite',code,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/join',maxAge:1800});
  return response;
}
