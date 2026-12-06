# SAHAYA — India-ready missing-person and found-person support

## Product direction
This project is a community-led missing/found-person coordination tool. It is not an official police database. Use the emergency number **112** for immediate danger and encourage families to file a missing-person report with the nearest police station.

## India-focused additions
- State, district, PIN code, police station, landmark and optional map coordinates.
- Malayalam, Hindi and English interface.
- Clothing, identifying marks, alternate names and last-seen details.
- Private sighting submissions with reporter contact details hidden from public feeds.
- Case status, moderator verification and an audit trail.
- Metadata extraction from uploaded images (EXIF capture time/device/orientation) with a user-visible preview before saving.
- Exact word search: Unicode NFC normalization, case-insensitive token equality and whitespace normalization only. No fuzzy matching, stemming, translation or transliteration. Search each language's stored text independently.

## Supabase setup
1. Open the Supabase project connected to this deployment.
2. Go to **SQL Editor → New query**.
3. Paste and run `supabase_india_migration.sql`. Existing tables are extended; existing records are retained.
4. In **Storage → New bucket**, create `case-evidence` and set it to **Private**. Do not make identity documents public.
5. In **Authentication → URL Configuration**, set the production Site URL and allowed redirect URLs.
6. In **Project Settings → API**, copy the Project URL and anon/publishable key into deployment environment variables:
   - `PUBLIC_SUPABASE_URL`
   - `PUBLIC_SUPABASE_ANON_KEY`
7. Keep the service-role key only in server/Edge Function secrets. Never put it in a `PUBLIC_*` variable or browser bundle.
8. Confirm RLS is enabled on every table. Test as an anonymous visitor, a normal signed-in user and a moderator before launch.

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
1. Use a provider only after checking its India data-processing terms, retention, deletion, security and legal compliance.
2. Require explicit, recorded consent from the responsible adult/family or legally authorized representative before processing. Do not enable for children without appropriate guardian/authority safeguards.
3. Add a server-only Supabase Edge Function such as `compare-case-images`. Accept authenticated case IDs, verify consent and authorization, fetch private images server-side, call the provider using an Edge Function secret, and discard provider payloads after producing a limited review result.
4. Never store face embeddings/templates in Postgres or browser storage. Store only consent, provider name, processing status and minimal review metadata. Provide deletion and withdrawal controls.
5. Treat every result as an unverified lead for trained human review; never auto-label a person as matched, notify the public, or close a case based on an algorithm.
6. Do not send images to a provider until a provider and lawful workflow have been selected. This repository currently has no face-recognition provider credentials or deployed comparison endpoint.

## Metadata extraction
Implement server-side upload processing (Edge Function or trusted backend):
- Read EXIF date/time, orientation, dimensions and device make/model where present.
- Strip GPS coordinates from public renditions by default; show any extracted location privately for user confirmation.
- OCR may suggest text from posters/documents, but require the uploader to review every extracted value.
- Save approved non-sensitive metadata in `posts.metadata`; set `metadata_extracted_at`.
- Do not extract or publish hidden personal details; never expose EXIF/device identifiers publicly.
- Original evidence stays in private `case-evidence`; create a sanitized public thumbnail only with uploader approval.

## Important launch checks
- Fix public profile reads so phone numbers and private contact data are never exposed.
- The current base schema makes posts publicly readable and allows owners to update/delete their own posts. Add moderator review, rate limiting, spam reporting and stricter field-level exposure before production.
- Validate Indian phone numbers and 6-digit PIN codes server-side.
- Do not publish a reporter's phone, precise coordinates, police complaint number or identity documents.
