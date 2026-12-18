const SITE='https://panggihsieh.github.io/school3d-site/expert.html';
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export async function expertPreview(request,env){
 const url=new URL(request.url),match=url.pathname.match(/^\/expert-preview\/(MOE\d+)\/([a-f0-9-]{36})\/([a-f0-9-]{36})(\/image)?$/);
 const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff'};
 if(!match)return new Response('預覽不存在',{status:404,headers});
 if(request.method!=='GET')return new Response('Method not allowed',{status:405,headers});
 if(!env.EXPERT_CASES)return new Response('服務尚未啟用',{status:503,headers});
 const [,tree,id,key,image]=match,stub=env.EXPERT_CASES.get(env.EXPERT_CASES.idFromName(tree));
 const result=await stub.fetch(new Request(`https://expert.internal/expert/${tree}/${id}/preview${image?'/image':''}`,{headers:{'X-Preview-Key':key}}));
 if(!result.ok)return new Response('分享預覽已失效',{status:result.status,headers});
 if(image)return new Response(result.body,{headers:{...headers,'Content-Type':'image/jpeg'}});
 const data=await result.json(),title=escape(data.label+'｜校樹辨識求救'),target=SITE+'?tree='+tree+'&case='+id;
 const imageURL=escape(url.origin+url.pathname+'/image');
 return new Response(`<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,nofollow"><title>${title}</title><meta property="og:title" content="${title}"><meta property="og:description" content="請專家協助辨識校樹，提供辨識依據與補拍需求。"><meta property="og:image" content="${imageURL}"><meta property="og:type" content="website"></head><body><h1>${title}</h1><p>正在開啟專家辨識案件…</p><a id="open" href="${escape(target)}">開啟案件</a><noscript>請啟用 JavaScript 以傳遞專家連結憑證。</noscript><script>const target=${JSON.stringify(target)};document.getElementById('open').href=target+location.hash;if(new URLSearchParams(location.hash.slice(1)).has('token'))location.replace(target+location.hash);</script></body></html>`,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"}});
}
