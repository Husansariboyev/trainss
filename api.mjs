import {getStore} from "@netlify/blobs";
import {randomBytes,scryptSync,timingSafeEqual} from "node:crypto";
export const config={path:"/api"};
const J=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{"content-type":"application/json"}});
const hash=(p,salt)=>scryptSync(p,salt,32).toString("hex");
export default async req=>{
  if(req.method!=="POST")return J({error:"POST kerak"},405);
  let b;try{b=await req.json()}catch{return J({error:"Noto'g'ri so'rov"},400)}
  const s=getStore("chat");
  const users=(await s.get("users",{type:"json"}))||{};
  let msgs=(await s.get("msgs",{type:"json"}))||[];
  const save=()=>s.setJSON("users",users);
  const clean=(v,n)=>String(v||"").trim().slice(0,n);
  const newToken=(u)=>{const t=randomBytes(24).toString("hex");u.tokens=[...(u.tokens||[]).slice(-4),t];return t};

  if(b.a==="register"){
    const name=clean(b.name,20),key=name.toLowerCase(),age=+b.age;
    if(name.length<3)return J({error:"Ism kamida 3 belgi bo'lsin"});
    if(String(b.pass||"").length<4)return J({error:"Parol kamida 4 belgi bo'lsin"});
    if(!(age>=10&&age<=99))return J({error:"Yosh 10 dan 99 gacha bo'lsin"});
    if(users[key])return J({error:"Bu ism band"});
    const salt=randomBytes(8).toString("hex");
    users[key]={name,salt,hash:hash(b.pass,salt),age,bio:clean(b.bio,120),emoji:clean(b.emoji,4)||"🙂",followers:[],tokens:[]};
    const token=newToken(users[key]);await save();return J({token});
  }
  if(b.a==="login"){
    const key=clean(b.name,20).toLowerCase(),u=users[key];
    if(!u||!timingSafeEqual(Buffer.from(hash(String(b.pass||""),u.salt)),Buffer.from(u.hash)))return J({error:"Ism yoki parol noto'g'ri"});
    const token=newToken(u);await save();return J({token});
  }
  const me=Object.keys(users).find(k=>b.token&&users[k].tokens.includes(b.token));
  if(!me)return J({error:"auth"},401);
  if(b.a==="send"){
    const text=clean(b.text,500);if(text){msgs.push({u:me,text,t:Date.now()});msgs=msgs.slice(-300);await s.setJSON("msgs",msgs)}
  }
  if(b.a==="follow"&&users[b.to]&&b.to!==me){
    const f=users[b.to].followers,i=f.indexOf(me);i<0?f.push(me):f.splice(i,1);await save();
  }
  if(b.a==="update"){
    const u=users[me],age=+b.age;
    if(age>=10&&age<=99)u.age=age;u.bio=clean(b.bio,120);u.emoji=clean(b.emoji,4)||u.emoji;await save();
  }
  const out={};
  for(const k in users){const u=users[k];out[k]={name:u.name,age:u.age,bio:u.bio,emoji:u.emoji,subs:u.followers.length,iFollow:u.followers.includes(me),
    following:Object.values(users).filter(x=>x.followers.includes(k)).length}}
  return J({me,users:out,msgs:msgs.slice(-100)});
};
