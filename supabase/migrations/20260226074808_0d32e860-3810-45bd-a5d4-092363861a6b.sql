
-- Add realtime for voters only (votes already added)
ALTER PUBLICATION supabase_realtime ADD TABLE public.voters;

-- Add unique constraint on voter_id in votes to enforce one vote per voter
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'votes_voter_id_key'
  ) THEN
    ALTER TABLE public.votes ADD CONSTRAINT votes_voter_id_key UNIQUE (voter_id);
  END IF;
END $$;

-- Add unique constraint on cnic in voters
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'voters_cnic_key'
  ) THEN
    ALTER TABLE public.voters ADD CONSTRAINT voters_cnic_key UNIQUE (cnic);
  END IF;
END $$;
