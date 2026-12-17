BEGIN;
CREATE POLICY "Authenticated users can upload resumes" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'resumes'::text);
COMMIT;
