-- T22 D05 (infra, not a service change: L19): auth's migrations grant nothing, because auth always ran Flyway as
-- the user it connects with. Here they run as auth_owner (the database's owner), and the service connects as
-- auth_app, so this Flyway callback, added to auth's migration ConfigMap by tools/render.py, runs after every
-- migrate and gives auth_app what the service does at runtime: read and write auth's tables, nothing else.
-- CONNECT as the other services' V2 migrations grant it (T20 left auth_app refused until this, Kimi T20-IR01).
DO $$
BEGIN
    EXECUTE format('GRANT CONNECT ON DATABASE %I TO auth_app', current_database());
END
$$;
GRANT USAGE ON SCHEMA auth TO auth_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA auth TO auth_app;
-- ...except Flyway's own history, which ALL TABLES includes: the service must not rewrite what has been
-- migrated (T22 D05; CI run 11's kind check found auth_app could delete it).
REVOKE ALL ON auth.flyway_schema_history FROM auth_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA auth TO auth_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA auth GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO auth_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA auth GRANT USAGE, SELECT ON SEQUENCES TO auth_app;
