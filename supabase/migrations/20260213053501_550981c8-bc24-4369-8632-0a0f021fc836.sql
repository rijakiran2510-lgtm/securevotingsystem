
-- Create candidates table
CREATE TABLE public.candidates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create voters table
CREATE TABLE public.voters (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  cnic TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'pending',
  id_card_image_url TEXT,
  selfie_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create votes table
CREATE TABLE public.votes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  voter_id UUID REFERENCES public.voters(id) ON DELETE CASCADE NOT NULL,
  candidate_id UUID REFERENCES public.candidates(id) ON DELETE CASCADE NOT NULL,
  transaction_hash TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(voter_id)
);

-- Enable RLS
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;

-- Public read for candidates
CREATE POLICY "Anyone can view candidates" ON public.candidates FOR SELECT USING (true);

-- Public access for voters (demo mode)
CREATE POLICY "Anyone can view voters" ON public.voters FOR SELECT USING (true);
CREATE POLICY "Anyone can insert voters" ON public.voters FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can update voters" ON public.voters FOR UPDATE USING (true);

-- Public access for votes (demo mode)
CREATE POLICY "Anyone can view votes" ON public.votes FOR SELECT USING (true);
CREATE POLICY "Anyone can insert votes" ON public.votes FOR INSERT WITH CHECK (true);

-- Insert candidates
INSERT INTO public.candidates (name) VALUES ('Attiya'), ('Ishrat'), ('Saba'), ('Mehwish');

-- Insert mock voters
INSERT INTO public.voters (name, cnic, email, phone, verification_status) VALUES
  ('Rija', '35201-1234567-1', 'rija@gmail.com', '03001234567', 'verified'),
  ('Mahnoor', '35201-2345678-2', 'mahnoor@gmail.com', '03002345678', 'verified'),
  ('Rehan', '35201-3456789-3', 'rehan@gmail.com', '03003456789', 'verified'),
  ('Saqib', '35201-4567890-4', 'saqib@gmail.com', '03004567890', 'verified'),
  ('Eshal', '35201-5678901-5', 'eshal@gmail.com', '03005678901', 'pending');

-- Create storage bucket for voter uploads
INSERT INTO storage.buckets (id, name, public) VALUES ('voter-uploads', 'voter-uploads', true);

-- Storage policies
CREATE POLICY "Anyone can upload voter files" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'voter-uploads');
CREATE POLICY "Anyone can view voter files" ON storage.objects FOR SELECT USING (bucket_id = 'voter-uploads');
