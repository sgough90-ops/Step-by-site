#!/usr/bin/env bash
# Builds app/www: the website's files (../public) as they go inside the iPhone app.
# - The app opens on the Draw app page, so www/index.html is a copy of draw/index.html
#   (it already uses <base href="/">, so every path still works). Unknown addresses such as
#   /draw/kangaroo also fall back to it, the same as the website's worker does.
# - Website-only files (redirect rules, sitemap, robots) are left out.
# - Print ordering talks to step-by.com, because inside the app the page's own address is capacitor://localhost.
# - three.js is bundled so 3D screens work without the internet.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf www
mkdir -p www
cp -R ../public/. www/
rm -f www/_redirects www/sitemap.xml www/robots.txt www/index.html
# The words for Google are website only (27 Dec 2026).
rm -rf www/words www/img/draw www/_headers
cp www/draw/index.html www/index.html

# Print ordering: point /api/... at the website.
sed -i.bak "s#'/api/#'https://step-by.com/api/#g" www/draw/sb-book.js && rm www/draw/sb-book.js.bak

# three.js from the CDN, kept inside the app.
THREE_URL="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"
if curl -fsSL "$THREE_URL" -o www/three.min.js; then
  for f in www/index.html www/draw/index.html; do
    sed -i.bak "s#$THREE_URL#three.min.js#g" "$f" && rm "$f.bak"
  done
fi

# Mark the page as running inside the app, for any app-only tweaks.
for f in www/index.html www/draw/index.html; do
  sed -i.bak 's#<base href="/">#<base href="/"><script>window.SB_APP="ios"</script>#' "$f" && rm "$f.bak"
done

# Logo card when the app opens (14 Dec 2026): carries on from iOS's opening screen (same cream, same logo, same
# place: the logo is 1000 of 2732 px of the screen's height there), covers the page while it gets ready, then fades.
CARD='<div id="sbsplash" style="position:fixed;inset:0;z-index:2147483647;background:#fff4dc;display:flex;align-items:center;justify-content:center;transition:opacity .35s ease"><img src="img/stepbydraw-logo-1206.webp" alt="" style="width:36.6vh;height:auto"></div><script>(function(){var t0=Date.now();function hide(){var s=document.getElementById("sbsplash");if(!s)return;setTimeout(function(){s.style.opacity="0";setTimeout(function(){s.remove()},400)},Math.max(0,700-(Date.now()-t0)))}if(document.readyState==="complete")hide();else addEventListener("load",hide);setTimeout(hide,3000)})()</script>'
python3 - "$CARD" <<'PY'
import sys
card = sys.argv[1]
p = "www/index.html"
s = open(p).read()
i = s.index("<body>") + len("<body>")
open(p, "w").write(s[:i] + card + s[i:])
PY

# Full photo library for "choose a photo" (14 Dec 2026), and a little more room under the status bar on every
# page (the top buttons sat too close to the time and battery): +10px on top of the phone's own safe area.
# Web Audio: plays through the silent switch (iOS 17+) and is woken after the camera etc. (app-audio.js)
cp app-audio.js www/app-audio.js
for f in www/index.html www/draw/index.html; do
  sed -i.bak 's#<script>window.SB_APP="ios"</script>#<script>window.SB_APP="ios"</script><script src="/app-audio.js"></script>#' "$f" && rm "$f.bak"
done
# (Photos/Files chooser removed 14 Dec 2026: the iPhone's own menu with camera, library and files is back.)
for f in www/index.html www/draw/index.html www/draw/*.js; do
  sed -i.bak -e 's#env(safe-area-inset-top,0px)#calc(env(safe-area-inset-top,0px) + 10px)#g' -e 's#env(safe-area-inset-top)#calc(env(safe-area-inset-top) + 10px)#g' "$f" && rm "$f.bak"
done

echo "www ready: $(du -sh www | cut -f1)"
