#!/bin/sh
set -eu

mkdir -p /models

YUNET_URL="https://huggingface.co/opencv/opencv_zoo/resolve/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx"
SFACE_URL="https://huggingface.co/opencv/opencv_zoo/resolve/main/models/face_recognition_sface/face_recognition_sface_2021dec.onnx"

YUNET_PATH="/models/face_detection_yunet_2023mar.onnx"
SFACE_PATH="/models/face_recognition_sface_2021dec.onnx"

curl -fL --retry 3 "$YUNET_URL" -o "$YUNET_PATH"
curl -fL --retry 3 "$SFACE_URL" -o "$SFACE_PATH"

# Verify exact upstream model checksums so LFS/Xet pointer files or HTML
# error pages can never be mistaken for valid ONNX models.
echo "8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4  $YUNET_PATH" | sha256sum -c -
echo "0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79  $SFACE_PATH" | sha256sum -c -

echo "Both YuNet and SFace ONNX models downloaded and verified."
