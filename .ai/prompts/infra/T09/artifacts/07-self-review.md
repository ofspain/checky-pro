# infra · T09 · Phase 7 — Self Review

| ID | Risk | Severity | Disposition |
|---|---|---|---|
| SR1 | **Replacing a node through CloudFormation fails on the old instance's termination protection.** An image or address change replaces the instance, and CloudFormation then cannot terminate the old one. | Medium | Intended: the guard already blocks it without `Allow-Replace`. Task 16's replace-node runbook must turn termination and stop protection off on the old node (`ModifyInstanceAttribute`) before the deploy. Handed to task 16 |
| SR2 | **The trust conditions depend on `CfnJson`'s Lambda**, CDK's handler, at deploy time. If it fails, the deploy fails. | Low | The CDK pattern for exactly this case. Stateless and UNGUARDED. Tests read the rendered value |
| SR3 | **The node role reads any SSM parameter** through the managed policy. | Low | It cannot decrypt SecureStrings, and the platform path is now denied explicitly. Other String parameters in the account are not the platform's |
| SR4 | **The SSM-transfer grant** may be unnecessary (L8 says "only"). | Low | Demo precedent. Task 11 [L] tries without it and removes it if Ansible still works |
| SR5 | **The EBS CSI tag.** The driver must tag the volumes it creates with `ebs.csi.aws.com/cluster=true`, or `CreateVolume` is refused. | Low | That is the driver's default, which AmazonEBSCSIDriverPolicy is written around. Task 17's StorageClass must also name the platform key. Handed to task 17 |
| SR6 | **The identity names are a contract.** CNPG's service account is named after the Cluster (`postgres`), and the namespaces are the service names. | Low | README table. Tasks 20 and 22 must use these names, or change config and re-render |
| SR7 | **payment's `clock` field is now unused** in `ReceiptStore`. | Info | Kept so the constructor and its Spring wiring stay unchanged (L19: nothing else changes) |
| SR8 | **Design §4c gives the EBS CSI controller `sts`.** It uses the node role through IMDS, so this is unused. | Info | The NetworkPolicy task drops it |
| SR9 | **No live check yet:** IMDS hop limit, assumed-role refusal, auto-recovery, the SSM Agent on arm64. | Medium | Task 11 [L] list in the README |
