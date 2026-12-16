/**
 * Above-the-fold critical CSS inlined in <head>. Stylesheets are no longer
 * deferred to media=print (CLS fix 2026-12-15); critical CSS still covers
 * header / COD strip / hero shell for the first paint window.
 *
 * Keep in sync with app/globals.css brand-hero / adv-band / header shells.
 */
export const CRITICAL_CSS = [
  /* Preflight scraps used above the fold (Tailwind not loaded yet while deferred) */
  "*,*:before,*:after{box-sizing:border-box}",
  "body{margin:0}",
  "img{max-width:100%;height:auto}",
  "a{color:inherit}",
  /* Announcement + header shell (compact mobile) — fixed mins stop <main> CLS */
  ".cc-chrome{display:block;width:100%}",
  ".store-announcement-bar{min-height:36px;max-height:40px;overflow:hidden}",
  ".store-site-header{min-height:56px;box-sizing:border-box}",
  "@media(min-width:768px){.store-site-header{min-height:72px}}",
  /* Phone COD band is one row — reserve final height before paint */
  ".adv-band{min-height:48px}",
  "@media(max-width:767px){.adv-band{min-height:48px}}",
  /* Must mirror globals.css exactly (inline wins ties): 1200 / 24px, 14px ≤768 (≤480 is !important there). */
  ".store-container{max-width:1200px;margin-left:auto;margin-right:auto;padding-left:24px;padding-right:24px}",
  "@media(max-width:768px){.store-container{padding-left:14px;padding-right:14px}}",
  /* Scope to the logo/search row ONLY. A bare `.store-site-header .store-container` also hit the
     mega-menu grid (`store-container mega-menu__grid`) and, being more specific than
     `.mega-menu__grid`, squashed the Shop-by-category dropdown to 72px on every page. */
  ".store-site-header .store-header-row{display:grid;height:56px;grid-template-columns:72px 1fr 72px;align-items:center}",
  ".cc-seo-nav{position:absolute!important;width:1px!important;height:1px!important;padding:0!important;margin:-1px!important;overflow:hidden!important;clip:rect(0,0,0,0)!important;clip-path:inset(50%)!important;white-space:nowrap!important;border:0!important}",
  ".store-header-desktop-nav,.store-header-desktop-actions{display:none!important}",
  "@media(min-width:768px){.store-header-desktop-nav{display:block!important}.store-header-desktop-actions{display:flex!important}.store-site-header .store-header-row{display:flex;height:72px}}",
  /* Advance band — WITHOUT flex/grid this stacks to ~540px and pushes hero LCP below the fold */
  /* contain:layout — hydration/font tweaks inside the band must not shift the gallery (CLS) */
  ".adv-band{width:100%;align-self:stretch;position:relative;overflow:hidden;color:#fff;background:linear-gradient(90deg,#8c0e13 0%,#c41e1e 50%,#8c0e13 100%);contain:layout style}",
  ".adv-band__inner{position:relative;z-index:1;max-width:1280px;margin:0 auto;padding:10px 24px;display:flex;align-items:center;gap:18px}",
  ".adv-band__icon{flex:0 0 auto;display:grid;place-items:center;width:40px;height:40px;border-radius:10px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.28);color:#fff}",
  ".adv-band__icon svg{width:22px;height:22px}",
  ".adv-band__text{flex:1 1 auto;min-width:0}",
  ".adv-band .adv-band__title{margin:0;color:#fff;font-size:16px;font-weight:800;letter-spacing:.01em;line-height:1.2}",
  ".adv-band .adv-band__sub{margin:2px 0 0;font-size:13px;line-height:1.35;color:rgba(255,255,255,.86)}",
  ".adv-band__tiers{flex:0 0 auto;display:flex;align-items:stretch;background:#fff;border-radius:10px;overflow:hidden}",
  ".adv-band__tier{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:6px 18px;line-height:1.15}",
  ".adv-band__tier+.adv-band__tier{border-left:1px solid #ececec}",
  ".adv-band__tier strong{font-size:17px;font-weight:800;color:#b0151a;white-space:nowrap}",
  ".adv-band__tier small{font-size:11px;font-weight:600;color:#4b5563;white-space:nowrap}",
  ".adv-band__cta{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;min-height:42px;padding:0 18px;border-radius:10px;background:#111;color:#fff;font-size:14px;font-weight:700;text-decoration:none}",
  "@media(max-width:1100px){.adv-band__inner{padding:10px 16px;gap:12px}.adv-band .adv-band__sub{display:none}.adv-band__tier{padding:6px 12px}}",
  ".adv-band .adv-band__mini{display:none}",
  "@media(max-width:767px){.adv-band__inner{gap:10px;min-height:48px;padding:4px 14px}.adv-band__icon,.adv-band__tiers{display:none}.adv-band .adv-band__title{font-size:13.5px}.adv-band .adv-band__mini{display:block;margin:1px 0 0;font-size:12px;line-height:1.3;color:rgba(255,255,255,.92)}.adv-band__cta{min-height:36px;padding:0 12px;border-radius:8px;background:#fff;color:#b0151a;font-size:12.5px}}",
  /* Phone homepage order + compact category banner (globals.css "Phones: products first") */
  "@media(max-width:767px){.home-flow{display:flex;flex-direction:column}.home-flow>*{order:3;min-width:0}.home-flow>.home-flow__hero{order:0}.home-flow>.home-flow__car{order:1}.home-flow>.home-flow__deals{order:2}}",
  /* Brand hero (homepage LCP) — same rules as the first half of the block in globals.css */
  ".brand-hero{position:relative;overflow:hidden;color:#fff;background:#b51919;isolation:isolate}",
  ".pst{--px:0;--py:0;--slide-time:6.5s;--ease:cubic-bezier(0.16,1,0.3,1);--pad:24px;--gutter:max(var(--pad),calc((100cqw - 1280px) / 2 + var(--pad)));position:relative;overflow:hidden;height:clamp(540px,calc(100svh - 236px),700px);container-type:size;touch-action:pan-y;color:var(--ink)}",
  ".pst,.pst__slide{--paint:radial-gradient(circle at 72% 42%,#f04141 0%,#d42222 26%,#b51919 50%,#6e0909 100%);--word:#fff;--trace:rgba(255,255,255,0.92);--ink:#fff;--soft:rgba(255,255,255,0.9);--cta-bg:#111;--cta-ink:#fff;--bounce:linear-gradient(to top,#d4222266 0%,transparent 40%);--shade:rgba(60,0,0,0.6);--glow:rgba(0,0,0,0.32);--swoosh:rgba(255,255,255,0.85)}",
  ".pst[data-tone=\"night\"],.pst__slide[data-tone=\"night\"]{--paint:radial-gradient(circle at 72% 42%,#64121a 0%,#2e0d11 26%,#161214 50%,#0a0a0b 100%);--word:#e3262d;--trace:#e3262d;--cta-bg:#e3262d;--bounce:linear-gradient(62deg,#ff3b3b 0%,#e3262d80 18%,transparent 46%);--shade:rgba(0,0,0,0.85);--glow:rgba(227,38,45,0.38);--swoosh:#e3262d}",
  ".pst[data-tone=\"silver\"],.pst__slide[data-tone=\"silver\"]{--paint:radial-gradient(circle at 72% 40%,#fff 0%,#eef0f2 28%,#d6d9dd 56%,#a9aeb6 100%);--word:#c41a1a;--trace:#c41a1a;--ink:#141414;--soft:#3b3f45;--cta-bg:#141414;--bounce:linear-gradient(to top,#c41a1a55 0%,transparent 34%);--shade:rgba(30,34,44,0.5);--glow:rgba(0,0,0,0.3);--swoosh:#d42222}",
  ".pst__slide{position:absolute;inset:0;z-index:0;visibility:hidden}",
  ".pst__slide[data-state=\"leaving\"]{z-index:1;visibility:visible}",
  ".pst__slide[data-state=\"active\"]{z-index:2;visibility:visible}",
  ".pst__paint{position:absolute;inset:0;background:var(--paint)}",
  ".pst__word{position:absolute;top:6cqh;left:calc(var(--gutter) - 0.04em);margin:0;display:flex;flex-direction:column;font-family:var(--font-heading),Rajdhani,sans-serif;font-weight:700;font-size:min(calc((100cqw - 2 * var(--gutter)) / (var(--chars) * 0.52)),calc(50cqh / 1.68));line-height:0.84;letter-spacing:-0.02em;text-transform:uppercase;color:var(--word);white-space:nowrap;pointer-events:none;user-select:none}",
  ".pst__wl{display:block;overflow:hidden;margin:-0.08em -0.06em -0.14em;padding:0.08em 0.06em 0.14em}",
  ".pst__wi{display:block}",
  ".pst__word--line{z-index:1;color:transparent;-webkit-text-stroke:clamp(1.5px,0.18cqw,3px) var(--trace)}",
  ".pst__trace{position:absolute;inset:0;pointer-events:none}",
  ".pst__copy{position:absolute;z-index:3;left:var(--gutter);bottom:6.5cqh;width:min(34rem,40cqw);color:var(--ink)}",
  ".brand-hero__h1{margin:0 0 10px;font-size:13px;font-weight:600;line-height:1.4;color:var(--soft)}",
  ".brand-hero__h1 span{white-space:nowrap}",
  ".pst__name{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}",
  ".pst__line{margin:0;max-width:30rem;font-size:clamp(15px,1.3cqw,18px);line-height:1.45;color:var(--ink);text-wrap:pretty}",
  ".pst__actions{display:flex;flex-wrap:wrap;align-items:center;gap:10px 22px;margin:16px 0 0}",
  ".pst__cta{display:inline-flex;align-items:center;gap:8px;min-height:50px;padding:0 26px;border-radius:8px;background:var(--cta-bg);color:var(--cta-ink);font-size:15px;font-weight:700;text-decoration:none;white-space:nowrap}",
  ".pst .pst__more{display:inline-flex;align-items:center;padding:6px 0;color:var(--ink);font-size:14.5px;text-decoration:underline 1px;text-underline-offset:0.3em}",
  ".brand-hero__offers{margin:14px 0 0;font-size:13.5px;color:var(--soft)}",
  ".brand-hero__offers strong{color:var(--ink)}",
  ".brand-hero__offers a{color:inherit;text-decoration:underline;text-underline-offset:3px}",
  ".pst__tray{position:absolute;z-index:3;right:var(--gutter);bottom:5cqh;display:flex;align-items:flex-end;gap:8px;color:var(--ink)}",
  ".pst__bar{display:block;height:3px;overflow:hidden;background:color-mix(in srgb,currentColor 30%,transparent)}",
  ".pst__fill{display:block;height:100%;background:currentColor;transform-origin:0 50%}",
  ".pst__pause{display:grid;place-items:center;width:2.75rem;height:2.75rem;margin-bottom:-0.6rem;padding:0;border:0;background:none;color:inherit;cursor:pointer}",
  ".pst__swoosh{position:absolute;left:42cqw;right:0;bottom:8cqh;width:58cqw;height:46cqh;overflow:visible;pointer-events:none}",
  ".pst__swoosh path{fill:none;stroke:var(--swoosh);stroke-width:10px;stroke-linecap:round;vector-effect:non-scaling-stroke;opacity:0.9}",
  ".pst__swoosh .pst__swoosh2{stroke-width:3px;opacity:0.55}",
  ".pst__car{position:absolute;z-index:1;right:calc(var(--gutter) - 1cqw);bottom:13cqh;width:min(50cqw,calc(64cqh / var(--car-ar)));aspect-ratio:1 / var(--car-ar);transform:perspective(1400px) translate(calc(var(--px) * 18px),calc(var(--py) * 8px)) rotateY(calc(var(--px) * 9deg));transition:transform 0.8s var(--ease)}",
  ".pst__carimg{display:block;width:100%;height:100%;max-width:none;object-fit:contain;filter:drop-shadow(0 2.2cqh 2.6cqh rgba(0,0,0,0.35))}",
  ".pst__shine{position:absolute;inset:0;pointer-events:none;-webkit-mask:var(--cutout) center / contain no-repeat;mask:var(--cutout) center / contain no-repeat;background:linear-gradient(112deg,transparent 38%,rgba(255,255,255,0.9) 49%,rgba(255,255,255,0.9) 51%,transparent 62%) calc(50% + var(--px) * -70%) 0 / 280% 100% no-repeat;mix-blend-mode:soft-light}",
  ".pst__pick{display:flex;flex-direction:column;align-items:flex-start;gap:2px;width:7.2rem;padding:0;border:0;background:none;color:inherit;text-align:left;cursor:pointer;opacity:0.62}",
  ".pst__pick[aria-current]{opacity:1}",
  ".pst__num{font-family:var(--font-heading),Rajdhani,sans-serif;font-size:15px;font-weight:700;line-height:1}",
  ".pst__label{width:100%;margin-bottom:8px;overflow:hidden;font-size:12.5px;font-weight:600;line-height:1.3;text-overflow:ellipsis;white-space:nowrap}",
  "@media (max-width:820px){.pst{--pad:16px;height:auto;container-type:inline-size;display:flex;flex-direction:column;padding:12px var(--pad) 14px}.pst::before{content:\"\";order:1;flex:0 0 auto;height:calc(156px + 56cqw)}.pst__copy{display:contents}.brand-hero__h1{order:0;position:relative;z-index:3;margin:0;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pst__text{order:2;position:relative;z-index:3;min-height:170px}.brand-hero__offers{order:3;position:relative;z-index:3;margin:10px 0 0;font-size:12.5px}.pst__tray{order:4;position:relative;right:auto;bottom:auto;margin-top:14px;gap:10px}.pst__word{top:36px;font-size:min(calc((100cqw - 2 * var(--pad)) / (var(--chars) * 0.52)),84px)}.pst__car{left:0;right:0;top:168px;bottom:auto;margin:0 auto;width:min(96cqw,calc(54cqw / var(--car-ar)));transform:none}.pst__swoosh{left:0;top:200px;bottom:auto;width:100%;height:44cqw}.pst__line{font-size:15px;line-height:1.4}.pst__actions{gap:4px 16px;margin-top:12px}.pst__cta{min-height:48px;padding:0 20px}.pst__more{font-size:13.5px}.pst__pick{flex:1 1 0;width:auto;min-width:0}.pst__label{display:none}.pst__num{margin-bottom:6px;font-size:14px}.pst__pause{flex:0 0 auto;width:2.5rem}}",
  /* PDP gallery — keep LCP in first viewport; sizes must match final CSS to avoid CLS */
  "[data-pdp-crumb]{min-height:40px;padding:12px 16px;font-size:14px;line-height:1.25;background:#f8f8f8;border-bottom:1px solid #e5e5e5;box-sizing:border-box}",
  "@media(max-width:767px){[data-pdp-crumb]{min-height:36px!important;padding:9px 16px!important}[data-pdp-crumb]>div{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;padding:0}.pdp-purchase-actions{position:fixed;left:0;right:0;bottom:calc(3.5rem + env(safe-area-inset-bottom,0px));z-index:40;background:#fff}}",
  ".product-detail-grid{display:block;width:100%;max-width:1280px;margin:0 auto}",
  /* Match Tailwind -mx-4 w-[calc(100%+2rem)] so full CSS does not widen the gallery (CLS) */
  ".product-images-col{width:100%;max-width:100%;min-width:0;box-sizing:border-box}",
  "@media(max-width:767px){.product-images-col{width:calc(100% + 2rem);max-width:none;margin-left:-1rem;margin-right:-1rem}}",
  "[data-pdp-gallery],.product-main-viewer{aspect-ratio:1/1;width:100%;max-width:100%;min-height:0;overflow:hidden;background:#f8f8f8;contain:layout style}",
  ".product-main-viewer img{width:100%;height:100%;max-width:none;object-fit:contain;object-position:center;display:block;background:#fff}",
  /* Reserve thumb rail height (final layout) so full CSS does not push price/badges */
  ".product-thumbs-rail{display:flex;gap:8px;padding:8px 16px 4px;min-height:72px;box-sizing:border-box;overflow-x:auto}",
  ".product-thumb-btn{width:56px;height:56px;flex:0 0 auto;border:2px solid #e5e5e5;border-radius:4px;padding:0;background:#f8f8f8;overflow:hidden}",
  /* Price row reserve — avoids font/badge CLS when full CSS arrives */
  ".pdp-price{font-size:26px;font-weight:700;line-height:1.2;min-height:1.2em}",
  ".pdp-price-was{font-size:18px;font-weight:700;line-height:1.2}",
  "@media(min-width:768px){.product-images-col{width:100%;margin-left:0;margin-right:0}.product-detail-grid{padding-top:2rem}}",
  "@media(min-width:1024px){.product-detail-grid{display:grid;grid-template-columns:minmax(280px,560px) minmax(0,1fr);gap:24px;padding:24px 16px 0;align-items:start}.product-images-col{max-width:560px}.product-main-viewer{max-width:560px}}",
  /* Category hero — reserve visual slot before deferred globals.css (PSI CLS ~0.21 on /categories/*) */
  ".cat-hero{position:relative;width:100%;height:clamp(240px,26vw,340px);border-radius:14px;overflow:hidden;isolation:isolate;background:linear-gradient(#cb2020 0,#b51919 66%,#8c1010 66.2%,#a41515 100%);color:#fff;display:flex;align-items:center}",
  ".cat-hero__copy{position:relative;z-index:2;width:50%;padding:0 0 0 4%}",
  ".cat-hero h1.cat-hero__title{margin:0;font-family:var(--font-heading),Rajdhani,sans-serif;font-weight:700;font-size:clamp(30px,4vw,52px);line-height:1.04;letter-spacing:-0.01em;color:#fff;text-wrap:balance}",
  ".cat-hero__sub{margin:14px 0 0;max-width:44ch;font-size:15px;line-height:1.5;color:rgba(255,255,255,0.92)}",
  ".cat-hero__car{position:absolute;z-index:1;right:2%;bottom:4%;width:46%;height:88%}",
  ".cat-hero__car img{width:100%;height:100%;max-width:none;object-fit:contain;object-position:100% 100%}",
  ".cat-hero__credit{position:absolute;z-index:2;right:12px;bottom:6px;font-size:10.5px;color:rgba(255,255,255,0.75);text-decoration:none}",
  ".cat-hero__plate{position:absolute;z-index:1;right:7%;top:13%;height:62%;aspect-ratio:4 / 3}",
  ".cat-hero__plate img{width:100%;height:100%;max-width:none;object-fit:cover;border-radius:10px;background:#fff}",
  "@media (max-width:767px){.cat-hero{height:112px;border-radius:10px;background:linear-gradient(#cb2020,#9d1414)}.cat-hero__copy{width:100%;padding:0 16px}.cat-hero[data-car] .cat-hero__copy{width:58%;padding-right:0}.cat-hero h1.cat-hero__title{font-size:23px}.cat-hero__sub,.cat-hero__plate,.cat-hero__credit{display:none}.cat-hero__car{right:-10px;bottom:8%;width:48%;height:86%}}",
  /* Shop / listing — hide desktop filter aside before Tailwind arrives (FOUC on /shop).
     Do NOT blanket `.hidden{display:none}` — that breaks `hidden md:grid` until full CSS. */
  ".shop-filters-aside{display:none!important;width:16rem;flex-shrink:0}",
  "@media(min-width:1024px){.shop-filters-aside{display:block!important}}",
  ".shop-listing-banner{background:#f5f5f5;border-bottom:1px solid rgba(0,0,0,.08);padding:10px 0}",
  ".shop-listing-banner h1{margin:0;font-size:1.125rem;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#111}",
  ".cc-seo-nav a{color:inherit;text-decoration:none}",
  /* Blog index — single column until full CSS; avoid desktop sidebar FOUC on phones */
  ".blog-layout{display:block}",
  ".blog-sidebar{display:none}",
  "@media(min-width:769px){.blog-layout{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:28px;align-items:start}.blog-sidebar{display:block}}",
].join("");

/**
 * MUST run before any <link rel=stylesheet> in the HTML.
 * Classic scripts after stylesheets wait for those sheets — so a late defer
 * script never unblocks first paint (PSI "Render-blocking requests" ~770ms).
 *
 * Flip sheets to media=print immediately; restore media=all after first paint
 * (DOMContentLoaded + rAF), NOT after window "load" (product images on /shop
 * delayed CSS for seconds → raw filter sidebar FOUC on mobile).
 * Hard 1.2s timeout + window load remain as safety nets.
 * Do NOT call apply when l.sheet is already set mid-parse — that re-blocks LCP.
 */
export const DEFER_STYLESHEETS_SCRIPT = `(function(){function d(l){if(!l||l.tagName!=="LINK")return;var rel=l.rel||l.getAttribute("rel")||"";if(rel.indexOf("stylesheet")===-1||l.dataset.ccDefer==="1")return;var m=l.getAttribute("media");if(m&&m!=="all"&&m!=="screen")return;l.dataset.ccDefer="1";l.media="print";var on=function(){l.media="all";c();};l.addEventListener("load",on);l.addEventListener("error",on);}function c(){var n=document.querySelectorAll('link[data-cc-defer="1"]');for(var i=0;i<n.length;i++){if(!n[i].sheet||n[i].media!=="all")return;}var k=document.getElementById("cc-critical");if(k)k.disabled=true;}function s(r){var n=(r||document).querySelectorAll('link[rel="stylesheet"]');for(var i=0;i<n.length;i++)d(n[i]);}function apply(){var n=document.querySelectorAll('link[data-cc-defer="1"]');for(var i=0;i<n.length;i++){var l=n[i];if((l.rel||"").indexOf("stylesheet")!==-1)l.media="all";}c();}s(document);var o=new MutationObserver(function(ms){for(var i=0;i<ms.length;i++){var ns=ms[i].addedNodes;for(var j=0;j<ns.length;j++){var n=ns[j];if(!n||n.nodeType!==1)continue;if(n.tagName==="LINK")d(n);else if(n.querySelectorAll)s(n);}}});try{o.observe(document.documentElement,{childList:true,subtree:true});}catch(e){}function afterPaint(){requestAnimationFrame(function(){requestAnimationFrame(function(){try{o.disconnect();}catch(e){}apply();});});}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",afterPaint);else afterPaint();setTimeout(apply,1200);addEventListener("load",function(){apply();});})();`;
