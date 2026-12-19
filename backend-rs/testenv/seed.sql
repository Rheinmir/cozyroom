-- Test-only rows applied to BOTH DB copies after every restore (never to production).
-- A 30 s generated video (testenv/data/testmedia/sample.mkv, mounted read-only at
-- /testmedia) so HLS, stream-video, poster and trickplay run against a real file.
INSERT INTO videos (id, title, duration_s, size_bytes, file_path, created_at, trickplay_ready)
VALUES ('aaaaaaaaaaaaaaaa', 'Sample clip', 30, 0, '/testmedia/sample.mkv', 1780000000, 0)
ON CONFLICT (id) DO NOTHING;
