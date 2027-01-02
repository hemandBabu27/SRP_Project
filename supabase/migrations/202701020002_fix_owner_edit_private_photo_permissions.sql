-- TRACE: allow report owners to replace private photos while preserving owner-only RLS.
-- The browser edit form updates these columns only after uploading evidence to the
-- authenticated user's own case-evidence folder. Never grant access to private_evidence_path SELECT.

grant update (image_url, private_evidence_path) on public.posts to authenticated;

-- The edit form needs this consent flag to decide whether to enqueue image processing.
-- Do not expose private_evidence_path through ordinary post queries.
grant select (face_processing_consent) on public.posts to authenticated;
