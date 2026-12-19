# AGENTS.md

## Supabase backend

This is a bring-your-own-backend kit. Each owner links their own dedicated
Supabase project. Read `docs/INSTALL_FOR_USERS.md` before configuring it.

- Verify the linked project in `supabase/.temp/project-ref` before hosted changes.
- Keep credentials, linked project IDs, OAuth files, device identities, private
  artwork and database exports out of Git. Use placeholders in examples.
- Put schema changes in `supabase/migrations/`. Enable RLS, revoke public client
  access and grant only the operations needed by the server. Keep samples opt-in.
- Keep handlers in `functions/` and Deno entry points in `supabase/functions/`.
  These functions implement their own token checks. Authenticate requests before
  using the server client. Keep dashboard read and device write tokens distinct.
- Run `npm run check` and inspect the staged diff for personal data before publishing.
