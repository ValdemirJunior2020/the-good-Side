import "dotenv/config";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {fileURLToPath,pathToFileURL} from "node:url";
import {join} from "node:path";
import {canonicalUrl,isUnfinishedOutcomeHeadline,recentDate,type Finding,type Source} from "./world-research.js";

// This module never approves or publishes news. It can only submit vetted
// Obscura findings to the separate API pending-review endpoint.
const root=fileURLToPath(new URL("../../../",import.meta.url));
const reportPath=join(root,"services","research-worker","data","world-research-last.json");
const sourcesPath=fileURLToPath(new URL("../world-sources.json",import.meta.url));
const sha=(value:string)=>createHash("sha256").update(value).digest("hex");
export type WorldDraft={
 news_id:string;title:string;summary:string;full_summary:string;category:string;
 publisher:string;original_url:string;source_published_at:string;content_hash:string;
 confidence_score:number;positivity_score:number;language:string;country:string;image_url:string;
};
export function parseWorldDate(value:string):string|null{
 const m=value.match(/^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),?\s+(\d{1,2})\/(\d{1,2})\/(20\d{2})\s+-\s+(\d{1,2}):(\d{2})$/i);
 const time=m?Date.UTC(Number(m[3]),Number(m[1])-1,Number(m[2]),Number(m[4]),Number(m[5])):Date.parse(value);
 if(!Number.isFinite(time))return null;
 const date=new Date(time);
 if(m&&date.toISOString().slice(0,10)!==m[3]+"-"+m[1].padStart(2,"0")+"-"+m[2].padStart(2,"0"))return null;
 return date.toISOString();
}
export function toWorldDraft(finding:Finding,sources:readonly Source[],now=Date.now()):WorldDraft|null{
 const source=sources.find(item=>item.publisher===finding.publisher);
 if(!source||finding.verdict!=="candidate"||finding.confidence<85||finding.positivity<85)return null;
 if(typeof finding.summary!=="string"||finding.summary.trim().length<35||finding.summary.length>400||
    typeof finding.title!=="string"||finding.title.trim().length<15||finding.title.length>300)return null;
 if(isUnfinishedOutcomeHeadline(finding.title)||/\b(?:deadly|killed|airstrikes?|explosion|war\b|ebola|devastating|crisis|suffering|tragedy)\b/i.test(finding.title))return null;
 if(/[\u3400-\u9fff]/u.test(finding.title+" "+finding.summary))return null;
 const date=parseWorldDate(finding.publishedAt);
 if(!date||!recentDate(date,now,14))return null;
 let url:string;
 try{
  url=canonicalUrl(finding.url,source.hosts);
  const path=new URL(url).pathname.toLowerCase();
  if(!source.paths.some(prefix=>path.startsWith(prefix)))return null;
 }catch{return null;}
 const title=finding.title.trim().replace(/â€™/g,"’").replace(/â€“/g,"–").replace(/â€œ/g,"“").replace(/â€\u009d/g,"”");
 const summary=finding.summary.trim();
 return {news_id:sha(url).slice(0,24),title,summary,full_summary:summary,category:source.category,
  publisher:source.publisher,original_url:url,source_published_at:date,
  content_hash:sha(title.toLowerCase().replace(/[^a-z0-9]/g,"")),
  confidence_score:finding.confidence,positivity_score:finding.positivity,
  language:"en",country:"",image_url:""};
}
export async function runWorldSubmit(shouldSubmit=false){
 const report=JSON.parse(await readFile(reportPath,"utf8")) as {mode:string;findings:Finding[]};
 if(report.mode!=="read-only"||!Array.isArray(report.findings))throw Error("Invalid Obscura report");
 const sources=JSON.parse(await readFile(sourcesPath,"utf8")) as Source[];
 const drafts=report.findings.map(f=>toWorldDraft(f,sources)).filter((f):f is WorldDraft=>!!f);
 console.log(JSON.stringify({mode:shouldSubmit?"submit-pending":"preview-only",eligible:drafts.length,
  stories:drafts.map(d=>({title:d.title,publisher:d.publisher,source:d.original_url}))},null,2));
 if(!shouldSubmit)return {eligible:drafts.length,submitted:0,duplicates:0,failed:0};
 const base=process.env.API_URL||"http://127.0.0.1:8788";
 const api=new URL(base);
 if(!["http:","https:"].includes(api.protocol)||api.username||api.password||
  (!["127.0.0.1","localhost"].includes(api.hostname)&&process.env.WORLD_ALLOW_REMOTE_API!=="true"))throw Error("Remote API requires explicit WORLD_ALLOW_REMOTE_API=true");
 const key=process.env.RESEARCH_WORKER_KEY?.trim();
 if(!key)throw Error("Missing RESEARCH_WORKER_KEY");
 let submitted=0,duplicates=0,failed=0;
 for(const draft of drafts){
  try{
   const ac=new AbortController();const timer=setTimeout(()=>ac.abort(),20000);
   let response:Response;
   try{response=await fetch(new URL("/worker/world-candidates",api),{
    method:"POST",redirect:"error",signal:ac.signal,
    headers:{"content-type":"application/json","x-worker-key":key},
    body:JSON.stringify(draft)
   });}finally{clearTimeout(timer);}
   if(!response.ok){failed++;console.error("Obscura pending submission failed:",response.status,draft.news_id);continue;}
   const result=await response.json() as {data?:{duplicate?:boolean;approval?:string}};
   if(result.data?.duplicate)duplicates++;else submitted++;
   console.log("[Obscura] "+(result.data?.duplicate?"Existing":"Pending review")+": "+draft.title);
  }catch(error){failed++;console.error("Obscura pending submission error:",error instanceof Error?error.message:String(error));}
 }
 const stats={eligible:drafts.length,submitted,duplicates,failed,published:0};
 console.log(JSON.stringify(stats));
 if(failed)process.exitCode=1;
 return stats;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 runWorldSubmit(process.argv.includes("--submit")).catch(error=>{console.error(error);process.exitCode=1;});
}
