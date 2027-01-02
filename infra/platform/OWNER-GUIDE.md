# What the owner does, step by step

This covers everything only the owner can do to take the platform from code to a running rehearsal environment,
and then to production. The steps are in order; each says what Claude does next.

Three rules hold throughout:
- **Secrets never pass through the chat.** Where a secret is stored, you type the command yourself, prefixed
  with `!` in the Claude Code prompt, or in your own terminal.
- **No personal email address goes into this repository.** That includes the account email.
- **Nothing is deployed without your approval.** Claude shows the full `cdk diff` first.

Contents:
1. An AWS account you can deploy into (the personal account, for rehearsal)
2. The first deploy (task 11)
3. After the first deploy: GitHub variables, Cloudflare token, SES
4. Decisions only you can make
5. Merging the branch
6. Later: the official production account

---

## 1. An AWS account you can deploy into

The personal account hosts the **rehearsal** environment only (`config/rehearsal.yaml`, region `eu-west-1`).
Production goes into the official account later (section 6).

### 1.1 Secure the root login (10 minutes, once)

1. Sign in to <https://console.aws.amazon.com/> as the root user (the account's email and password).
2. Top right, open your account name, then **Security credentials**.
3. Under **Multi-factor authentication (MFA)**, choose **Assign MFA device** and pick an authenticator app or a
   passkey. Finish the pairing.
4. On the same page, under **Access keys**, there should be none. If one exists, delete it: root keys are never
   used here.

From now on, the root login is only for billing and account recovery.

### 1.2 A budget alarm on the whole account (5 minutes)

The rehearsal environment creates no AWS budget of its own (`budget.account_wide_budget: false`, because
production's budget covers its account). So the personal account needs one by hand.

This is account hygiene, not part of the platform, so the "nothing in a console" rule (L4) does not apply.

1. Console → search **Budgets** → **Create budget**.
2. **Use a template**, then **Monthly cost budget**.
3. **Budget amount: 50** (USD). Rehearsal costs about USD 8 a day while it is up (3.1 below).
4. **Email recipients:** your own address. It stays in your AWS account and never enters this repository.
5. **Create budget.** AWS alerts at 85% and 100% of actual spend, and at 100% of forecast.

### 1.3 A deploy login with temporary credentials (IAM Identity Center, 15 minutes)

With this setup, no long-lived key is ever written to your Mac. You sign in through the browser, and the
credentials the AWS CLI keeps expire after a few hours.

1. Console → region selector (top right) → **Europe (Ireland) eu-west-1**.
2. Search **IAM Identity Center** → **Enable**. If asked, accept enabling it with AWS Organizations: your account
   becomes the organization's management account, which costs nothing.
3. **Users** → **Add user**:
   - **Username:** for example `deployer`.
   - **Email:** yours. AWS uses it to send the invitation; it never enters this repository.
   - Finish. Open the invitation email, set a password, and **register an MFA device** when asked.
4. **Permission sets** → **Create permission set** → **Predefined permission set** → **AdministratorAccess**.
   - **Session duration: 4 hours.**
   - Finish.

   Why administrator: `cdk bootstrap` and `cdk deploy` create IAM roles, KMS keys and an OIDC provider.
5. **AWS accounts** → tick your account → **Assign users or groups** → `deployer` → **AdministratorAccess** →
   **Submit**.
6. **Settings** (or the dashboard) → copy the **AWS access portal URL** (it looks like
   `https://d-xxxxxxxxxx.awsapps.com/start`).

### 1.4 The tools on your Mac

In your own terminal:

```
brew install awscli
brew install --cask session-manager-plugin
aws --version                       # aws-cli/2.x
session-manager-plugin --version
```

- `awscli` is for signing in and for storing parameters.
- `session-manager-plugin` is how Ansible reaches the nodes: SSM, no SSH (L4).
- Node is already installed. Claude runs the CDK CLI through `npx` at the pinned version (`CDK_CLI_VERSION` in
  `tools/ci-versions.env`), so there is nothing else to install.

### 1.5 The profile

```
aws configure sso
```

Answer the prompts:

| Prompt | Answer |
|---|---|
| SSO session name | `themistra` |
| SSO start URL | the portal URL from 1.3 step 6 |
| SSO region | `eu-west-1` |
| SSO registration scopes | press Enter (the default, `sso:account:access`) |

A browser opens: sign in as `deployer`, with MFA, and **Allow**. Then:

| Prompt | Answer |
|---|---|
| account | yours (it is chosen automatically if there is only one) |
| role | `AdministratorAccess` |
| Default client Region | `eu-west-1` |
| CLI default output format | `json` |
| Profile name | **`themistra-rehearsal`** |

Check it:

```
aws sts get-caller-identity --profile themistra-rehearsal
```

It prints your 12-digit account id and an ARN ending in `AWSReservedSSO_AdministratorAccess_…/deployer`.

**When the session expires** (after 4 hours), run `aws sso login --profile themistra-rehearsal` and sign in again.

### 1.6 Tell Claude

Say: *"profile themistra-rehearsal is ready"*.
- Share nothing else. Claude never reads `~/.aws`; it only passes `AWS_PROFILE=themistra-rehearsal`.
- Keep the account id out of the chat too. Claude reads it from `aws sts get-caller-identity` when needed.

---

## 2. The first deploy (task 11)

### 2.1 What Claude does, all read-only, before asking you anything

1. `aws sts get-caller-identity`: the right account and region.
2. The account's **S3 Block Public Access** setting.
   - The `oidc-discovery` bucket must be publicly readable, and only its two documents are (L8).
   - If the account-level block is on, Claude stops and asks you: it is your account's setting.
3. Whether the account already has **GitHub's OIDC provider** (`token.actions.githubusercontent.com`).
   - If it has, Claude sets `github.oidc_provider_exists: true`, so the stack does not try to create a second one.
4. That Canonical's Ubuntu 24.04 arm64 image in config exists in `eu-west-1`.
5. `cdk synth` for rehearsal, and the test suites.

### 2.2 What Claude asks you to approve

**a. `cdk bootstrap`, once per account and region.** It creates the stack `CDKToolkit`, which holds:
- a bucket and an ECR repository for deploy assets;
- the roles CloudFormation deploys with.

Claude shows the exact command. The cost is pennies.

**b. `cdk deploy`, one stack at a time, in order:**

| Stack | What it creates |
|---|---|
| network | the VPC |
| security | the KMS keys |
| data | the buckets, ECR, the image-push role |
| cluster | the three nodes and their roles |
| ops | the alert topic, the status alarms, the trail |

Before each stack, Claude prints the **full `cdk diff`**. You reply "deploy network" (and so on) or ask
questions. Claude reads every diff for replacements; a security-group description change, for example, would
destroy an instance.

### 2.3 What the deploy costs

From design §4d's rates, while rehearsal is up:

| Item | USD |
|---|---|
| Three m7g.large nodes (0.091 an hour each) | 0.273 an hour |
| Three public IPv4 addresses | 0.015 an hour |
| 230 GB of gp3 | 0.028 an hour |
| **Total** | **about 0.32 an hour, about 8 a day** |

- KMS keys are USD 1 a month each, and there are three.
- S3, CloudTrail and the alarms cost cents.
- Rehearsal is destroyed after use (L18). Keys, buckets and ECR are `RETAIN`: they survive `cdk destroy` and are
  removed by the teardown in `cdk/README.md` (data stack, "Rehearsal teardown").

### 2.4 After each deploy

Claude runs the stack's "[L]" checks in `cdk/README.md` and commits the deployed templates to `cdk/deployed/`.
You do nothing here.

Two things you should know:
- **Alerts reach nobody yet.** The alert topic has no subscribers until you answer Q7 (section 4). A stopped node
  shows in the alarm history, but nobody is paged.
- **The nodes** come up with nothing on them. Claude then runs Ansible:
  - `bootstrap.yml`;
  - `cluster.yml`, the first time, which generates the Secret encryption key into SSM.

  Each run uses your profile.

---

## 3. After the first deploy

### 3.1 GitHub: let CI publish images (2 minutes)

The data stack prints two outputs, `ImagesRoleArn` and `EcrRegistry`; Claude gives you their values. They are
not secrets.

1. GitHub → the `checky-pro` repository → **Settings** → **Secrets and variables** → **Actions** → the
   **Variables** tab.
2. **New repository variable**: name `AWS_IMAGES_ROLE_ARN`, value the role ARN.
3. **New repository variable**: name `ECR_REGISTRY`, value the registry (`<account>.dkr.ecr.eu-west-1.amazonaws.com`).

From the next push to `main`, `images.yml` publishes signed images to that registry. The role trusts only
`main` of this repository.

### 3.2 Cloudflare: the API token (10 minutes)

Wait until `checkychain.com` shows **Active** in Cloudflare, after the Squarespace nameserver switch.

1. Cloudflare dashboard → top right, your profile → **My Profile** → **API Tokens** → **Create Token** →
   **Custom token** → **Get started**.
2. **Token name:** `themistra-platform`.
3. **Permissions.** Add one row per line:

   | Type | Permission | Level |
   |---|---|---|
   | Account | Cloudflare Tunnel | Edit |
   | Account | Email Routing Addresses | Edit |
   | Zone | Zone | Read |
   | Zone | DNS | Edit |
   | Zone | Zone Settings | Edit |
   | Zone | Zone WAF | Edit |
   | Zone | Single Redirect | Edit |
   | Zone | Email Routing Rules | Edit |
   | Zone | the rate-limiting rules' permission (its name in the list may vary) | Edit |

   Only Tunnel, DNS and Single Redirect are confirmed by Cloudflare's docs. If a permission's name differs, pick
   the closest one. The first `cf.py plan` prints a 403 with the path of anything missing, and you add it then.
4. **Account Resources:** Include → your account.
5. **Zone Resources:** Include → Specific zone → `checkychain.com`. Add `checkychain.org`, `checkychain.ng` and
   `checkychain.com.ng` as they become Active. You can edit the token later to add them.
6. **Client IP Address Filtering:** leave empty. **TTL:** none, or a year.
7. **Continue to summary** → **Create Token**. Copy the token. Cloudflare shows it only once.

Store it in the rehearsal account's SSM yourself. In the Claude prompt, type the line below, with your token
between the quotes:

```
! aws ssm put-parameter --profile themistra-rehearsal --region eu-west-1 --name /themistra/rehearsal/cloudflare/api-token --type SecureString --key-id alias/themistra-rehearsal-platform --value 'PASTE-TOKEN-HERE'
```

It answers `{"Version": 1, "Tier": "Standard"}`. Then clear it from your clipboard.

Then tell Claude *"Cloudflare token stored"*. Claude runs `cf.py plan rehearsal`, shows you the plan, and runs
`apply` when you approve. For rehearsal, that creates only its tunnel and its two CNAME records. The zone's
settings, rules and mail belong to production, which owns the zone (section 6).

### 3.3 SES: sending email (the request is yours, about 24 hours for AWS to answer)

The platform sends mail from `notify.checkychain.com` (Q6). Claude builds the SES identity (FU-T08-1, now
unblocked by Q6), and `cf.py` publishes its DKIM records.

A new AWS account's SES is in the **sandbox**: it can send only to addresses verified one by one. To send to real
users, you ask AWS once:
1. Console (`eu-west-1`) → **Amazon SES** → **Get set up** → **Request production access**.
2. **Mail type:** Transactional.
3. **Website URL:** `https://checkychain.com`.
4. **Use case description:** account verification emails, password resets, and payment receipts, each sent only
   to a user who registered or to a merchant's own address; bounces and complaints handled by SES's suppression
   list; a few thousand messages a month.
5. Submit. AWS answers by email, usually within a day.

For rehearsal, the sandbox is enough. This step matters before production, in the production account.

---

## 4. Decisions only you can make

Each can be answered in one line in the chat. Claude records the answer in the spec and builds it.

| # | Question | Options | Recommendation |
|---|---|---|---|
| **Q7** | Where do alerts go? | an email address; a Slack or Telegram webhook; both | **Both:** the `ops` address on `checkychain.com` (Email Routing forwards it to your inbox; section 6, step 3), plus a Telegram or Slack webhook for paging. The webhook URL is a secret: you store it in SSM yourself, as in 3.2. Not the account email |
| **Q9** | Mainnet RPC providers: three independent providers per chain, for crypto's 2-of-3 quorum | for example Alchemy, Infura, QuickNode, Ankr, Chainstack, or a public endpoint | Pick three different companies per chain. Free tiers are fine to start. Their API keys go into SSM by you, the same way |
| **Q10** | Expected launch peak | requests a second; payments an hour | Your best guess is fine; task 27 load-tests at it before production |
| **OQ-T23-1** | The external uptime checker. It pages when the whole cluster is dead, so it must run outside it | for example UptimeRobot, Better Stack or Freshping (free plans) | Any free one that can check `https://checkychain.com/` every 1 to 5 minutes from several locations and send to Q7's destination. You create its account, since that is a sign-up |
| **R18, system namespaces** | Every namespace default-denies traffic (R18). Does that include `kube-system` and `flux-system`? | (a) exempt both; (b) deny both, with explicit allows for the DNS, the API server and Flux's sources | **(a) for `kube-system`** (Cilium, CoreDNS and the static pods), **(b) for `flux-system`** (it needs only GitHub, the chart repositories and the API server) |
| **FU-T05-1** | CI's guard blocks a *replacement* of a stateful resource, but not its *removal* from the code | (a) leave it; (b) extend the guard to removals (a spec change) | **(b)**, cheap insurance. Stateful resources are `RETAIN` anyway, so a removal orphans rather than deletes, but an instance removal destroys the node |
| **FU-T22-2** | Crypto's token allowlist holds placeholder contracts with placeholder signatures. Who signs the real entries, and with what key? | (a) a KMS signing key, with entries signed by you at release; (b) entries reviewed in git, signature check off | **(a)**, to be designed with crypto's spec. Crypto must not run in production before it |

---

## 5. Merging the branch

All of this work is on `spec/service-specs-and-ai-framework`. Merging it into `main`:
- runs `ci.yml` on GitHub for the first time with all four services' suites;
- shows the manual **Run workflow** button for `infra.yml`;
- is the branch Flux and the image-push role follow.

1. Tell Claude *"prepare the merge"*. Claude:
   - removes this branch from `infra.yml`'s `push.branches` (it was there only to run the kind stages before the
     merge);
   - checks that CI is green.
2. GitHub → **Pull requests** → **New pull request** → base `main`, compare `spec/service-specs-and-ai-framework`
   → **Create pull request**.
3. Wait for the checks on the pull request. They include `ci` (each service's suite, about 10 to 25 minutes) and
   `infra`. If any fails, tell Claude; it fixes it on the branch.
4. **Merge pull request**, yours to press. Claude never merges.
5. Optional but recommended: **Settings** → **Branches** → a rule for `main` that requires the `ci` and `infra`
   checks to pass before merging.

---

## 6. Later: the official production account

When the official AWS account exists, repeat section 1 in it:
- root MFA;
- a budget (production also gets its own USD 300 budget from the ops stack, R38);
- Identity Center;
- a profile named **`themistra-prod`**.

Then:
1. **Task 11 again,** for prod.
2. **The Cloudflare token** again, under `/themistra/prod/cloudflare/api-token` with
   `--key-id alias/themistra-prod-platform` (the same token may be reused).
3. **The `ops@` forwarding inbox** for Email Routing. This is production's, because production owns the zone:

   ```
   ! aws ssm put-parameter --profile themistra-prod --region eu-west-1 --name /themistra/prod/cloudflare/ops-forward-to --type SecureString --key-id alias/themistra-prod-platform --value 'PASTE-INBOX-ADDRESS-HERE'
   ```

   Then `cf.py apply prod` sets the zone: TLS, HSTS, the rate and WAF rules, DMARC, Email Routing and the
   redirects. Cloudflare then emails that inbox a confirmation link; **click it once**.
4. **SES production access** (3.3) in that account.
5. **The Savings Plan (Q8):** after the first production month, once the instance choice has held.
