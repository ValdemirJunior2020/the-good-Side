import test from "node:test";
import assert from "node:assert/strict";
import {discoverLinks,canonicalUrl,articleMetadata,recentDate,isErrorPage,normalizeScore,aspcaVisiblePublishedDate,discoverHtmlLinks,prioritizeLinks,discoverNihFeedLinks,isUnfinishedOutcomeHeadline,type Source} from "./world-research.js";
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

test("normalizes fractional Ollama scores while preserving 0–100 scores",()=>{
 assert.equal(normalizeScore(0.9),90);
 assert.equal(normalizeScore(0.85),85);
 assert.equal(normalizeScore(95),95);
 assert.throws(()=>normalizeScore(-1));
 assert.throws(()=>normalizeScore(101));
});
test("recognizes publisher publication dates in time elements and alternate metadata",()=>{
 assert.equal(articleMetadata('<meta name="parsely-pub-date" content="2026-12-03T12:00:00Z"><meta property="og:title" content="Community Restores Forest">').publishedAt,"2026-12-03T12:00:00Z");
 assert.equal(articleMetadata('<time datetime="2026-12-03T12:00:00Z">December 3, 2026</time>').publishedAt,"2026-12-03T12:00:00Z");
});
test("skips article-category landing pages",()=>{
 assert.deepEqual(discoverLinks("https://www.unicef.org/stories/explainers\tExplainers\nhttps://www.unicef.org/stories/community-builds-school\tSchool",{
  ...source,hosts:["unicef.org"],paths:["/stories/"]
 }),["https://www.unicef.org/stories/community-builds-school"]);
});

test("ASPCA rendered headline and standalone publication date are accepted despite punctuation encoding",()=>{
 const text="Navigation\nToadΓÇÖs Leap From Suspected Dogfighting Operation to Couch Potato\nDecember 1, 2026\nAfter their rescue, Toad got medical care.\nOn May 2, 2026, he was adopted.";
 assert.equal(aspcaVisiblePublishedDate(text,"Toadâ€™s Leap From Suspected Dogfighting Operation to Couch Potato"),"December 1, 2026");
});
test("ASPCA fallback ignores story dates and pages missing headline",()=>{
 assert.equal(aspcaVisiblePublishedDate("Toad's Leap\nToad was adopted on May 2, 2026.","Toad's Leap"),"");
 assert.equal(aspcaVisiblePublishedDate("Site menu\nDecember 1, 2026\nOther story","Toad's Leap"),"");
});

test("accepts recent Fish and Wildlife custom dates but rejects stale ones",()=>{
 const now=Date.parse("2026-12-04T12:00:00Z");
 assert.equal(recentDate("Tue, 12/01/2026 - 23:36",now),true);
 assert.equal(recentDate("Tue, 03/08/2022 - 10:06",now),false);
 assert.equal(recentDate("Tue, 13/38/2026 - 23:36",now),false);
});

test("HTML fallback extracts relative and absolute NIH article URLs, rejecting outsiders",()=>{
 const nih:Source={...source,id:"nih",hosts:["nih.gov"],listing:"https://www.nih.gov/news-events/news-releases",paths:["/news-events/news-releases/"]};
 const html='<a href="/news-events/news-releases/new-discovery">Fresh</a><a href="https://www.nih.gov/news-events/news-releases/new-discovery?utm_source=x">Duplicate</a><a href="https://evil.example/news-events/news-releases/fake">Fake</a>';
 assert.deepEqual(discoverHtmlLinks(html,nih),["https://www.nih.gov/news-events/news-releases/new-discovery"]);
});
test("FWS prioritizes current dated paths but still includes undated paths",()=>{
 const fws:Source={...source,id:"fws"};
 const old="https://www.fws.gov/story/old";
 const recent="https://www.fws.gov/press-release/2026-12/new-conservation-work";
 const newer="https://www.fws.gov/press-release/2025-01/outdated";
 assert.deepEqual(prioritizeLinks([old,newer,recent],fws,Date.parse("2026-12-04T12:00:00Z")),[recent,old,newer]);
});

test("UNICEF constructive headlines take priority without bypassing editorial screening",()=>{
 const unicef:Source={...source,id:"unicef",hosts:["unicef.org"],paths:["/press-releases/"]};
 const links=[
  "https://www.unicef.org/press-releases/deadly-airstrikes-worsen-crisis",
  "https://www.unicef.org/press-releases/education-program-improves-access",
  "https://www.unicef.org/press-releases/other-update"
 ];
 assert.deepEqual(prioritizeLinks(links,unicef),[links[1],links[2],links[0]]);
});

test("NIH official RSS fallback accepts only permitted original article URLs",()=>{
 const nih:Source={...source,id:"nih",hosts:["nih.gov"],paths:["/news-events/news-releases/"]};
 const xml='<rss><channel><link>https://www.nih.gov/news-events/news-releases</link><item><link>https://www.nih.gov/news-events/news-releases/approved-test</link></item><item><link>https://fake.nih.gov.evil.example/news-events/news-releases/other</link></item></channel></rss>';
 assert.deepEqual(discoverNihFeedLinks(xml,nih),["https://www.nih.gov/news-events/news-releases/approved-test"]);
});
test("unfinished conservation proposals fail closed, completed outcomes remain eligible for screening",()=>{
 assert.equal(isUnfinishedOutcomeHeadline("Whooping Crane Draft Revised Recovery Plan Available"),true);
 assert.equal(isUnfinishedOutcomeHeadline("Service Seeks Comment on Proposed Actions to Address Rats"),true);
 assert.equal(isUnfinishedOutcomeHeadline("New Water System Benefits Wildlife and Ranching"),false);
});
