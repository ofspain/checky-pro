-- 2026-12-26 (owner): releasing a held payment. Every COMPLIANCE decision on a hold, append-only, with who made it.
-- A hold is lifted (HELD -> ATTESTED) by a re-screen crypto signs, or a reorg re-verified final and matching; it is
-- closed for good by a CONFIRMED decision, which changes no state. The queue is every HELD payment with no CLOSED row.
SET search_path TO payments;

CREATE TABLE hold_decisions (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    payment_id          BIGINT       NOT NULL REFERENCES payments (id) ON DELETE RESTRICT,
    decision            VARCHAR(16)  NOT NULL CHECK (decision IN ('CONFIRMED', 'RESCREENED', 'REVERIFIED')),
    result              VARCHAR(16)  NOT NULL CHECK (result IN ('CLOSED', 'RELEASED', 'STILL_HELD')),
    still_held_because  VARCHAR(16)  CHECK (still_held_because IN
                            ('BLOCKED', 'NOT_FOUND', 'FACTS_HELD', 'NOT_FINAL', 'FACTS_DIFFER', 'UNKNOWN_TOKEN')),
    reason              TEXT,
    decided_by          UUID         NOT NULL,
    decided_at          TIMESTAMPTZ  NOT NULL
);

CREATE INDEX idx_hold_decisions_payment ON hold_decisions (payment_id);

-- Append-only, as verification_records and chain_verifications are: payment_app may record a decision and read it.
GRANT INSERT, SELECT ON payments.hold_decisions TO payment_app;
