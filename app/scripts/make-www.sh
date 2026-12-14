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

echo "www ready: $(du -sh www | cut -f1)"
