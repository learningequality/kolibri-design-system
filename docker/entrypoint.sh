#!/bin/sh
set -e

yarn install --non-interactive
# A node-sass binding compiled on the host can need a newer glibc than this image has. node-sass's
# install script keeps any binding already in vendor/, so remove it to have the cached one copied in.
if [ -d node_modules/node-sass ] && ! node -e "require('node-sass')" 2>/dev/null; then
  rm -rf node_modules/node-sass/vendor
  npm rebuild node-sass
fi

exec "$@"
