# CDK (Python)

Every AWS resource (spec/infra L4). `app.py` reads `generated/context.<env>.json`, which `tools/render.py` writes
from the config, and builds five stacks per environment, `themistra-<env>-{network,security,data,cluster,ops}`.
Tasks 6–10 fill one each.

    pip install -r requirements.txt && cdk synth -c env=prod

## Rules each stack inherits (T5)

- **Order.** `app.ORDER` lists the stacks each may use, and `PlatformStack.deps` holds exactly those. A
  reference or dependency outside the order fails synth.
- **Stateful stacks.** security and data have termination protection (L6).
- **R39.** Every taggable resource carries `project`, `environment` and `owner-stack` (its stack's name), or
  synth fails (`stacks/guards.py`).
- **R11 and L6.** An S3 bucket, KMS key, ECR repository or EBS volume must be `RETAIN` on delete and on
  replacement, and must be in the security or data stack. There is no opt-out: an exception is a spec change.
- **cdk-nag.** AwsSolutions runs as a validation plugin, so any finding fails synth.
- **Feature flags.** `cdk.json` sets every recommended flag of aws-cdk-lib 2.279.0 to its recommended value,
  adopted before anything was deployed: setting a flag later can change a deployed template. The exceptions, each
  with its reason, are in `flags.py`:
  - `defaultCrossStackReferences` stays `strong` (CloudFormation exports, which `exports.<env>.json` records).
  - `target-partitions` is left unset.
  - `enableAdditionalMetadataCollection` is `false`: CDK reports no extra construct usage data to AWS.

  `FlagsTest` reads the pinned library's own flag tables, so a misspelled, missing or changed flag fails. One
  real flag is spelled `aws-route53-patters` by CDK itself. With `explicitStackTags` on, the stack's own tags
  come from `Stack(tags=)`, and `PlatformStack` sets both those and the resource tags.
- **Template validation.** CloudFormation's own template validation is set to errors in `cdk.json`.
  `build()` passes `cdk.json`'s flags itself: a plain `cdk.App()` does not read them, which was measured.
- **Acknowledging a finding.** Only with a written reason:
  `cdk.Validations.of(construct).acknowledge(cdk.Acknowledgment(id="AwsSolutions-S1", reason="..."))`. At
  2.279.0, `acknowledge` takes `Acknowledgment` objects, not keyword arguments (measured).
- **Empty stacks.** An empty stack is acknowledged for `CloudFormation-Validate::F0001`, only while it is empty,
  and is never deployed.
- **Context keys.** A stack that reads a new context key adds its path to `REQUIRED`; `ContextCoverageTest`
  enforces it.

## Tests

`tests/harness.py` synthesizes each environment once, exactly as `cdk synth` does. A test can then call:
- `template(env, stack)`;
- `resources(env, type)`;
- `exports(env)`;
- `synth_fails(app)`, for a fixture that must fail.

    python3 -m pytest -q tests

## Exports

`exports.<env>.json` lists every cross-stack export, and a test requires it to match the synth. To regenerate it,
run `python3 write_exports.py`, and review the change. Removing an export that a deployed stack imports takes two
deploys:
1. Stop using it, and deploy.
2. Remove it, and deploy.

## Network stack (T6)

- **What it builds.** One VPC from `network.vpc_cidr`, one public subnet per availability zone, an internet
  gateway and no NAT: each node has its own public address (L5). Nothing admits the internet (R14, tested across
  every stack by `harness.internet_ingress`).
- **What it gives the cluster stack.** `vpc`, `subnets` (in AZ order) and `node_sg`, as Python attributes. CDK
  makes an export for each one the cluster stack uses (see Exports).
- **The node security group's description is fixed.** Editing it replaces the group, and can replace the
  instances and their disks; a test pins it. Change rules only.
- **The S3 endpoint** allows the platform's buckets by exact name (`stacks/naming.py`, shared with task 8), owned
  by this account, and, read-only, the AWS buckets listed in `network.s3_endpoint_aws_buckets` (R48). A bucket
  that is in neither list cannot be reached from the nodes: add it to the config, not to the policy.
- **Proven only at task 11 [L]:** that the endpoint refuses a bucket of another account, and that the default
  security group has no rules.

## Replacement guard

- **What it checks.** CI runs `tools/cdk_guard.sh` on each synthesized environment. Every stack is diffed against
  `deployed/<stack>.template.json`, the template as last deployed (see `deployed/README.md`). A stack without a
  copy has never been deployed.
- **What it blocks.** It blocks a `replace` on any type in `replacement_guard.GUARDED`. Every type a stack creates
  is either in `GUARDED`, or in `UNGUARDED` with a reason; the task that adds a type decides which, and a test
  enforces it.
- **Allowing a replacement.** Read what it destroys, then add one line per logical id to the commit message:

      Allow-Replace: NodeSg

  CI reads every commit in the pull request, or in the push. With a squash merge only the squash commit's message
  reaches main, so the line must be in that message too.
- **Before any deploy,** read `cdk diff` yourself anyway (agents.md).
