# Database tests

These check the security rules (who can see and change what) against a scratch Postgres, without touching the live Supabase project.

```bash
createdb shopfront_test
psql -d shopfront_test -v ON_ERROR_STOP=1 -f supabase/tests/prelude.sql
psql -d shopfront_test -v ON_ERROR_STOP=1 -f supabase/migrations/0001_init.sql
psql -d shopfront_test -v ON_ERROR_STOP=1 -f supabase/migrations/0002_grants.sql
psql -d shopfront_test -f supabase/tests/security.sql
```

The last command should finish with `ALL TESTS PASSED`. Any line starting `FAIL` is a rule that is not doing its job.
