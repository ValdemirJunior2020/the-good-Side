// Explicit publisher policy shared by worker and API. Unknown publishers are discovery only.
// Wikimedia news text is CC BY 4.0 unless otherwise noted; verify article-level notice before submission.
export const externalPublishers=[{publisher:"Wikinews",domain:"en.wikinews.org",pages:[] as string[],license:"CC BY 4.0"}];
export function externalPublisher(url:URL){return externalPublishers.find(s=>url.protocol==="https:"&&!url.port&&!url.username&&!url.password&&url.hostname===s.domain)}
export function hasExternalLicense(html:string){return /creativecommons\.org\/licenses\/by\/4\.0\//i.test(html)&&!/(?:article|page) (?:is|was) (?:not licensed|excluded from the license)/i.test(html)}
