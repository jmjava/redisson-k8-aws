import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'yaml';
import type { DemoConfig, RedisInstanceConfig } from './types';

export function loadDemoConfig(configPath: string = path.join(process.cwd(), 'config', 'demo-config.yaml')): DemoConfig {
  const raw = fs.readFileSync(configPath, 'utf8');
  const parsed = yaml.parse(raw) as DemoConfig;
  if (!parsed?.aws || !parsed?.network || !Array.isArray(parsed?.environments)) {
    throw new Error(`Invalid demo config structure in ${configPath}`);
  }
  for (const env of parsed.environments) {
    for (const redis of env.redisInstances) {
      if (redis.nlbPrivateSubnetIndex === undefined) {
        redis.nlbPrivateSubnetIndex = 0;
      }
    }
  }
  return parsed;
}

export function getEnvironmentByName(config: DemoConfig, name: string) {
  const env = config.environments.find((e) => e.name === name);
  if (!env) {
    throw new Error(`Unknown environment "${name}" in demo-config.yaml`);
  }
  return env;
}

export function redisDemoPassword(envName: string, instance: RedisInstanceConfig): string {
  if (instance.authPassword) {
    return instance.authPassword;
  }
  // Deterministic demo password (not a production secret pattern).
  return `demo-${envName}-${instance.name}-auth`;
}
