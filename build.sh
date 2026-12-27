#!/bin/sh
# Bundles demo/ into docs/
set -e
npx esbuild demo/main.js --bundle --minify --format=esm --target=es2022 --charset=utf8 --outfile=docs/main.js --legal-comments=eof
cp demo/style.css demo/ogp.jpg docs/
grep -v importmap demo/index.html > docs/index.html
