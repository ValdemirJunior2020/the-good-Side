import test from "node:test";
import assert from "node:assert/strict";
import {discoverLinks,canonicalUrl,articleMetadata,recentDate,isErrorPage,type Source} from "./world-research.js";
const source:Source={id:"nasa",publisher:"NASA",category:"science",listing:"https://www.nasa.gov/news/recently-published/",hosts:["nasa.gov"],paths:["/general/","/blogs/"],status:"research_only"};
test("extracts article links, removes tracking, ignores navigation and lookalikes",()=>{
 const text="https://www.nasa.gov/general/story/?utm_source=test\tStory\nhttps://www.nasa.gov/general/story/\tDuplicate\nhttps://www.nasa.gov/news/\tNavigation\nhttps://nasa.gov.evil.example/general/fake/\tFake";
 assert.deepEqual(discoverLinks(text,source),["https://www.nasa.gov/general/story/"]);
});
test("rejects non-HTTPS, private, credentialed, or unapproved URLs",()=>{
 for(const url of ["http://www.nasa.gov/general/x/","https://127.0.0.1/general/x/","https://bad.example/general/x/","https://user:pass@nasa.gov/general/x/"])
  assert.throws(()=>canonicalUrl(url,source.hosts));
});
test("reads metadata regardless of meta attribute order",()=>{
 const html='<meta content="NASA Completes Test Successfully" property="og:title"><meta property="article:published_time" content="2026-12-03T12:00:00Z"><link rel="canonical" href="https://www.nasa.gov/general/test/">';
 assert.deepEqual(articleMetadata(html),{title:"NASA Completes Test Successfully",publishedAt:"2026-12-03T12:00:00Z",canonical:"https://www.nasa.gov/general/test/"});
});
test("requires fresh dates and rejects blocked pages",()=>{
 const now=Date.parse("2026-12-04T12:00:00Z");
 assert.equal(recentDate("2026-12-03",now),true);
 assert.equal(recentDate("2026-07-01",now),false);
 assert.equal(recentDate("2026-12-06",now),false);
 assert.equal(isErrorPage("403 Forbidden"),true);
 assert.equal(isErrorPage("A genuine full article ".repeat(100)),false);
});
