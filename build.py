# Builds the page. Run: python3 build.py
# index.html is the whole toy in one file. The files beside it only add the link picture, the app icon and offline use.
import base64, re, sys
r = lambda f: open(f).read()
def icon(n): return re.sub(r'<!--.*?-->|\s*class="[^"]*"|\s*(width|height)="24"', '', r(f'src/icons/{n}.svg'), flags=re.S).replace('\n', ' ').replace('<svg', '<svg aria-hidden="true"').strip()
html = r('src/page.html')
html = re.sub(r'\{\{icon (.*?)\}\}', lambda m: icon(m[1]), html)
html = html.replace('{{font}}', base64.b64encode(open('vendor/figtree.woff2', 'rb').read()).decode())
html = html.replace('{{data}}', r('src/citadel-data.js') + '\n' + r('src/panda-data.js') + '\n' + r('src/bunny-data.js')).replace('{{app}}', r('src/app.js'))
def cut(h, name, keep): return re.sub(rf'<!--{name}-->(.*?)<!--/{name}-->\n?', (lambda m: m[1]) if keep else '', h, flags=re.S)
libs = ''
for f in ('three.min.js', 'OrbitControls.js'):
    t = r('vendor/' + f); assert '</script' not in t; libs += '<script>\n' + t + '\n</script>\n'
open('index.html', 'w').write(cut(cut(html, 'hosted', True), 'embed', False).replace('{{libs}}', libs))
if len(sys.argv) > 1:  # a copy for pages that load three.js themselves
    open(sys.argv[1], 'w').write(cut(cut(html, 'hosted', False), 'embed', True).replace('{{libs}}', ''))
