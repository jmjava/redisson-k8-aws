# Redis standalone on EKS (AWS CDK v2 demo)

This repository contains a TypeScript AWS CDK v2 application that provisions shared VPC networking plus one Amazon EKS cluster per configured environment (`dev-01`, `dev-02`). Each cluster runs **Redis standalone** workloads (`cluster-enabled no`) behind an **internal Network Load Balancer** with a **static private IPv4 address**. **Route53 private A records** map Redisson-facing hostnames to that single IP so Java clients using Redisson `useSingleServer()` never resolve a multi-IP NLB DNS name.

## Load balancer implementation

This demo provisions `Service` objects of type `LoadBalancer` using the **AWS cloud provider integration included with Amazon EKS** (classic `service.beta.kubernetes.io/aws-load-balancer-*` annotations for an internal NLB with `ip` target type and static private IPv4 addresses). **The AWS Load Balancer Controller is not installed** here to keep IAM scope smaller; if your organization standardizes on that controller, see `docs/operations.md` for an upgrade path.

## Prerequisites

- AWS CLI configured
- AWS CDK v2 installed (`npm install -g aws-cdk`)
- `kubectl` installed
- `redis-cli` installed
- `dig` installed
- IAM permissions for VPC, EKS, EC2, IAM, ELB, Route53, CloudFormation
- VPN or Zscaler routing into the AWS VPC (as applicable)
- Confirmed source CIDRs from your network team for Redis clients (`allowedRedisClientCidrs` in `config/demo-config.yaml`)

## Install

```bash
cd redis-eks-demo
npm install
npm run build
```

## Bootstrap

```bash
npx cdk bootstrap aws://ACCOUNT_ID/us-east-1
```

Replace `ACCOUNT_ID` and region as needed. Set `aws.account` in `config/demo-config.yaml` or rely on `CDK_DEFAULT_ACCOUNT` / `CDK_DEFAULT_REGION` when the placeholder account is used.

## Deploy shared network

The `RedisDemoNetworkStack` stack creates the VPC and private hosted zone. It is deployed automatically when you use the helper scripts below, or you can deploy it first:

```bash
npx cdk deploy RedisDemoNetworkStack
```

## Deploy dev-01

```bash
npx cdk deploy Dev01EksRedisStack
```

Or use the helper script (deploys the network stack and the environment stack):

```bash
./scripts/deploy-dev-01.sh
```

## Deploy dev-02

```bash
npx cdk deploy Dev02EksRedisStack
```

Or:

```bash
./scripts/deploy-dev-02.sh
```

## Get outputs

```bash
aws cloudformation describe-stacks \
  --stack-name Dev01EksRedisStack \
  --query "Stacks[0].Outputs"
```

## Validate DNS

```bash
./scripts/validate-redisson-dns.sh redis-alpha.dev-01.redis-demo.internal
```

## Test Redis

Retrieve the Kubernetes `Secret` password (or use the deterministic demo password derived in `lib/config/environments.ts` if you did not override `authPassword` in YAML):

```bash
export REDIS_PASSWORD="replace-me"

./scripts/redis-cli-test.sh redis-alpha.dev-01.redis-demo.internal "$REDIS_PASSWORD"

./scripts/verify-redis-standalone.sh redis-alpha.dev-01.redis-demo.internal "$REDIS_PASSWORD"
```

## Destroy

```bash
npx cdk destroy Dev01EksRedisStack
npx cdk destroy Dev02EksRedisStack
```

When no environment stacks remain that use the shared VPC, destroy the network stack:

```bash
npx cdk destroy RedisDemoNetworkStack
```

PVCs, EBS volumes, load balancers, and DNS records may require cleanup depending on reclaim policies and deletion behavior.

## Repository layout

- `bin/app.ts` – CDK app entrypoint
- `config/demo-config.yaml` – demo configuration
- `lib/stacks/` – network and EKS stacks, manifest builder
- `lib/config/` – typed configuration
- `scripts/` – deploy, destroy, and validation helpers
- `docs/` – architecture, VPN, Redisson, and operations notes

## npm scripts

| Script | Description |
| --- | --- |
| `npm run build` | Compile TypeScript |
| `npm run synth` | Run `cdk synth` |
| `npm run deploy:dev-01` | Deploy `Dev01EksRedisStack` |
| `npm run deploy:dev-02` | Deploy `Dev02EksRedisStack` |
| `npm run destroy:dev-01` | Destroy `Dev01EksRedisStack` |
| `npm run destroy:dev-02` | Destroy `Dev02EksRedisStack` |
