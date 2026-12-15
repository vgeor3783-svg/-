#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p app/src/main/assets
cp ../neopozdai.html app/src/main/assets/
sed -i '/fonts.googleapis.com/d; /fonts.gstatic.com/d' app/src/main/assets/neopozdai.html
cp -r ../js ../css app/src/main/assets/
