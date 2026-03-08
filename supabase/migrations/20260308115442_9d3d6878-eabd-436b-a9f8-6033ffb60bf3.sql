-- Drop overly permissive policies
DROP POLICY IF EXISTS "Anyone can view voters" ON public.voters;
DROP POLICY IF EXISTS "Anyone can update voters" ON public.voters;
DROP POLICY IF EXISTS "Anyone can view votes" ON public.votes;
DROP POLICY IF EXISTS "Anyone can insert voters" ON public.voters;
DROP POLICY IF EXISTS "Anyone can insert votes" ON public.votes;

-- Voters: only allow INSERT (for registration), no public SELECT/UPDATE
CREATE POLICY "Allow insert for registration"
ON public.voters FOR INSERT
WITH CHECK (true);

-- Votes: only allow INSERT (for casting vote), no public SELECT
CREATE POLICY "Allow insert for voting"
ON public.votes FOR INSERT
WITH CHECK (true);