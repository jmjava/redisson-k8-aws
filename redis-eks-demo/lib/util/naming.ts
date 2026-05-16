import type { EnvironmentConfig, RedisInstanceConfig } from '../config/types';

/** PascalCase stack id segment, e.g. dev-01 -> Dev01 */
export function environmentToPascalSegment(env: EnvironmentConfig): string {
  return env.name
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
    .join('');
}

export function eksStackId(env: EnvironmentConfig): string {
  return `${environmentToPascalSegment(env)}EksRedisStack`;
}

export function redissonSafeDnsName(env: EnvironmentConfig, redis: RedisInstanceConfig, zoneName: string): string {
  return `${redis.name}.${env.name}.${zoneName}`;
}

export function diagnosticNlbDnsName(env: EnvironmentConfig, redis: RedisInstanceConfig, zoneName: string): string {
  return `${redis.name}-nlb.${env.name}.${zoneName}`;
}

export function redisSecretName(redis: RedisInstanceConfig): string {
  return `${redis.name}-auth`;
}

export function redisConfigMapName(redis: RedisInstanceConfig): string {
  return `${redis.name}-config`;
}

export function redisInternalNlbServiceName(redis: RedisInstanceConfig): string {
  return `${redis.name}-internal-nlb`;
}

export function cfnOutputPrefix(env: EnvironmentConfig): string {
  return environmentToPascalSegment(env);
}

export function redisPascalName(redis: RedisInstanceConfig): string {
  return redis.name
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
    .join('');
}

/** CloudFormation output segment: `redis-alpha` -> `Alpha` (for `Dev01RedisAlpha...`). */
export function redisOutputSegment(redis: RedisInstanceConfig): string {
  const n = redis.name.toLowerCase();
  if (n.startsWith('redis-')) {
    const tail = redis.name.slice('redis-'.length);
    return tail
      .split(/[^a-zA-Z0-9]+/)
      .filter(Boolean)
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
      .join('');
  }
  return redisPascalName(redis);
}
