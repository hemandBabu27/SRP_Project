-- Hybrid evidence fields for TRACE face + report-detail review.
-- Safe to apply whether the initial setup migration has already run or not.
alter table public.face_match_reviews
  add column if not exists details_score integer
    check (details_score between 0 and 100),
  add column if not exists details_evidence jsonb not null default '{}'::jsonb,
  add column if not exists hybrid_review_priority text
    check (hybrid_review_priority in (
      'HIGHER_PRIORITY_REVIEW',
      'FACE_SIGNAL_DETAILS_CONFLICT',
      'DETAILS_SIGNAL_FACE_NOT_FLAGGED',
      'LOWER_PRIORITY_REVIEW'
    ));

comment on column public.face_match_reviews.details_score is
  'Heuristic report-detail compatibility score from 0 to 100; not identity confidence.';
comment on column public.face_match_reviews.hybrid_review_priority is
  'Triage label combining face-threshold outcome and report-detail compatibility; never an identity decision.';
