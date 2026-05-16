export interface DemoConfig {
  aws: AwsConfig;
  network: NetworkConfig;
  environments: EnvironmentConfig[];
}

export interface AwsConfig {
  account: string;
  region: string;
}

export interface NetworkConfig {
  vpcCidr: string;
  privateHostedZoneName: string;
  allowedRedisClientCidrs: string[];
}

export interface EnvironmentConfig {
  name: string;
  kubernetesVersion: string;
  nodeInstanceTypes: string[];
  desiredNodes: number;
  minNodes: number;
  maxNodes: number;
  redisInstances: RedisInstanceConfig[];
}

export interface RedisInstanceConfig {
  name: string;
  port: number;
  staticPrivateIp: string;
  /** Which VPC private subnet (by index) hosts the internal NLB static IP. */
  nlbPrivateSubnetIndex?: number;
  storageGi: number;
  memoryRequest: string;
  memoryLimit: string;
  cpuRequest: string;
  cpuLimit: string;
  /** Optional explicit demo password; if omitted a deterministic demo password is derived. */
  authPassword?: string;
}
