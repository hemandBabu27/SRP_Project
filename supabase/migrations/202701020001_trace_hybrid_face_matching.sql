-- TRACE hybrid face + report-detail screening fields.
-- Apply after 202612080001_trace_face_review.sql and 202701010004_trace_private_photos_and_instant_matches.sql.
alter table public.face_match_reviews
  add column if not exists details_score integer,
  add column if not exists details_evidence jsonb not null default '{}'::jsonb,
  add column if not exists hybrid_review_priority text,
  add column if not exists hybrid_score integer;

alter table public.face_match_reviews
  drop constraint if exists face_match_reviews_details_score_check,
  drop constraint if exists face_match_reviews_hybrid_score_check;
alter table public.face_match_reviews
  add constraint face_match_reviews_details_score_check
    check (details_score is null or details_score between 0 and 100),
  add constraint face_match_reviews_hybrid_score_check
    check (hybrid_score is null or hybrid_score between 0 and 100);

create index if not exists face_match_reviews_pair_recent_idx
  on public.face_match_reviews (missing_post_id, found_post_id, created_at desc);

comment on column public.face_match_reviews.hybrid_score is
  'Screening compatibility score combining face similarity and available report details; not a probability or identity decision.';
