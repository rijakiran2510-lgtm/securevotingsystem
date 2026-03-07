
-- Make voter-uploads bucket private
UPDATE storage.buckets SET public = false WHERE id = 'voter-uploads';

-- Drop existing permissive storage policies
DROP POLICY IF EXISTS "Anyone can upload voter files" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view voter files" ON storage.objects;
DROP POLICY IF EXISTS "Allow public uploads to voter-uploads" ON storage.objects;
DROP POLICY IF EXISTS "Allow public reads from voter-uploads" ON storage.objects;

-- Allow anyone to INSERT (upload) to voter-uploads (needed for registration)
CREATE POLICY "Allow uploads to voter-uploads"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'voter-uploads');

-- Only authenticated service role / admin can SELECT (view) files
-- Since we don't have auth users, we block all public reads
-- Admin will use signed URLs via edge function
CREATE POLICY "Block public reads from voter-uploads"
ON storage.objects FOR SELECT
USING (bucket_id = 'voter-uploads' AND false);
