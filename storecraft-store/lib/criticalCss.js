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
  ".brand-hero{position:relative;overflow:hidden;background:#08080a;color:#fff}",
  ".bsx{--px:0;--py:0;--glow:#ff7a1a;--red:#e3262d;--ease:cubic-bezier(0.16,1,0.3,1);position:relative;height:clamp(540px,calc(100svh - 236px),700px);overflow:hidden;isolation:isolate;background:radial-gradient(85% 80% at 74% 46%,#1d1517 0%,#0e0c0e 52%,#070708 100%);container-type:size;color:#fff}",
  ".bsx__streaks{position:absolute;top:0;bottom:0;left:40%;right:0;overflow:hidden;pointer-events:none;-webkit-mask:linear-gradient(90deg,transparent,#000 18%);mask:linear-gradient(90deg,transparent,#000 18%);container-type:inline-size}",
  ".bsx__streak{position:absolute;left:0;top:calc(9% + var(--n) * 12.5%);width:34cqw;height:2px;border-radius:2px;background:linear-gradient(90deg,transparent,rgba(227,38,45,0.05) 15%,rgba(227,38,45,0.7) 75%,#ff8a8a);opacity:0.45;transform:translateX(-40cqw)}",
  ".bsx__streak:nth-child(3n){height:1px;background:linear-gradient(90deg,transparent,rgba(255,255,255,0.05) 20%,rgba(255,255,255,0.6) 85%,#fff);opacity:0.3}",
  ".bsx__streak:nth-child(4n + 1){height:3px;filter:blur(1px)}",
  ".bsx__grain{position:absolute;inset:0;z-index:1;pointer-events:none;opacity:0.07;mix-blend-mode:overlay;background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")}",
  ".bsx__inner{position:relative;z-index:2;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);align-items:center;gap:24px;height:100%;max-width:1280px;margin:0 auto;padding:0 24px}",
  ".bsx__lockup{display:flex;flex-direction:column;align-items:flex-start;gap:2px;margin:0 0 22px;font-weight:400}",
  ".bsx__swoosh{width:92px;height:22px;overflow:visible}",
  ".bsx__swoosh path{fill:none;stroke:var(--red);stroke-width:3.5px;stroke-linecap:round}",
  ".bsx__wm{font-family:var(--font-heading),Rajdhani,sans-serif;font-size:20px;font-weight:700;letter-spacing:0.24em;line-height:1.2;text-transform:uppercase;color:#fff}",
  ".bsx__kw{font-size:12.5px;font-weight:500;line-height:1.4;letter-spacing:0.02em;color:rgba(255,255,255,0.58)}",
  ".bsx__title{margin:0;font-family:var(--font-heading),Rajdhani,sans-serif;font-size:clamp(52px,6.6cqw,98px);font-weight:700;line-height:0.94;letter-spacing:-0.015em}",
  ".bsx .bsx__title{color:#fff}",
  ".bsx__tl{display:block;color:#fff}",
  ".bsx__tl--red{color:#ff3b3b;background:linear-gradient(92deg,#ff5a5a 0%,#e3262d 55%,#b9141a 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}",
  ".bsx__sub{margin:20px 0 0;max-width:30rem;font-size:17px;line-height:1.55;color:rgba(255,255,255,0.72);text-wrap:pretty}",
  ".bsx__ctas{display:flex;flex-wrap:wrap;gap:12px 14px;margin:30px 0 0}",
  ".bsx .bsx__cta{display:inline-flex;align-items:center;gap:10px;min-height:54px;padding:0 30px;border-radius:999px;background:var(--red);color:#fff;font-size:16px;font-weight:700;text-decoration:none;white-space:nowrap;box-shadow:0 12px 32px rgba(227,38,45,0.4),inset 0 1px 0 rgba(255,255,255,0.25)}",
  ".bsx .bsx__ghost{display:inline-flex;align-items:center;min-height:54px;padding:0 26px;border:1px solid rgba(255,255,255,0.28);border-radius:999px;background:rgba(255,255,255,0.04);color:#fff;font-size:15px;font-weight:600;text-decoration:none;white-space:nowrap}",
  ".bsx__show{position:relative;height:88%;touch-action:pan-y}",
  ".bsx__beam{position:absolute;left:50%;top:-14%;width:64%;height:92%;transform:translateX(-50%);clip-path:polygon(43% 0,57% 0,100% 100%,0 100%);background:linear-gradient(180deg,color-mix(in srgb,var(--glow) 30%,transparent),transparent 88%);opacity:0.5;filter:blur(8px)}",
  ".bsx__halo{position:absolute;left:50%;top:45%;width:72%;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--glow) 60%,transparent) 0%,transparent 64%);opacity:0.5;filter:blur(26px)}",
  ".bsx__floor{position:absolute;left:50%;bottom:17%;width:60%;height:9%;transform:translateX(-50%);border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,var(--glow) 40%,rgba(255,255,255,0.22)),transparent)}",
  ".bsx__floor::after{content:\"\";position:absolute;inset:14% 4%;border:1px solid rgba(255,255,255,0.16);border-radius:50%}",
  ".bsx__item{position:absolute;left:50%;top:44%;width:min(80%,calc(56cqh * var(--ar)));aspect-ratio:var(--ar);opacity:0;transform:translate(-50%,-50%) translateY(26px) scale(0.86);pointer-events:none}",
  ".bsx__item[data-on]{opacity:1;transform:translate(-50%,-50%) perspective(900px) rotateY(calc(var(--px) * 16deg)) rotateX(calc(var(--py) * -10deg));pointer-events:auto}",
  ".bsx__item img{display:block;width:100%;height:100%;max-width:none;object-fit:contain;filter:drop-shadow(0 24px 28px rgba(0,0,0,0.6)) drop-shadow(0 0 26px color-mix(in srgb,var(--glow) 35%,transparent))}",
  ".bsx__card{position:absolute;z-index:1;left:3%;bottom:3%;display:flex;flex-direction:column;gap:3px;padding:12px 16px;border:1px solid rgba(255,255,255,0.12);border-radius:16px;background:rgba(255,255,255,0.06);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}",
  ".bsx__tag{font-size:10.5px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:rgba(255,255,255,0.6)}",
  ".bsx .bsx__name{color:#fff;font-size:15px;font-weight:700;line-height:1.3;text-decoration:none}",
  ".bsx__amt{font-size:15px;font-weight:800;color:#fff}",
  ".bsx__amt s{margin-left:8px;font-weight:500;color:rgba(255,255,255,0.5)}",
  ".bsx__dots{position:absolute;z-index:1;right:3%;bottom:5%;display:flex;gap:6px}",
  ".bsx .bsx__dot{display:block;flex:0 0 auto;width:22px;min-width:0;height:20px;min-height:0;margin:0;padding:8px 0;border:0;border-radius:4px;background:rgba(255,255,255,0.22) content-box;box-shadow:none;line-height:0;cursor:pointer;overflow:hidden;-webkit-appearance:none;appearance:none}",
  ".bsx .bsx__dot[aria-current]{width:44px}",
  "/* Phones:a site-wide rule gives every link and button min-height 44px with a 5-class selector;the dots and the product name must stay small. */",
  ".bsx .bsx__dots .bsx__dot.bsx__dot.bsx__dot.bsx__dot,.bsx .bsx__card .bsx__name.bsx__name.bsx__name.bsx__name{min-height:0}",
  ".bsx__fill{display:block;height:100%;border-radius:4px;background:#fff;transform-origin:0 50%}",
  "@media (max-width:820px){.bsx{height:auto;container-type:inline-size}.bsx__inner{display:flex;flex-direction:column;align-items:stretch;gap:0;padding:24px 18px 22px}.bsx__copy{display:contents}.bsx__lockup{order:0;margin-bottom:14px}.bsx__wm{font-size:16px}.bsx__kw{font-size:11.5px}.bsx__title{order:1;font-size:min(13cqw,58px)}.bsx__show{order:2;height:74cqw;margin:2px -18px 0}.bsx__item{top:42%;width:min(70cqw,calc(42cqw * var(--ar)))}.bsx__card{left:18px;padding:9px 12px;border-radius:13px}.bsx .bsx__name,.bsx__amt{font-size:13.5px}.bsx__dots{top:4px;right:18px;bottom:auto}.bsx__sub{order:3;margin-top:8px;font-size:15px}.bsx__ctas{order:4;margin-top:18px;gap:10px}.bsx .bsx__cta{flex:1 1 auto;justify-content:center;min-height:50px;padding:0 22px}.bsx .bsx__ghost{flex:1 1 auto;justify-content:center;min-height:50px;padding:0 18px}.bsx__streaks{left:0;opacity:0.6}.bsx__streak{width:60cqw}.bsx__sub{font-size:14.5px;line-height:1.5}.bsx__title{font-size:min(12cqw,54px)}}",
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
