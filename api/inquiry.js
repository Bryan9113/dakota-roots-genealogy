const packages = new Set(['Not sure yet','Starter — $99','Heritage — $249','Legacy — $449+','Custom project']);
const origins=new Set(['https://dakotarootsgenealogy.com','https://www.dakotarootsgenealogy.com']);
export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json; charset=utf-8');
  const respond=(code,data)=>res.status(code).json(data);
  if(req.method!=='POST'){res.setHeader('Allow','POST');return respond(405,{ok:false,error:'Method not allowed.'});}
  if(!origins.has(req.headers.origin)||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')) return respond(403,{ok:false,error:'Invalid request.'});
  let data;
  try {
    if(Number(req.headers['content-length']||0)>24000)return respond(413,{ok:false,error:'Request too large.'});
    if(typeof req.body==='string')data=JSON.parse(req.body);
    else data=req.body;
    if(!data||typeof data!=='object'||Array.isArray(data)||Buffer.byteLength(JSON.stringify(data),'utf8')>24000)return respond(400,{ok:false,error:'Invalid request.'});
  }catch{return respond(400,{ok:false,error:'Invalid request.'});}
  const fields=['name','email','package','location','message','website','requestId'];
  if(fields.some(k=>typeof data[k]!=='string'))return respond(400,{ok:false,error:'Invalid inquiry.'});
  const name=data.name.trim(),email=data.email.trim(),pkg=data.package.trim(),location=data.location.trim(),message=data.message.trim(),requestId=data.requestId;
  if(data.website.trim()||!name||name.length>120||!email||email.length>254||!(/^[^\s@]+@[^\s@]+\.[^\s@]+$/).test(email)||!message||message.length>4000||location.length>200||!packages.has(pkg)||!/^[a-f0-9-]{36}$/i.test(requestId))return respond(400,{ok:false,error:'Please check your name, email and inquiry.'});
  const endpoint=process.env.DAKOTA_INQUIRY_URL,token=process.env.DAKOTA_INQUIRY_SECRET;
  if(!endpoint||!token||!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint))return respond(503,{ok:false,error:'Please use our backup inquiry form.'});
  try{
    const upstream=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,email,package:pkg,location,message,website:'',requestId,token}),redirect:'follow',signal:AbortSignal.timeout(25000)});
    if(!upstream.ok)throw Error('Submission service error');
    const result=await upstream.json();
    if(result.ok!==true)return respond(503,{ok:false,error:'Please try again or use our backup form.'});
    if(result.notified===false)console.error('Inquiry saved but alert was unavailable.');
    return respond(200,{ok:true});
  }catch{console.error('Inquiry submission could not be verified.');return respond(502,{ok:false,error:'Could not confirm your inquiry. Please try again or use our backup form.'});}
}
