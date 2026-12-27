"""The CDK feature-flag decisions that differ from aws-cdk-lib's recommendation (T5). Every other recommended flag
is set to its recommended value in cdk.json; tests/test_t05_app.py FlagsTest checks cdk.json against the pinned
library's own tables (cx-api/lib/features.js), so a misspelled or missing flag fails."""

# Flags left unset on purpose (their default applies).
UNSET = {
    "@aws-cdk/core:defaultCrossStackReferences":
        "stays strong: cross-stack values are CloudFormation exports, which exports.<env>.json records (T5 D07)",
    "@aws-cdk/core:target-partitions": "one region in the aws partition",
}
# Flags set against the recommendation.
OVERRIDES = {
    "@aws-cdk/core:enableAdditionalMetadataCollection": (
        False, "do not widen the construct usage data CDK reports to AWS (Kimi T5-T11)"),
}
