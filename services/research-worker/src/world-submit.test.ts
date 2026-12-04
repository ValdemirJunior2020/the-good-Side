import test from "node:test";
import assert from "node:assert/strict";
import {toWorldDraft,parseWorldDate} from "./world-submit.js";
import type {Finding,Source} from "./world-research.js";
const source:Source={id:"nasa",publisher:"NASA",category:"science",listing:"https://www.nasa.gov/news/recently-published/",hosts:["nasa.gov","science.nasa.gov"],paths:["/general/","/blogs/","/missions/","/science-research/"],status:"research_only"};
const finding:Finding={publisher:"NASA",category:"science",url:"https://www.nasa.gov/general/research-success/",title:"NASA Successfully Completes a Major Research Milestone",publishedAt:"2026-12-03T12:00:00Z",summary:"NASA successfully completed the research milestone and published its results with supporting evidence.",confidence:95,positivity:90,verdict:"candidate",reason:"Evidence supported"};
const now=Date.parse("2026-12-04T12:00:00Z");
test("Obscura candidate creates API-compatible pending draft",()=>{
 const draft=toWorldDraft(finding,[source],now);
 assert.ok(draft);
 assert.equal(draft.publisher,"NASA");
 assert.equal(draft.category,"science");
 assert.equal(draft.confidence_score,95);
 assert.equal(draft.source_published_at,"2026-12-03T12:00:00.000Z");
 assert.equal(draft.original_url,finding.url);
 assert.equal(draft.news_id.length,24);
});
test("source, freshness and positivity checks reject unsafe report entries",()=>{
 assert.equal(toWorldDraft({...finding,verdict:"rejected"},[source],now),null);
 assert.equal(toWorldDraft({...finding,confidence:80},[source],now),null);
 assert.equal(toWorldDraft({...finding,positivity:80},[source],now),null);
 assert.equal(toWorldDraft({...finding,publishedAt:"2026-08-01"},[source],now),null);
 assert.equal(toWorldDraft({...finding,url:"https://nasa.gov.evil.example/general/fake"},[source],now),null);
 assert.equal(toWorldDraft({...finding,publisher:"Unknown"},[source],now),null);
 assert.equal(toWorldDraft({...finding,title:"Deadly Airstrikes Hit School and Families"},[source],now),null);
 assert.equal(toWorldDraft({...finding,title:"Whooping Crane Draft Revised Recovery Plan Available"},[source],now),null);
});
test("wildlife publisher's custom date serializes to ISO",()=>{
 assert.equal(parseWorldDate("Thu, 12/03/2026 - 18:43"),"2026-12-03T18:43:00.000Z");
 assert.equal(parseWorldDate("Thu, 13/33/2026 - 18:43"),null);
});
