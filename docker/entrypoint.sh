#!/bin/sh
set -e

yarn install --non-interactive

exec "$@"
