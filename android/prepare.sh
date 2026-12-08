#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p app/src/main/assets vendor
cp ../neopozdai.html app/src/main/assets/
sed -i '/fonts.googleapis.com/d; /fonts.gstatic.com/d' app/src/main/assets/neopozdai.html
cp -r ../js ../css app/src/main/assets/
if [ ! -d vendor/llama.cpp/.git ]; then
  git clone --filter=blob:none --no-checkout https://github.com/ggml-org/llama.cpp.git vendor/llama.cpp
fi
git -C vendor/llama.cpp fetch --depth 1 origin 4762ad7316dcdec20016ab5985fb46a27902204d
git -C vendor/llama.cpp checkout --detach 4762ad7316dcdec20016ab5985fb46a27902204d
cp vendor/llama.cpp/LICENSE app/src/main/assets/llama-LICENSE
model=app/src/main/assets/qwen3-0.6b-q4.gguf
if [ ! -f "$model" ]; then
  curl --fail --location --retry 3 --output "$model.tmp" 'https://huggingface.co/QuantFactory/Qwen3-0.6B-GGUF/resolve/main/Qwen3-0.6B.Q4_K_M.gguf'
  mv "$model.tmp" "$model"
fi
echo "7af3fdf842f87b24672f8a7f1dd50404043f0bfb71093ff91c31d2b49df4631d  $model" | sha256sum -c -
curl --fail --location --retry 3 -o app/src/main/assets/Qwen-LICENSE https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/resolve/main/LICENSE
printf '%s\n' 'Qwen/Qwen3-0.6B, Apache-2.0; Q4_K_M conversion by QuantFactory, https://huggingface.co/QuantFactory/Qwen3-0.6B-GGUF' > app/src/main/assets/MODEL-ORIGIN.txt
