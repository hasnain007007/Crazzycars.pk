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
  "@media(max-width:767px){.home-flow{display:flex;flex-direction:column}.home-flow>*{order:3;min-width:0}.home-flow>.home-flow__hero{order:0}.home-flow>.home-flow__car{order:1}.home-flow>.home-flow__deals{order:2}.brand-hero__offer-link{display:none}.cat-hero__brand,.cat-hero__eyebrow,.cat-hero__visual-label,.cat-hero__sub,.cat-hero__visual,.cat-hero__wave{display:none!important}.cat-hero__stage{display:block!important;padding:18px 16px!important}}",
  /* Brand hero (homepage LCP) */
  ".brand-hero{position:relative;overflow:hidden;color:#fff;background:#050505}",
  ".brand-hero__inner{position:relative;max-width:1280px;margin:0 auto;min-height:480px;display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);align-items:center;padding:36px 24px 0}",
  ".brand-hero__copy{position:relative;z-index:2;padding-bottom:64px}",
  ".brand-hero__kicker{margin:0 0 14px;font-size:13px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:#ef4444}",
  ".brand-hero__title{margin:0;font-family:var(--font-heading),Rajdhani,sans-serif;font-weight:700;font-size:clamp(44px,6vw,82px);line-height:.98;letter-spacing:-.01em;color:#fff}",
  ".brand-hero__title span{color:#e11d2a}",
  ".brand-hero__sub{margin:18px 0 0;max-width:34ch;font-size:17px;line-height:1.5;color:rgba(255,255,255,.78)}",
  ".brand-hero__offers{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;margin-top:22px}",
  ".brand-hero__coupon{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border:1.5px dashed rgba(255,255,255,.55);border-radius:8px;font-size:14px;color:rgba(255,255,255,.9)}",
  ".brand-hero__coupon strong{color:#fff;font-size:16px}",
  ".brand-hero__offer-link{font-size:14px;color:rgba(255,255,255,.8);text-decoration:underline;text-underline-offset:3px}",
  ".brand-hero__actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:26px}",
  ".brand-hero__btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:50px;padding:0 26px;border-radius:8px;font-size:15px;font-weight:700;text-decoration:none}",
  ".brand-hero__btn--primary{background:#c41e1e;color:#fff}",
  ".brand-hero__btn--ghost{border:1.5px solid rgba(255,255,255,.5);color:#fff}",
  ".brand-hero__visual{position:absolute;z-index:1;right:0;bottom:46px;width:min(62%,860px)}",
  ".brand-hero__car{display:block;width:100%;height:auto}",
  ".brand-hero__road{position:relative;z-index:2;height:46px;background:linear-gradient(#1b1b1b,#111);border-top:2px solid #2a2a2a;overflow:hidden}",
  ".brand-hero__lane{position:absolute;left:-80px;right:-80px;top:50%;height:4px;margin-top:-2px;background:repeating-linear-gradient(90deg,#e5b100 0 44px,transparent 44px 80px)}",
  /* Mobile: car early in flex order so LCP image is in the first viewport */
  "@media(max-width:767px){.brand-hero__inner{display:flex;flex-direction:column;align-items:stretch;text-align:left;min-height:0;padding:16px 16px 0}.brand-hero__copy{display:contents}.brand-hero__visual{order:1;position:relative;right:auto;bottom:auto;width:auto;margin:0 -16px 8px}.brand-hero__kicker{order:2;font-size:11px;margin:0 0 6px}.brand-hero__title{order:3;font-size:clamp(36px,10vw,46px)}.brand-hero__offers{order:4;margin-top:0;gap:8px 12px}.brand-hero__coupon{font-size:12.5px;padding:6px 10px}.brand-hero__coupon strong{font-size:14px}.brand-hero__offer-link{font-size:12.5px}.brand-hero__actions{order:5;display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0 16px}.brand-hero__btn{min-height:46px;padding:0 10px;font-size:14px}.brand-hero__sub{display:none}.brand-hero__seo-h1{order:0;margin:0 0 8px!important}.brand-hero__road{height:30px}}",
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
  ".cat-hero{position:relative;width:100%;min-height:clamp(220px,28vw,340px);overflow:hidden;isolation:isolate;background:#0b0b0c;contain:layout style}",
  ".cat-hero__stage{position:relative;z-index:1;min-height:inherit;width:100%;display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,.9fr);align-items:center;gap:clamp(16px,3vw,36px);padding:32px 4% 48px;box-sizing:border-box}",
  ".cat-hero__copy{position:relative;z-index:2;display:flex;flex-direction:column;align-items:flex-start;gap:12px;min-width:0;max-width:100%}",
  ".cat-hero__brand{display:inline-flex;align-items:center;gap:10px;padding:6px 14px 6px 6px;background:rgba(255,255,255,.97);border-radius:999px}",
  ".cat-hero__brand-logo,.cat-hero__brand-mark{width:34px;height:34px;flex-shrink:0;border-radius:50%;display:block;object-fit:contain;background:#fff}",
  ".cat-hero__brand-mark{display:grid;place-items:center;background:#c41e1e;color:#fff;font-size:11px;font-weight:800}",
  ".cat-hero__eyebrow{margin:0;font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.7)}",
  ".cat-hero h1.cat-hero__title,.cat-hero__title{margin:0;font-family:var(--font-heading),Rajdhani,sans-serif;font-weight:800;font-size:clamp(28px,4vw,48px);line-height:1.05;color:#fff;letter-spacing:-.02em}",
  ".cat-hero__sub{margin:0;max-width:38ch;font-size:13px;line-height:1.5;color:rgba(255,255,255,.82)}",
  ".cat-hero__visual{position:relative;z-index:2;width:100%;min-width:0;display:flex;align-items:center;justify-content:flex-end}",
  ".cat-hero__visual-frame{position:relative;width:100%;max-width:420px;aspect-ratio:16/11;border-radius:12px;overflow:hidden;background:#111;border:2px solid rgba(255,212,0,.5);contain:layout style}",
  ".cat-hero__visual img{display:block;width:100%;height:100%;object-fit:cover;object-position:center}",
  ".cat-hero__visual--empty{justify-content:center;min-height:160px}",
  ".cat-hero__wave{position:absolute;left:0;right:0;bottom:-1px;z-index:3;width:100%;height:28px;display:block}",
  "@media(max-width:720px){.cat-hero{min-height:0}.cat-hero__stage{grid-template-columns:1fr;padding:22px 16px 44px;gap:18px}.cat-hero__copy{align-items:center;text-align:center}.cat-hero h1.cat-hero__title,.cat-hero__title{text-align:center;font-size:clamp(22px,7.5vw,34px)}.cat-hero__sub{text-align:center}.cat-hero__visual{justify-content:center}.cat-hero__visual-frame{max-width:320px}}",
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
