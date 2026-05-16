import type { RedisInstanceConfig } from '../config/types';
import { redisConfigMapName, redisInternalNlbServiceName, redisSecretName } from '../util/naming';

const REDIS_LABELS = (instance: RedisInstanceConfig) => ({
  'app.kubernetes.io/name': 'redis',
  'app.kubernetes.io/instance': instance.name,
  'app.kubernetes.io/component': 'standalone',
  'app.kubernetes.io/part-of': 'redis-eks-demo',
  'redis.io/mode': 'standalone',
});

export function buildRedisSecret(
  instance: RedisInstanceConfig,
  password: string,
): Record<string, unknown> {
  return {
    apiVersion: 'v1',
    kind: 'Secret',
    metadata: {
      name: redisSecretName(instance),
      namespace: 'redis-demo',
      labels: REDIS_LABELS(instance),
    },
    type: 'Opaque',
    stringData: {
      'redis-password': password,
    },
  };
}

export function buildRedisConfigMap(instance: RedisInstanceConfig): Record<string, unknown> {
  const port = instance.port;
  const conf = [
    `port ${port}`,
    'bind 0.0.0.0',
    'protected-mode yes',
    'appendonly yes',
    'cluster-enabled no',
    'dir /data',
    '',
  ].join('\n');

  return {
    apiVersion: 'v1',
    kind: 'ConfigMap',
    metadata: {
      name: redisConfigMapName(instance),
      namespace: 'redis-demo',
      labels: REDIS_LABELS(instance),
    },
    data: {
      'redis.conf': conf,
    },
  };
}

export function buildRedisStatefulSet(instance: RedisInstanceConfig): Record<string, unknown> {
  const labels = REDIS_LABELS(instance);
  return {
    apiVersion: 'apps/v1',
    kind: 'StatefulSet',
    metadata: {
      name: instance.name,
      namespace: 'redis-demo',
      labels,
    },
    spec: {
      serviceName: instance.name,
      replicas: 1,
      selector: {
        matchLabels: {
          'app.kubernetes.io/name': 'redis',
          'app.kubernetes.io/instance': instance.name,
        },
      },
      template: {
        metadata: { labels },
        spec: {
          containers: [
            {
              name: 'redis',
              image: 'redis:7.4',
              imagePullPolicy: 'IfNotPresent',
              ports: [{ name: 'redis', containerPort: instance.port }],
              env: [
                {
                  name: 'REDIS_PASSWORD',
                  valueFrom: {
                    secretKeyRef: {
                      name: redisSecretName(instance),
                      key: 'redis-password',
                    },
                  },
                },
              ],
              command: ['sh', '-c', 'redis-server /usr/local/etc/redis/redis.conf --requirepass "$REDIS_PASSWORD"'],
              resources: {
                requests: {
                  memory: instance.memoryRequest,
                  cpu: instance.cpuRequest,
                },
                limits: {
                  memory: instance.memoryLimit,
                  cpu: instance.cpuLimit,
                },
              },
              volumeMounts: [
                { name: 'redis-config', mountPath: '/usr/local/etc/redis' },
                { name: 'data', mountPath: '/data' },
              ],
            },
          ],
          volumes: [
            {
              name: 'redis-config',
              configMap: { name: redisConfigMapName(instance) },
            },
          ],
        },
      },
      volumeClaimTemplates: [
        {
          metadata: { name: 'data' },
          spec: {
            accessModes: ['ReadWriteOnce'],
            resources: {
              requests: {
                storage: `${instance.storageGi}Gi`,
              },
            },
          },
        },
      ],
    },
  };
}

export function buildRedisClusterIpService(instance: RedisInstanceConfig): Record<string, unknown> {
  return {
    apiVersion: 'v1',
    kind: 'Service',
    metadata: {
      name: instance.name,
      namespace: 'redis-demo',
      labels: REDIS_LABELS(instance),
    },
    spec: {
      type: 'ClusterIP',
      selector: {
        'app.kubernetes.io/name': 'redis',
        'app.kubernetes.io/instance': instance.name,
      },
      ports: [
        {
          name: 'redis',
          protocol: 'TCP',
          port: instance.port,
          targetPort: 'redis',
        },
      ],
    },
  };
}

export function buildRedisInternalNlbService(instance: RedisInstanceConfig, subnetId: string): Record<string, unknown> {
  return {
    apiVersion: 'v1',
    kind: 'Service',
    metadata: {
      name: redisInternalNlbServiceName(instance),
      namespace: 'redis-demo',
      labels: REDIS_LABELS(instance),
      annotations: {
        'service.beta.kubernetes.io/aws-load-balancer-scheme': 'internal',
        'service.beta.kubernetes.io/aws-load-balancer-nlb-target-type': 'ip',
        'service.beta.kubernetes.io/aws-load-balancer-type': 'external',
        'service.beta.kubernetes.io/aws-load-balancer-private-ipv4-addresses': instance.staticPrivateIp,
        'service.beta.kubernetes.io/aws-load-balancer-subnets': subnetId,
      },
    },
    spec: {
      type: 'LoadBalancer',
      selector: {
        'app.kubernetes.io/name': 'redis',
        'app.kubernetes.io/instance': instance.name,
      },
      ports: [
        {
          name: 'redis',
          protocol: 'TCP',
          port: instance.port,
          targetPort: 'redis',
        },
      ],
    },
  };
}
