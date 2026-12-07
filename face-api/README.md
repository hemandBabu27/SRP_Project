# TRACE Face Comparison API

A self-hostable YuNet + SFace comparison service for **consented, authorized case review**. It does not identify a person, search the public internet, or confirm identity.

## Run with Docker

Build and run with a long random API key:

```bash
docker build -t trace-face-api ./face-api
docker run --rm -p 8000:8000 \
  -e TRACE_FACE_API_KEY="replace-with-a-long-random-secret" \
  trace-face-api
```

Check `GET /health`. The container downloads the YuNet and SFace ONNX models from OpenCV Zoo during build.

## Compare two authorized images

```bash
curl -X POST http://localhost:8000/v1/compare \
  -H "X-TRACE-FACE-KEY: replace-with-a-long-random-secret" \
  -F "reference=@consented-reference.jpg" \
  -F "candidate=@consented-candidate.jpg"
```

The endpoint accepts one face per image (JPEG, PNG or WebP; max 10 MB each). It returns a cosine similarity score and a screening flag. The default 0.363 threshold is the OpenCV SFace example threshold; it is **not** a calibrated accuracy guarantee. Evaluate and calibrate it on a lawful, representative validation set before operational use.

## Required production safeguards

- Keep this service private behind an authenticated server-side gateway. Do not call it from browser code or expose the API key to the client.
- The caller must verify explicit, recorded consent for both cases and authorization to access both private images before forwarding them.
- Do not use for public face search, CCTV scraping, covert surveillance, or automatic identification.
- Treat every threshold result only as a lead for trained human review. Never auto-confirm identity, notify the public, or resolve a case based on this score.
- Do not persist uploaded images, embeddings, or request bodies in this service. Configure hosting, reverse proxies and observability not to log image data or secrets.
- Provide consent withdrawal and deletion workflows, strict access logging, rate limits, retention controls and appropriate legal review. Apply heightened safeguards for minors.
- A negative score does not rule out a match. Image quality, age, pose, lighting and occlusion affect results.

## Models and licensing

The API uses OpenCV Zoo YuNet face detection and SFace face recognition ONNX models. Review the model-directory license files and upstream terms before deployment or commercial use:
- https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet
- https://github.com/opencv/opencv_zoo/tree/main/models/face_recognition_sface

## Current integration status

This folder is a standalone API implementation. It is **not yet deployed** and is **not yet connected** to TRACE's Supabase Edge Functions or website. The website must call a trusted server-side function that verifies user session, both case permissions and both consent records, downloads the images from the private `case-evidence` bucket, then calls this API using a server-side secret. Never put `TRACE_FACE_API_KEY` in Vercel's public/client variables.
