-- T23 D06 (infra, not a service change: L19): CNPG runs postgres/monitoring.yaml's custom queries as
-- cnpg_metrics_exporter, in a read-only transaction, and a query it cannot run yields no series (CI run 17: no
-- cnpg_themistra_outbox_auth_*). That role is pg_monitor and nothing more (CNPG 1.31's monitoring docs, "Custom
-- query privileges"): it needs CONNECT, the schema's USAGE, and SELECT on exactly the tables the queries read.
DO $$
BEGIN
    EXECUTE format('GRANT CONNECT ON DATABASE %I TO cnpg_metrics_exporter', current_database());
END
$$;
GRANT USAGE ON SCHEMA chain TO cnpg_metrics_exporter;
GRANT SELECT ON chain.outbox TO cnpg_metrics_exporter;
