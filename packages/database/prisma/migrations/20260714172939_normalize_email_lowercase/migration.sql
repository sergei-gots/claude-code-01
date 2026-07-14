-- Normalize existing user emails to lowercase, matching the new input normalization
-- in RegisterDto/LoginDto/UpdateProfileDto. If two existing rows collide once lowercased,
-- this fails loudly on the unique constraint rather than silently merging accounts —
-- such a collision must be resolved manually before this migration can be applied.
UPDATE "users" SET "email" = LOWER("email");
