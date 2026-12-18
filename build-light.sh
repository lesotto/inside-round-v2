#!/bin/sh
# Builds dist-light/: same site, opens in the light theme by default.
set -e
cd "$(dirname "$0")"
rm -rf dist-light && cp -r site dist-light
sed -i 's/data-default="dark"/data-default="light"/' dist-light/index.html
