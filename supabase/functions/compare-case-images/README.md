# compare-case-images

Private Supabase Edge Function gateway for the TRACE YuNet/SFace service.

## Secrets required
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `TRACE_FACE_API_URL` (private API base URL, e.g. your HTTPS service origin)
- `TRACE_FACE_API_KEY`
- `TRACE_REVIEWER_USER_IDS` (comma-separated Supabase Auth UUIDs explicitly authorized as reviewers)

The function authenticates the caller, checks an explicit reviewer allowlist, verifies both case types/statuses/consent flags, downloads both private images, calls the private comparison service and stores a restricted review row. The browser never receives the face API secret or private images.

Before deployment:
1. Apply `supabase/migrations/202612080001_trace_face_review.sql`.
2. Add the required secrets with Supabase CLI or Dashboard secrets.
3. Deploy `compare-case-images`.
4. Keep the face API private and allow inbound traffic only from the Edge Function network where hosting permits.
5. Add only vetted reviewer Auth UUIDs to `TRACE_REVIEWER_USER_IDS`.

This is not an automated identity decision. Results remain pending human review. A negative result does not rule out a match.
