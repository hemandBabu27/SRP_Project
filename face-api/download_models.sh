#!/bin/sh
set -eu
mkdir -p /models
BASE="https://raw.githubusercontent.com/opencv/opencv_zoo/main/models"
curl -fL "$BASE/face_detection_yunet/face_detection_yunet_2023mar.onnx" -o /models/face_detection_yunet_2023mar.onnx
curl -fL "$BASE/face_recognition_sface/face_recognition_sface_2021dec.onnx" -o /models/face_recognition_sface_2021dec.onnx
