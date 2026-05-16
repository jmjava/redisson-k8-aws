import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as eks from 'aws-cdk-lib/aws-eks';
import * as route53 from 'aws-cdk-lib/aws-route53';
import { KubectlV30Layer } from '@aws-cdk/lambda-layer-kubectl-v30';
import { Construct } from 'constructs';
import { redisDemoPassword } from '../config/environments';
import type { DemoConfig, EnvironmentConfig } from '../config/types';
import { validateRedisStaticIp } from '../util/ip-validation';
import {
  cfnOutputPrefix,
  redissonSafeDnsName,
  redisInternalNlbServiceName,
  redisOutputSegment,
  redisSecretName,
} from '../util/naming';
import * as manifests from './redis-manifest-builder';

export interface EksRedisStackProps extends cdk.StackProps {
  demoConfig: DemoConfig;
  environment: EnvironmentConfig;
  vpc: ec2.IVpc;
  privateHostedZone: route53.IPrivateHostedZone;
}

export class EksRedisStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: EksRedisStackProps) {
    super(scope, id, props);

    const { demoConfig, environment: env, vpc, privateHostedZone } = props;

    const kubectlLayer = new KubectlV30Layer(this, 'KubectlLayer');

    const cluster = new eks.Cluster(this, 'Cluster', {
      clusterName: env.name,
      version: eks.KubernetesVersion.of(env.kubernetesVersion),
      vpc,
      vpcSubnets: [{ subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS }],
      defaultCapacity: 0,
      kubectlLayer,
    });

    const ng = cluster.addNodegroupCapacity('ManagedNodeGroup', {
      minSize: env.minNodes,
      maxSize: env.maxNodes,
      desiredSize: env.desiredNodes,
      instanceTypes: env.nodeInstanceTypes.map((t) => new ec2.InstanceType(t)),
      capacityType: eks.CapacityType.ON_DEMAND,
      subnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
    });

    for (const cidr of demoConfig.network.allowedRedisClientCidrs) {
      for (const redis of env.redisInstances) {
        cluster.connections.allowFrom(
          ec2.Peer.ipv4(cidr),
          ec2.Port.tcp(redis.port),
          `Redis ${redis.name} from approved client CIDR`,
        );
      }
    }

    const fqdnBase = privateHostedZone.zoneName.endsWith('.')
      ? privateHostedZone.zoneName.slice(0, -1)
      : privateHostedZone.zoneName;

    const namespaceManifest: Record<string, unknown> = {
      apiVersion: 'v1',
      kind: 'Namespace',
      metadata: { name: 'redis-demo' },
    };

    const allManifests: Record<string, unknown>[] = [namespaceManifest];

    for (const redis of env.redisInstances) {
      const pwd = redisDemoPassword(env.name, redis);
      const subnetIndex = redis.nlbPrivateSubnetIndex ?? 0;
      const subnet = vpc.privateSubnets[subnetIndex];
      if (!subnet) {
        throw new Error(
          `Environment ${env.name} redis ${redis.name}: nlbPrivateSubnetIndex ${subnetIndex} is out of range.`,
        );
      }
      validateRedisStaticIp(vpc, subnet, redis);

      allManifests.push(manifests.buildRedisSecret(redis, pwd));
      allManifests.push(manifests.buildRedisConfigMap(redis));
      allManifests.push(manifests.buildRedisStatefulSet(redis));
      allManifests.push(manifests.buildRedisClusterIpService(redis));
      allManifests.push(manifests.buildRedisInternalNlbService(redis, subnet.subnetId));

      new route53.ARecord(this, `Redis${redis.name}ARecord`, {
        zone: privateHostedZone,
        recordName: `${redis.name}.${env.name}`,
        target: route53.RecordTarget.fromIpAddresses(redis.staticPrivateIp),
      });

      const prefix = cfnOutputPrefix(env);
      const ro = redisOutputSegment(redis);
      const redissonFqdn = redissonSafeDnsName(env, redis, fqdnBase);

      new cdk.CfnOutput(this, `${prefix}Redis${ro}RedissonDns`, {
        value: redissonFqdn,
        description: 'Redisson-safe DNS (A record to single static private IP)',
      });
      new cdk.CfnOutput(this, `${prefix}Redis${ro}StaticIp`, {
        value: redis.staticPrivateIp,
      });
      new cdk.CfnOutput(this, `${prefix}Redis${ro}DiagnosticNlbDns`, {
        value: `kubectl get svc ${redisInternalNlbServiceName(redis)} -n redis-demo -o jsonpath='{.status.loadBalancer.ingress[0].hostname}'`,
        description:
          'Command to read the internal NLB DNS name for diagnostics only (may resolve to multiple IPs; do not use with Redisson)',
      });
      new cdk.CfnOutput(this, `${prefix}Redis${ro}SecretName`, {
        value: redisSecretName(redis),
      });
    }

    const redisK8s = new eks.KubernetesManifest(this, 'RedisKubernetes', {
      cluster,
      manifest: allManifests,
      overwrite: true,
    });
    redisK8s.node.addDependency(ng);

    new cdk.CfnOutput(this, `${cfnOutputPrefix(env)}EnvironmentName`, { value: env.name });
    new cdk.CfnOutput(this, `${cfnOutputPrefix(env)}EksClusterName`, { value: cluster.clusterName });
    new cdk.CfnOutput(this, `${cfnOutputPrefix(env)}RedisNamespace`, { value: 'redis-demo' });
    new cdk.CfnOutput(this, `${cfnOutputPrefix(env)}RedisInstanceNames`, {
      value: env.redisInstances.map((r) => r.name).join(','),
    });
  }
}
