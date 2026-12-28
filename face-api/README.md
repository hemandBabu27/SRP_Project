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

## Deploy on Render

The repository includes a root-level `render.yaml` Blueprint. In Render, choose **New → Blueprint**, connect `hemandBabu27/SRP_Project`, and deploy the blueprint. Render builds the Docker image from `face-api/Dockerfile` and checks `/health`.

Set the generated long random value for `TRACE_FACE_API_KEY` in the Render service environment. Keep it private. After deployment, copy the service URL (for example, the URL Render assigns) into the Supabase Edge Function secret `TRACE_FACE_API_URL`, and set the same key as `TRACE_FACE_API_KEY` in Supabase. Do not add either secret to Vercel public/client variables.

## Website integration status

The Supabase Edge Function at `supabase/functions/compare-case-images` is the server-side gateway. It verifies an authenticated reviewer, checks that both active reports have explicit consent and private evidence paths, downloads images from the private `case-evidence` bucket, calls this API, and records the review. Deploy it with the Supabase CLI after setting its required secrets, including `TRACE_REVIEWER_USER_IDS` (comma-separated authorized reviewer UUIDs).

The missing- and found-report forms store the private evidence path only when the submitter checks the face-processing consent box. The reviewer-facing website workflow still needs to be completed before this is ready for operational use. Keep all comparisons limited to authorized, consented case review. Never expose the API key in browser code.
