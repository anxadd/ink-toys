# Puts the source, the drawing data and three.js into one index.html. Run: python3 build.py
r=lambda f:open('src/'+f).read()
B=lambda i,t,c,p=None:f'<button id="{i}" class="{c}"'+(f' aria-pressed="{p}"' if p else '')+f'>{t}</button>'
LIB='''<script src="https://cdn.jsdelivr.net/npm/three@0.147.0/build/three.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/controls/OrbitControls.js"></script>'''
h='''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Ink toys</title>
<meta name="claude:search" content="Two small ink drawings turned into interactive 3D toys in one page: a glowing citadel that works as a twelve step music sequencer, and a squishy vinyl panda you can grab, stretch, toss and reskin in a low-poly bamboo grove. Together, the giant panda chimes and dances behind the citadel, on a moonlit lake, lit by its coloured gems, with an automatic light show and eruptions. A 3D toy, music box or viewer.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
:root{color-scheme:light;--ink:#2b1a29;--on:#ffe3d6;--ground:#4a1a33;--paper:#c6bac2;--hot:#ff6a45;--hotink:#2a0c10}
[data-view=panda]{--on:#24141b;--ground:#f0ae2c;--paper:#bdb7bb;--hot:#24141b;--hotink:#fff}
[data-view=panda][data-skin="1"],[data-view=panda][data-skin="2"]{--on:#ffe9d6;--ground:#4b1226;--hot:#ffb347;--hotink:#2a0c10}[data-view=panda][data-skin="2"]{--ground:#1d1145}[data-view=panda][data-skin="3"]{--ground:#e2503a}
*{box-sizing:border-box}html,body{height:100%;margin:0}
body{background:var(--paper);color:var(--ink);font:19px/1.2 "Gochi Hand","Comic Sans MS",cursive;overflow:hidden;transition:background .9s,color .9s;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
body.up{background:var(--ground);color:var(--on)}
canvas{position:fixed;inset:0;width:100%;height:100%;display:block;touch-action:none;outline:0;transition:opacity .2s}
canvas:focus-visible{box-shadow:inset 0 0 0 3px var(--hot)}
header,nav{position:fixed;left:0;right:0;padding:0 12px;display:flex;flex-wrap:wrap;gap:8px;justify-content:center;pointer-events:none}
header{top:14px}nav{bottom:18px}
#say{flex-basis:100%;text-align:center;margin:4px 0 0;font-size:21px;transition:opacity .8s}#say.gone{opacity:0}
button{pointer-events:auto;font:inherit;min-height:44px;padding:5px 13px;border:2px solid currentColor;border-radius:15px 18px 14px 19px/18px 14px 19px 15px;background:#0000;color:inherit;cursor:pointer}
body.up nav button:not([aria-pressed=true]){background:#2a0a1f99}body.up[data-view=panda] nav button:not([aria-pressed=true]){background:#fff4dcb8}body.up[data-view=panda]:is([data-skin="1"],[data-skin="2"]) nav button:not([aria-pressed=true]){background:#1a0a2499}
header::before{content:'';position:absolute;z-index:-1;left:0;right:0;top:-14px;height:130px;opacity:0;transition:opacity .9s;background:linear-gradient(#14061ce6,#14061c99 55%,#0000)}body.up header::before{opacity:1}[data-view=panda]:not([data-skin="1"],[data-skin="2"]) header::before{background:linear-gradient(#fff0cfe6,#fff0cf99 55%,#fff0)}
header{gap:3px}header button{border-color:#0000;font-size:21px;padding:5px 11px}#mute{border-color:#0000}#mute[aria-pressed=false]{text-decoration:line-through;opacity:.7}
header [data-go][aria-pressed=true]{border-color:currentColor}
nav button:active,nav button[aria-pressed=true]{background:var(--hot);color:var(--hotink);border-color:var(--hot)}
button:focus-visible{outline:3px solid var(--hot);outline-offset:3px}
[data-view=citadel] .p,[data-view=panda] .c,[data-view=both] .solo,[data-view=citadel] .b,[data-view=panda] .b{display:none}
body.show nav button:not(#show),body.show header button:not(#mute){display:none}
@media (max-width:385px){header{padding:0 4px;gap:0}header button{font-size:19px;padding:5px 9px}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
</style>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gochi+Hand&display=swap">
</head><body data-view="citadel">
<canvas id="c" tabindex="0" aria-label="A 3D toy made from an ink drawing. Drag to turn it."></canvas>
<header><button data-go="citadel" aria-pressed="true">Citadel</button><button data-go="panda" aria-pressed="false">Panda</button><button data-go="both" aria-pressed="false">Together</button><button id="mute" aria-pressed="true">Sound</button><p id="say">Getting the pen out</p></header>
<nav>'''+B('show','Show','b','false')+B('play','Play','c','false')+B('remix','Remix','c')+B('erupt','Erupt','c')+B('smash','Smash','c')+B('apart','Take apart','c solo','false')+B('toss','Toss','p')+B('skin','Skin','p')+B('cam','Camera','b')+B('flat','Back to paper','solo')+'''</nav>
'''+LIB+'''
<script>
// Traced outlines, meshes and textures from the two drawings
'''+r('citadel-data.js')+'\n'+r('panda-data.js')+'\n</script>\n<script>\n'+r('app.js')+'</script>\n</body></html>'


# ---- hosted build: the same page with three.js and the controls inside it
import os
L=''
for f in('three.min.js','OrbitControls.js'):
  t=open('vendor/'+f).read(); assert '</script' not in t; L+='<script>\n'+t+'\n</script>\n'
o=h.replace(LIB,L); assert o!=h
ICON='data:image/svg+xml,'+__import__('urllib.parse').parse.quote('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="#f0ae2c"/><circle cx="13" cy="25" r="6" fill="#24141b"/><circle cx="51" cy="25" r="6" fill="#24141b"/><ellipse cx="32" cy="34" rx="20" ry="21" fill="#fffaf2"/><path d="M25 14q7-3 14 0l-3 18h-8z" fill="#24141b"/><ellipse cx="21.500" cy="35" rx="5" ry="6" fill="#24141b"/><ellipse cx="42.500" cy="35" rx="5" ry="6" fill="#24141b"/><ellipse cx="32" cy="37" rx="4" ry="3" fill="#24141b"/><path d="M29 47l6-1" stroke="#24141b" stroke-width="3" stroke-linecap="round"/></svg>')
o=o.replace('<meta name="claude:search" content="','<meta name="description" content="').replace('<meta name="viewport"','<meta name="theme-color" content="#2b0f22">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="Ink toys">\n<link rel="icon" href="'+ICON+'">\n<meta name="viewport"')
open('index.html','w').write(o); print('hosted',len(o))
