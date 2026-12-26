-- 2026-12-24 (owner): a user asks for merchant access in the app, and an admin approves or declines.
-- One row per account: asking again after a decline reopens it. Approval itself is a role grant
-- (account_roles), so this table only records the request and its decision.
CREATE TABLE merchant_requests (
    account_uuid  UUID         PRIMARY KEY REFERENCES accounts (account_uuid),
    status        VARCHAR(16)  NOT NULL CHECK (status IN ('PENDING', 'APPROVED', 'DECLINED')),
    requested_at  TIMESTAMPTZ  NOT NULL,
    decided_at    TIMESTAMPTZ,
    decided_by    UUID
);

CREATE INDEX idx_merchant_requests_pending ON merchant_requests (requested_at) WHERE status = 'PENDING';
