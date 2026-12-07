# TRACE — Track, Report And Connect Everyone

## Product direction
This project is a community-led missing/found-person coordination tool. It is not an official police database. Use emergency number **112** for immediate danger and encourage families to file a missing-person report with the nearest police station.

## Supabase project connection
This repository is configured for the existing Supabase project reference **xljqlrefddjjvebjbxao**.

Project URL:
`https://xljqlrefddjjvebjbxao.supabase.co`

Required environment variables:
- `PUBLIC_SUPABASE_URL=https://xljqlrefddjjvebjbxao.supabase.co`
- `PUBLIC_SUPABASE_ANON_KEY=<your Supabase publishable key>`

For local development, copy `.env.example` to `.env` and fill in the publishable key. For Vercel, open **Project → Settings → Environment Variables**, add both variables for Production, Preview and Development, then redeploy. Do not commit `.env` or paste the publishable key into source files. A publishable key is intended for client use, but it does not replace Row Level Security (RLS).

## India-focused additions
- State, district, PIN code, police station, landmark and optional map coordinates.
- English-only interface and English case-entry workflow.
- Clothing, identifying marks, alternate names and last-seen details.
- Private sighting submissions with reporter contact details hidden from public feeds.
- Case status, moderator verification and an audit trail.
- Metadata extraction from uploaded images (EXIF capture time/device/orientation) with a user-visible preview before saving.
- Exact word search: Unicode NFC normalization, case-insensitive token equality and whitespace normalization only. No fuzzy matching, stemming, translation or transliteration. Search each language's stored text independently.

## Supabase database setup
1. Open the Supabase project with reference `xljqlrefddjjvebjbxao`.
2. Go to **SQL Editor → New query**.
3. Paste the contents of `supabase_india_migration.sql` and run it. The migration adds fields and tables; it does not create a new Supabase project.
4. In **Storage → New bucket**, create `case-evidence` and set it to **Private**. Do not make identity documents public.
5. In **Authentication → URL Configuration**, set the production Site URL and allowed redirect URLs to your deployed website.
6. In **Project Settings → API**, use the Project URL and publishable key as the environment variables listed above. Keep any secret/service-role key only in server-side secrets.
7. Confirm RLS is enabled on every table. Test as an anonymous visitor, a normal signed-in user and a moderator before launch.

**Important:** The SQL migration has been committed to GitHub but has not been run against your live database from this session. Review it against the current live schema before running it, and take a backup first.

### Existing core fields
- `profiles`: `id` (auth.users UUID, primary key), `full_name`, `phone_number`, `created_at`.
- `posts`: `id`, `user_id`, `post_type` (MISSING/FOUND), `full_name`, `age`, `height`, `weight`, `last_seen_date`, `last_seen_location`, `description`, `image_url`, `status` (ACTIVE/RESOLVED), `created_at`.

### Added fields
- India location: `state`, `district`, `pincode`, `police_station`, `landmark`, `latitude`, `longitude`.
- Search and display: `preferred_language`, `alternate_names`, `clothing_description`, `identifying_marks`.
- Private workflow: `contact_method`, `contact_value`, `police_complaint_number`, `metadata`, `verified_by_authority`, `verified_at`.
- Optional biometric workflow: `face_processing_consent`, `face_processing_provider`, `face_processing_status`. Default is opt-out.

## Face-comparison API — privacy-first integration
Do not run face recognition on every public image or identify people from public CCTV/social media. This can create false accusations and expose sensitive biometric data.

1. Select a provider only after checking its India data-processing terms, retention, deletion, security and legal compliance.
2. Require explicit, recorded consent from the responsible adult/family or legally authorized representative before processing. Do not enable for children without appropriate guardian/authority safeguards.
3. Implement a server-only Supabase Edge Function such as `compare-case-images`. It must authenticate the caller, verify case access and consent, fetch private images server-side, call the provider using an Edge Function secret, and return only a limited review result.
4. Never store face embeddings/templates in Postgres or browser storage. Store only consent, provider name, processing status and minimal review metadata. Provide deletion and withdrawal controls.
5. Treat every result as an unverified lead for trained human review; never auto-label a person as matched, notify the public, or close a case based on an algorithm.
6. Do not send images to a provider until a provider and lawful workflow have been selected. **No face-recognition provider or live comparison endpoint is connected yet.** Provider choice and credentials are still required.

## Image metadata extraction
Implement processing in a trusted server/Edge Function:
- Read EXIF date/time, orientation, dimensions and device make/model where present.
- Strip GPS coordinates from public renditions by default; show any extracted location privately for user confirmation.
- OCR may suggest text from posters/documents, but require the uploader to review every extracted value.
- Save approved non-sensitive metadata in `posts.metadata`; set `metadata_extracted_at`.
- Do not extract or publish hidden personal details; never expose EXIF/device identifiers publicly.
- Original evidence stays in private `case-evidence`; create a sanitized public thumbnail only with uploader approval.

**Implementation status:** the database fields and integration design are prepared. The metadata-extraction Edge Function is connected to the found-person submission flow. It still requires the private case-evidence bucket, deployment, correct Storage policies and live testing before automatic extraction can be considered operational.


### Deploy the metadata extractor
The repository includes `supabase/functions/extract-image-metadata/index.ts`. The found-person form stores an original image in the private `case-evidence` bucket and invokes the function with the case ID and private storage path. The function verifies that the caller owns the case and storage folder, downloads from the private bucket, reads selected EXIF fields with GPS parsing disabled, and saves a review-pending metadata object.

Deploy it from a local clone after installing the Supabase CLI and linking the project:
```bash
supabase login
supabase link --project-ref xljqlrefddjjvebjbxao
supabase functions deploy extract-image-metadata
```

Call it with the user's access token (not a service-role key):
```http
POST https://xljqlrefddjjvebjbxao.supabase.co/functions/v1/extract-image-metadata
Authorization: Bearer <user_access_token>
Content-Type: application/json

{"postId":"<owned-post-uuid>","storagePath":"<user-uuid>/<private-image-name>"}
```

The private bucket and the application's upload flow must use the same `user-uuid/...` path convention. The function is committed but has **not** been deployed or tested against your live project. It does not perform OCR, face recognition, or GPS extraction. The found-person form includes an optional consent checkbox for future face-comparison processing; a face-recognition provider/API is not connected yet. Review extracted fields before displaying them.

## Important launch checks
- Fix public profile reads so phone numbers and private contact data are never exposed.
- The current base schema makes posts publicly readable and allows owners to update/delete their own posts. Add moderator review, rate limiting, spam reporting and stricter field-level exposure before production.
- Validate Indian phone numbers and 6-digit PIN codes server-side.
- Do not publish a reporter's phone, precise coordinates, police complaint number or identity documents.

## TRACE branding and English-only interface
The public product name is **TRACE — Track, Report And Connect Everyone**. The website navigation and homepage are English-only; the language selector and Malayalam/Hindi interface have been removed. The application may retain historical language preference values in existing database rows, but the current UI does not offer language switching.

## Current feature implementation status
- **Found-person metadata:** wired into the found-person submission flow. The uploaded original is copied to private `case-evidence` storage and the metadata Edge Function is invoked after the post is created. EXIF fields are saved as review-pending metadata; GPS is deliberately not parsed. Configure and deploy the function and private bucket before use.
- **Face recognition:** consent checkboxes and database consent/status fields are present, but an actual comparison API is not connected. Provider selection, server-side adapter, retention/deletion terms, credentials and a verified review workflow are still required. Do not treat the existing text-based match score as face recognition.
- **Human verification:** any future similarity result must be treated as a lead only and reviewed by an authorized person. No automatic identity confirmation or public match announcement.