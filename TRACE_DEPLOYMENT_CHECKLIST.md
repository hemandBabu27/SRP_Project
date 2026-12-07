# TRACE — deployment and verification checklist

## What is in the repository
- `face-api/`: FastAPI service using YuNet detection + SFace comparison.
- `supabase/functions/extract-image-metadata/`: authenticated EXIF extraction. GPS is deliberately not read.
- `supabase/functions/compare-case-images/`: private gateway. It verifies the caller against a reviewer UUID allowlist, requires consent on both active cases, downloads originals from private storage, calls the face API, and stores a restricted review record.
- Missing and found submission forms save the original image to the private `case-evidence` bucket and persist `private_evidence_path`. Both forms show the optional face-processing consent checkbox.

## Required one-time deployment steps
These steps require access to the TRACE Supabase project and a container host; repository commits alone cannot execute them.

1. Apply `supabase/migrations/202612080001_trace_face_review.sql` to the existing Supabase database. It adds the private evidence path and the reviewer-only match table. Keep the `face_match_reviews` table without client RLS policies.
2. Create a **private** Storage bucket named `case-evidence`. Authenticated users may upload only under their own `auth.uid()/...` folder and download only their own objects. Do not make this bucket public. The Edge Functions use the service role to retrieve images after authorization.
3. Deploy the metadata function:
   `supabase functions deploy extract-image-metadata`
4. Deploy the face comparison gateway:
   `supabase functions deploy compare-case-images`
5. Deploy `face-api/` as a Docker service on a host that supports persistent container processes and model files. Set `TRACE_FACE_API_KEY` as a server secret. Expose HTTPS only; do not put this key in Vercel or browser variables.
6. Set Supabase Edge Function secrets:
   - `TRACE_FACE_API_URL` — HTTPS origin of the private API
   - `TRACE_FACE_API_KEY` — same secret as the face API
   - `TRACE_REVIEWER_USER_IDS` — comma-separated Supabase Auth UUIDs approved for case review
   Supabase's project URL, anon key, and service-role key are supplied by the Supabase Edge Function environment. Never commit the service-role key.
7. Verify existing Storage policies and the `posts` owner-update policy allow the submission owner to upload private evidence and save metadata. The current application uses the existing public `images` bucket for public case cards; biometric evidence is kept separately in `case-evidence`.

## Verification sequence
- Submit one missing-person report with an image and explicit consent.
- Submit one found-person report with an image and explicit consent.
- Confirm each row has its private evidence path and the EXIF metadata result (where EXIF exists).
- Call `compare-case-images` as an approved reviewer using the two case IDs.
- Confirm the response creates a `PENDING` review and never calls it an identity confirmation.
- Confirm non-reviewers receive 403; missing consent, inactive cases, wrong case types, missing private files, multiple/no-face images and API outages fail closed.
- Confirm neither browser network traffic nor public database queries reveal private image paths, image bytes, face API secrets or review records.
- Run the Svelte checks/build and inspect the Vercel deployment after the commit.

## Important limits
A successful code commit is not proof of deployment. This environment can commit repository files but cannot apply SQL to your hosted Supabase project, provision a Docker host, set hosted secrets, or inspect a live Vercel build. Until those external steps and the verification sequence pass, face matching must be treated as **not live**. The SFace threshold is a screening threshold, not a calibrated probability or proof of identity. Human review is mandatory; a negative score does not rule out a match.
