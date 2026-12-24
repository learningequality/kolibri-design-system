#!/bin/sh
set -e

# Without --ignore-platform, yarn deletes packages whose `os` excludes Linux, such as fsevents and
# @unrs/resolver-binding-darwin-*, from the node_modules a macOS host shares.
yarn install --non-interactive --ignore-platform
# A node-sass binding compiled on the host can need a newer glibc than this image has. node-sass's
# install script keeps a binding already at this platform's vendor/ path, so remove the Linux ones
# to have the cached one copied in.
if [ -d node_modules/node-sass ] && ! node -e "require('node-sass')" 2>/dev/null; then
  rm -rf node_modules/node-sass/vendor/linux-*
  npm rebuild node-sass
fi

exec "$@"
