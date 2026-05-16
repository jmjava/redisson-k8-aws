# Operations

## EKS access

```bash
aws eks update-kubeconfig --name dev-01 --region us-east-1
```

Replace the cluster name and region for `dev-02` or other regions.

## Kubernetes resources

```bash
kubectl get ns

kubectl -n redis-demo get pods

kubectl -n redis-demo get statefulsets

kubectl -n redis-demo get svc

kubectl -n redis-demo describe svc redis-alpha-internal-nlb

kubectl -n redis-demo logs statefulset/redis-alpha

kubectl -n redis-demo exec -it statefulset/redis-alpha -- redis-cli -a "$REDIS_PASSWORD" INFO cluster
```

## NLB DNS (diagnostics only)

```bash
kubectl -n redis-demo get svc redis-alpha-internal-nlb -o wide
kubectl -n redis-demo get svc redis-alpha-internal-nlb -o jsonpath='{.status.loadBalancer.ingress[0].hostname}{"\n"}'
```

Use this hostname only for human or network testing. **Redisson** must use the Route53 **A** record that resolves to a single IP.

## Optional diagnostic CNAME

If you want a `redis-alpha-nlb.dev-01.redis-demo.internal` CNAME to the NLB hostname, create it manually after the Service receives an address:

```bash
NLB_HOST="$(kubectl -n redis-demo get svc redis-alpha-internal-nlb -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')"
echo "$NLB_HOST"
```

Then add a Route53 **CNAME** in the same private zone (for example using the AWS console or CLI). Do **not** use this name in Redisson.

## Route53 validation

```bash
aws route53 list-resource-record-sets --hosted-zone-id Z1234567890ABC --query "ResourceRecordSets[?Name=='redis-alpha.dev-01.redis-demo.internal.']"
```

Replace the hosted zone ID with the output from `RedisDemoNetworkStack` (`PrivateHostedZoneId`).

## Redis standalone checks

```bash
redis-cli -h redis-alpha.dev-01.redis-demo.internal -p 6379 -a "$REDIS_PASSWORD" INFO cluster
redis-cli -h redis-alpha.dev-01.redis-demo.internal -p 6379 -a "$REDIS_PASSWORD" CLUSTER INFO
```

## Redis AUTH

Passwords are stored in Kubernetes `Secret` objects named `<redis-name>-auth` with key `redis-password`. To rotate a demo password:

1. Update the `Secret` in the cluster (for example `kubectl apply` a new `Secret` or use `kubectl create secret generic --dry-run=client -o yaml | kubectl apply -f -`).
2. Restart the StatefulSet pods so Redis reloads `--requirepass`:

```bash
kubectl -n redis-demo rollout restart statefulset/redis-alpha
```

If you prefer AWS Secrets Manager, replace the static `Secret` manifest with your own operator or sync mechanism (out of scope for this demo).

## EBS volume cleanup

Persistent volumes from StatefulSets may remain after `cdk destroy` depending on reclaim policies. List volumes:

```bash
kubectl -n redis-demo get pvc
```

In the AWS console or CLI, delete orphaned **EBS** volumes if you no longer need the data.

## Orphaned load balancers

If a `LoadBalancer` Service is deleted out of band or a stack fails mid-delete, check **EC2 → Load Balancers** for unattached internal NLBs tagged with your cluster name and remove them if appropriate.

## AWS Load Balancer Controller (optional upgrade)

This demo uses the **built-in EKS cloud provider** annotations on `Service` objects. To move to the **AWS Load Balancer Controller**, install the controller chart with the correct IAM policy and service account, then consider adding `spec.loadBalancerClass: service.k8s.aws/nlb` and migrating annotations per the upstream documentation.
