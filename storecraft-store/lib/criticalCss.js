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
  ".brand-hero{position:relative;overflow:hidden;color:#fff;background:linear-gradient(#cb2020 0,#b51919 64%,#8c1010 64.1%,#a41515 100%);isolation:isolate}",
  ".brand-hero__h1{margin:0 0 14px;font-size:14px;font-weight:600;line-height:1.4;color:rgba(255,255,255,0.88)}",
  ".brand-hero__title{margin:0;font-family:var(--font-heading),Rajdhani,sans-serif;font-weight:700;font-size:clamp(48px,5.6vw,80px);line-height:0.98;letter-spacing:-0.02em;color:#fff}",
  ".brand-hero__title span{display:block}",
  ".brand-hero__sub{margin:18px 0 0;max-width:34ch;font-size:17px;line-height:1.5;color:rgba(255,255,255,0.92)}",
  ".brand-hero__actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:26px}",
  ".brand-hero__btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:50px;padding:0 26px;border-radius:8px;font-size:15px;font-weight:700;text-decoration:none;white-space:nowrap}",
  ".brand-hero__btn--primary{background:#fff;color:#9b1111}",
  ".brand-hero__btn--ghost{border:1.5px solid rgba(255,255,255,0.7);color:#fff}",
  ".brand-hero__offers{margin:18px 0 0;font-size:14px;color:rgba(255,255,255,0.92)}",
  ".brand-hero__offers strong{color:#fff}",
  ".brand-hero__offers a{color:inherit;text-decoration:underline;text-underline-offset:3px}",
  ".hc__stage{position:relative;overflow:hidden;container-type:size}",
  ".hc__word{position:absolute;margin:0;font-family:var(--font-heading),Rajdhani,sans-serif;font-weight:700;line-height:0.8;letter-spacing:-0.02em;white-space:nowrap;color:#7d0c0c;opacity:0.5;user-select:none}",
  ".hc__car{position:absolute;display:block}",
  ".hc__car img{width:100%;height:100%;max-width:none;object-fit:contain;object-position:50% 100%}",
  ".hc__credit{position:absolute;z-index:3;color:rgba(255,255,255,0.75);font-size:11px;text-decoration:none}",
  ".hc__pick{display:flex;gap:8px}",
  ".hc__btn{flex:0 0 auto;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:4px;width:104px;height:82px;padding:0 6px 8px;border:1.5px solid transparent;border-radius:10px;background:rgba(60,4,4,0.34);color:#fff;font-size:13px;font-weight:600;line-height:1.2;cursor:pointer}",
  ".hc__btn img{width:84px;height:46px;object-fit:contain;object-position:50% 100%}",
  ".hc__btn[aria-pressed=\"true\"]{background:#fff;color:#9b1111}",
  "@media (min-width:1024px){.brand-hero__copy{position:absolute;z-index:2;left:50%;top:0;width:min(100%,1280px);height:clamp(540px,calc(100svh - 236px),700px);padding:0 24px 104px;transform:translateX(-50%);display:flex;flex-direction:column;justify-content:center;align-items:flex-start;pointer-events:none}.brand-hero__copy > *{pointer-events:auto}.hc__stage{height:clamp(540px,calc(100svh - 236px),700px)}.hc__car{right:max(8px,calc(50% - 640px));bottom:118px;width:750px;height:calc(100% - 150px)}.hc__word{right:max(8px,calc(50% - 640px));top:36px;width:750px;text-align:center;font-size:min(calc(1270px / var(--n)),290px)}.hc__pick{position:absolute;z-index:3;left:50%;bottom:22px;width:min(100%,1280px);padding:0 24px;transform:translateX(-50%)}.hc__btn{flex:1 1 0}.hc__credit{right:max(104px,calc(50% - 616px));bottom:110px}}",
  "@media (max-width:1023px){.brand-hero{display:flex;flex-direction:column;padding:14px 16px 0;background:linear-gradient(#8c1010,#a41515)}.brand-hero__copy{display:contents}.brand-hero__h1{order:0;position:relative;z-index:2;margin:0 0 4px;font-size:12.5px}.brand-hero__title{order:1;position:relative;z-index:2;font-size:clamp(27px,8vw,54px);line-height:1.05}.brand-hero__title span{display:inline}.hc{order:2;margin:0 -16px;min-width:0}.hc::before{content:\"\";position:absolute;z-index:-1;inset:0 0 auto;height:calc(80px + 45vw);max-height:440px;background:linear-gradient(#cb2020,#b51919)}.hc__stage{aspect-ratio:13 / 8.6;max-height:520px;width:100%}.hc__car{left:4%;bottom:24px;width:92%;height:84%}.hc__word{left:0;top:12px;width:100%;text-align:center;font-size:min(calc(166cqw / var(--n)),58cqh)}.hc__credit{right:16px;bottom:3px;font-size:10px}.hc__pick{overflow-x:auto;padding:2px 16px}.hc__btn{width:80px;height:70px;padding:0 4px 8px;font-size:12.5px}.hc__btn img{width:72px;height:40px}.brand-hero__actions{order:3;display:grid;grid-template-columns:1.5fr 1fr;gap:10px;margin:12px 0 0}.brand-hero__btn{min-height:48px;padding:0 8px;font-size:14px}.brand-hero__sub{display:none}.brand-hero__offers{order:4;margin:10px 0 12px;font-size:12.5px;text-align:center}}",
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
