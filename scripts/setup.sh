#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
uv venv --allow-existing --python 3.12 .venv
uv pip install -r requirements.txt
mkdir -p models
sha=5806e77cd80f8b59890b7e101eabd078d9fb84e6937f9e85e4ecb61988df416f
url=https://openaipublic.azureedge.net/clip/models/$sha/ViT-B-16.pt
if [ ! -f models/ViT-B-16.pt ];then
 curl -fsSL --retry 3 "$url" -o models/model.tmp
 echo "$sha  models/model.tmp" | shasum -a 256 -c -
 mv models/model.tmp models/ViT-B-16.pt
fi
