# The node and yarn package.json's `volta` block pins; bump them together.
FROM docker.io/library/node:20.20.2-bookworm

ENV HOME=/opt/home \
  SHELL=/bin/sh \
  YARN_CACHE_FOLDER=/opt/yarn-cache \
  npm_config_cache=/opt/npm-cache \
  PUPPETEER_SKIP_DOWNLOAD=true

# node-sass caches the binding it downloads under $npm_config_cache, where the entrypoint's
# `yarn install` finds it.
WORKDIR /opt/kds
COPY package.json yarn.lock ./
RUN mkdir "$HOME" && \
  yarn install --frozen-lockfile --non-interactive && \
  cd / && rm -rf /opt/kds && \
  chmod -R a+rwX "$HOME" "$YARN_CACHE_FOLDER" "$npm_config_cache"

COPY docker/entrypoint.sh /usr/local/bin/kds-entrypoint
WORKDIR /workspace
# Docker gives an empty volume the owner and mode of the image directory it mounts over, so any
# uid can write to node_modules only if it is world-writable here.
RUN mkdir -m 777 node_modules
ENTRYPOINT ["kds-entrypoint"]
