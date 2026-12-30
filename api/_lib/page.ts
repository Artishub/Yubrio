// What the pages for people without the app look like: plain HTML, so they open fast on slow phones.
import { operator } from './operator.js';
import { escape } from './ring.js';

// The colors, sizes and type of the app (src/design/tokens.ts).
const style = `
@font-face{font-family:Gabarito;src:url(/gabarito.woff2) format("woff2");font-weight:800;font-display:swap}
@font-face{font-family:Figtree;src:url(/figtree.woff2) format("woff2");font-weight:600;font-display:swap}
:root{color-scheme:light dark;--page:light-dark(#fff,#17120f);--text:light-dark(#17120f,#fff);--main:light-dark(#17120f,#ff6a3d);--on-main:light-dark(#fff,#17120f);--soft:light-dark(#6a605a,#bdb3ac);--quiet:light-dark(#f1ede9,#302823);--line:light-dark(#eae5e1,#38302b);--field:light-dark(#f6f3f0,#27201c);--field-text:var(--text);--hint:var(--soft)}
.open{color-scheme:light;--text:#17120f;--main:#17120f;--on-main:#fff;--soft:rgb(23 18 15/.8);--quiet:rgb(23 18 15/.11);--line:rgb(23 18 15/.18);--field:#fff;--hint:#756b65}
*{box-sizing:border-box;margin:0}body{background:var(--page);color:var(--text);font:600 17px/1.42 Figtree,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-text-size-adjust:100%}
main{max-width:460px;margin:auto;padding:max(20px,3vh) 24px 40px;display:grid;gap:16px}
h1,h2,.label,.strong,b,svg,button,.button,legend,summary{font-family:Gabarito,Figtree,system-ui,sans-serif;font-weight:800}
h1{font-size:clamp(34px,11vw,46px);line-height:1.04;letter-spacing:-.025em;overflow-wrap:anywhere;hyphens:auto;text-wrap:balance}h2,legend{font-size:20px;line-height:1.25}
.label{font-size:17px;line-height:1.3;color:var(--main);margin-bottom:-10px;overflow-wrap:anywhere}.strong{font-size:20px;line-height:1.25}.small,small{font-size:15px;line-height:1.35;color:var(--soft)}small{display:block}
.lines{display:grid;gap:6px;text-align:center}.left{text-align:left}.center{text-align:center}p,span{overflow-wrap:anywhere}p a{color:inherit;display:inline-block;padding:10px 0}
.ring{overflow:visible;display:block;width:min(100%,300px,42vh);min-width:220px;margin:4px auto}.note{font-family:Figtree,system-ui,sans-serif;font-weight:600}
form{display:grid;gap:12px}input[name=name]{font:inherit;font-size:19px;min-height:58px;width:100%;border:0;border-radius:29px;padding:0 24px;background:var(--field);color:var(--text)}input::placeholder{color:var(--hint);opacity:1}
button,.button{display:grid;place-items:center;min-height:58px;width:100%;padding:8px 14px;border:0;border-radius:29px;font-size:19px;line-height:1.25;text-align:center;text-decoration:none;color:var(--text);background:none;cursor:pointer}
.main{background:var(--main);color:var(--on-main)}.quiet{background:var(--quiet)}button:active,.button:active{opacity:.8}
.answers{display:grid;grid-template-columns:1fr 1fr;gap:10px}.answers .main,.answers :nth-child(2):last-child{grid-column:1/-1}[aria-current]:not(.main){box-shadow:inset 0 0 0 3px var(--main)}
fieldset{border:0;padding:0;display:grid;gap:8px}legend{padding:0 0 10px}
.time{display:flex;align-items:center;gap:14px;min-height:74px;padding:12px 16px;border-radius:28px;background:var(--field);cursor:pointer}.time input{position:absolute;opacity:0}.time svg{flex:none;width:46px}.time circle{fill:none;stroke:currentColor;stroke-width:7;rotate:-90deg;transform-origin:center}.time circle:first-child{opacity:.2}.time text{font-size:17px;text-anchor:middle;fill:currentColor}.time b{font-size:20px;line-height:1.25}.time span{flex:1}
.time:has(:checked){background:var(--main);color:var(--on-main)}.time:has(:checked) small{color:inherit}.time::after{content:"";flex:none;width:9px;height:17px;margin:-5px 6px 0 0;border:solid;border-width:0 3.5px 3.5px 0;rotate:42deg;visibility:hidden}.time:has(:checked)::after{visibility:visible}
section{background:var(--field);border-radius:28px;padding:18px 20px;display:grid;gap:4px}.open section{background:var(--quiet)}ul{padding:0;list-style:none}li{display:flex;align-items:center;gap:12px;min-height:64px;border-top:1px solid var(--line)}li:first-child{border:0}li>span{flex:1}li button{min-height:44px;font-size:17px;border-radius:22px;padding:0 16px}
summary{min-height:52px;display:flex;align-items:center;justify-content:center;gap:12px;font-size:17px;cursor:pointer;list-style:none}summary::-webkit-details-marker{display:none}summary::after{content:"";width:8px;height:8px;margin-top:-5px;border:solid;border-width:0 3px 3px 0;rotate:45deg}details[open] summary::after{rotate:225deg;margin-top:5px}details .answer{padding-top:8px}
.problem{font-family:Gabarito,Figtree,system-ui,sans-serif;font-weight:800;font-size:18px;line-height:1.3;padding:14px 20px;border-radius:22px;background:var(--field);text-align:center}
footer{display:flex;justify-content:center;gap:24px;font-size:15px}footer a{color:var(--soft);padding:12px 0}
:focus-visible,.time:has(:focus-visible){outline:3px solid var(--text);outline-offset:3px}
@media (prefers-reduced-motion:no-preference){
@view-transition{navigation:auto}
@keyframes rise{from{opacity:0;transform:translateY(22px)}}@keyframes pop{from{opacity:0;transform:scale(.4)}40%{opacity:1}}@keyframes line{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}@keyframes jump{35%{transform:translate(var(--x),var(--y)) scale(1.16)}}
.seat{transform-box:fill-box;transform-origin:center}
.first main>:not(.ring),:target main>:not(.ring){animation:rise .4s .24s cubic-bezier(.16,1,.3,1) backwards}.first main>:nth-child(-n+2){animation-delay:0s}
.first .line{stroke-dasharray:1;animation:line .6s .16s cubic-bezier(.2,.7,.3,1) backwards}.first .seat{animation:pop .42s calc(.12s + var(--turn)*60ms) cubic-bezier(.34,1.56,.64,1) backwards}
:target .own{stroke-dasharray:1;animation:line .65s .25s cubic-bezier(.2,.7,.3,1) backwards}.settled:target .seat{animation:jump .46s calc(.9s + var(--turn)*70ms) cubic-bezier(.16,1,.3,1)}
}
`;

/** `first` is for someone who has not answered yet: everything comes in once. The ring closes only right after an answer, at the address with #answered. */
export function page(locale: string, status: number, body: string, look?: { page: string; settled?: boolean; first?: boolean }, preview?: { title: string; description: string; picture?: string }) {
  const title = escape(preview?.title ?? 'Yubrio');
  const social = preview ? `<meta property="og:title" content="${title}"><meta property="og:description" content="${escape(preview.description)}"><meta property="og:site_name" content="Yubrio">${preview.picture ? `<meta property="og:image" content="${escape(preview.picture)}"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">` : ''}` : '';
  const { address, email } = operator();
  const german = locale.startsWith('de');
  const legal = address.length && email ? `<footer><a href="/datenschutz">${german ? 'Datenschutz' : 'Privacy'}</a><a href="/impressum">${german ? 'Impressum' : 'Imprint'}</a></footer>` : '';
  return new Response(`<!DOCTYPE html>
<html lang="${locale.slice(0, 2)}"${look ? ` id="answered" class="open${look.settled ? ' settled' : ''}${look.first ? ' first' : ''}" style="--page:${look.page}"` : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>${social}<meta name="robots" content="noindex">${look ? `<meta name="theme-color" content="${look.page}">` : ''}
<style>${style}</style></head><body><main>${body}${legal}</main></body></html>`, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; img-src 'self'; font-src 'self'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    },
  });
}
