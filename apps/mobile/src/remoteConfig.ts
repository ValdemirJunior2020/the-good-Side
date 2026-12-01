import {auth} from "./client";
// Read-only public config from the administrator-controlled Supabase service.
// No privileged keys or admin operations are available from the mobile app.
const ROOT="https://tqdqekxvisgmotibjiwb.supabase.co/functions/v1/goodside-admin";
export type PublicSetting={key:string;value:string};
export type GalleryAvatar={avatar_id:string;label:string;image_url:string;credit:string;active?:boolean;sort_order?:number};
async function get<T>(route:string,token?:string):Promise<T>{
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
 try{
  const r=await fetch(ROOT+"?route="+encodeURIComponent(route),{headers:token?{Authorization:"Bearer "+token}:{},signal:controller.signal});
  const data=await r.json() as {ok:boolean;data:T;error?:string};
  if(!r.ok||!data.ok)throw Error(data.error||"Unable to retrieve remote settings");
  return data.data;
 }finally{clearTimeout(timer)}
}
export async function getPublicSettings():Promise<Record<string,string>>{
 const rows=await get<PublicSetting[]>("public-settings");
 return Object.fromEntries(rows.map(r=>[r.key,r.value]));
}
export async function getPublicAvatars():Promise<GalleryAvatar[]>{
 return get<GalleryAvatar[]>("public-avatars");
}
// Personal requests must use the same rotating session as the main API.
async function personal<T>(route:string,token:string,method="GET",body?:unknown):Promise<T>{
 const owner=auth.currentUser;
 if(!owner)throw Error("Sign in to continue.");
 const sameAccount=()=>auth.currentUser?.email===owner.email&&auth.currentUser?.provider===owner.provider;
 const request=async(accessToken:string)=>{
  if(!sameAccount())throw Error("Your account changed. Please retry.");
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
  try{
   const r=await fetch(ROOT+"?route="+encodeURIComponent(route),{method,headers:{"Content-Type":"application/json",Authorization:"Bearer "+accessToken},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:controller.signal});
   return {status:r.status,response:await r.json() as {ok:boolean;data:T;error?:string}};
  }finally{clearTimeout(timer)}
 };
 const initial=await auth.getFreshToken()||token;
 let result=await request(initial);
 if(result.status===401&&(owner.provider==="email"||owner.provider==="apple")){
  if(!sameAccount())throw Error("Your account changed. Please retry.");
  const fresh=auth.currentUser?.token!==initial?auth.currentUser?.token:await auth.getFreshToken(true);
  if(fresh)result=await request(fresh);
 }
 if(!sameAccount())throw Error("Your account changed. Please retry.");
 if(result.status===401)throw Error(owner.provider==="google"?"Your Google session has expired or could not be verified. Reconnect your account once to save changes.":"Your account could not be verified. Please reconnect if the problem persists.");
 if(result.status>=400||!result.response.ok)throw Error(result.response.error||"Unable to update your account.");
 return result.response.data;
}
export async function getPersonalAvatar(token:string):Promise<string|null>{
 return (await personal<{image_url:string|null}>("my-avatar",token)).image_url;
}
export async function savePersonalAvatar(token:string,avatarId:string):Promise<{avatar_id:string;image_url:string}>{
 return personal("my-avatar",token,"POST",{avatar_id:avatarId});
}
export async function clearPersonalAvatar(token:string):Promise<void>{
 await personal("my-avatar",token,"DELETE");
}

export async function syncManagedProfile(token:string,display_name:string):Promise<void>{
 const response=await fetch(ROOT+"?route=my-profile",{
  method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},
  body:JSON.stringify({display_name:display_name.slice(0,80)})
 });
 if(!response.ok)throw Error("Admin profile synchronization unavailable");
}
