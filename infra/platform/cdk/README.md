# CDK (Python)

Every AWS resource (spec/infra L4). `app.py` reads `generated/context.<env>.json`, which `tools/render.py` writes
from the config. Today it holds one tags-only stub stack (T02), so synth, the assertion tests and cdk-nag run in CI.
T05 replaces the stub with the network, security, data, cluster and ops stacks (T06–T10).

    pip install -r requirements.txt && cdk synth -c env=prod

cdk-nag (AwsSolutions) runs as a validation plugin: any finding fails synth. A finding may be acknowledged only with
`Validations.of(construct).acknowledge(id=..., reason=...)`, with a written reason. Before any deploy, read the diff.
`tools/replacement_guard.py` blocks a replaced stateful or network resource unless the commit message says
`Allow-Replace: <logical id>`.
