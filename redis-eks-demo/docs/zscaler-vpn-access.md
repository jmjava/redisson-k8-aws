# Zscaler / VPN Access

## Required network facts

Ask the network team:

- Does the desktop reach AWS through Zscaler Private Access, traditional VPN, or both?
- What source IP or CIDR does AWS see for client connections?
- Are those CIDRs private connector subnets, NAT subnets, or VPN client pools?
- Can Zscaler route TCP 6379 directly to an internal AWS endpoint?
- Does DNS resolution for `redis-demo.internal` work from the desktop?
- Is split tunneling enabled or disabled?
- Are there firewall rules blocking TCP 6379?

## Required AWS setup

- Redis access endpoints must remain **private** (internal NLB only).
- Security groups for worker nodes must allow **TCP on each Redis instance port** only from the CIDRs listed in `network.allowedRedisClientCidrs` in `config/demo-config.yaml`. Do **not** use `0.0.0.0/0` for Redis ingress.
- Network ACLs and route tables must allow return traffic.
- Private DNS for `redis-demo.internal` must resolve on the desktop path (see DNS options below).

## DNS options

One of the following must be configured so developer machines can resolve private records:

- Route53 Resolver inbound endpoints and conditional forwarding from on-premises DNS
- Corporate DNS conditional forwarding to Route53 Resolver
- Zscaler Private Access app segment for the Redis DNS names
- Another internal DNS path that forwards `redis-demo.internal` to Route53

## Test commands

```bash
nslookup redis-alpha.dev-01.redis-demo.internal
dig +short redis-alpha.dev-01.redis-demo.internal
nc -vz redis-alpha.dev-01.redis-demo.internal 6379
redis-cli -h redis-alpha.dev-01.redis-demo.internal -p 6379 -a "$REDIS_PASSWORD" PING
```
