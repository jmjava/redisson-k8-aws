# Architecture

Each EKS cluster represents one **environment** (`dev-01`, `dev-02`). Every **Redis instance** is a **standalone** Redis server (`cluster-enabled no`) with a single StatefulSet replica. Instances are independent: there is **no Redis Cluster**, **no Sentinel**, and **no replication topology**.

Java applications should use **Redisson single-server mode** (`config.useSingleServer()`). Redisson must connect using a **hostname that resolves to exactly one private IPv4 address**. The raw **internal NLB DNS name** may resolve to multiple addresses and must be used **only for diagnostics**, never as the Redisson endpoint.

Traffic flow:

```text
Developer Desktop
  │
  │ VPN / Zscaler
  ▼
Private DNS: redis-alpha.dev-01.redis-demo.internal
  │
  │ resolves to exactly one private IP
  ▼
Internal Redis access endpoint (internal NLB with static private IP)
  │
  ▼
Kubernetes Service
  │
  ▼
Redis StatefulSet replica 1
  │
  ▼
Redis server with cluster-enabled no
```

For this demo:

- **Redisson-safe DNS** is a Route53 private **A** record pointing at the configured static private IP.
- **Diagnostic NLB DNS** can be read from `kubectl` for the `*-internal-nlb` Service; it may resolve to multiple IPs and must not be passed to Redisson in single-server mode.

## Stacks

- `RedisDemoNetworkStack` – VPC (public and private subnets, NAT), Route53 private zone `redis-demo.internal`.
- `Dev01EksRedisStack` / `Dev02EksRedisStack` – EKS cluster named exactly `dev-01` or `dev-02`, managed node group, `redis-demo` namespace, Redis manifests, internal NLB Services, and per-instance private DNS records.

## Final rule

```text
Redis server: standalone
Redis config: cluster-enabled no
Redisson mode: useSingleServer()
Redisson DNS: exactly one private IP
NLB DNS: diagnostics only
```

The Redisson-safe endpoint must be:

```text
one DNS name -> one private IP -> one Redis standalone server
```
