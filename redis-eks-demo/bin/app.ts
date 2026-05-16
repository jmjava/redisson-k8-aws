#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import * as path from 'path';
import { loadDemoConfig } from '../lib/config/environments';
import { EksRedisStack } from '../lib/stacks/eks-redis-stack';
import { NetworkStack } from '../lib/stacks/network-stack';
import { eksStackId } from '../lib/util/naming';

const app = new cdk.App();

const configPath = path.join(__dirname, '..', 'config', 'demo-config.yaml');
const demoConfig = loadDemoConfig(configPath);

function resolveAwsAccount(): string | undefined {
  const fromFile = demoConfig.aws.account?.trim();
  if (!fromFile || fromFile === 'REPLACE_WITH_ACCOUNT_ID') {
    return process.env.CDK_DEFAULT_ACCOUNT;
  }
  return fromFile;
}

function resolveAwsRegion(): string {
  const fromFile = demoConfig.aws.region?.trim();
  if (fromFile) {
    return fromFile;
  }
  return process.env.CDK_DEFAULT_REGION ?? 'us-east-1';
}

const env: cdk.Environment = {
  account: resolveAwsAccount(),
  region: resolveAwsRegion(),
};

const network = new NetworkStack(app, 'RedisDemoNetworkStack', {
  env,
  demoConfig,
});

for (const environment of demoConfig.environments) {
  const stack = new EksRedisStack(app, eksStackId(environment), {
    env,
    demoConfig,
    environment,
    vpc: network.vpc,
    privateHostedZone: network.privateHostedZone,
  });
  stack.addDependency(network);
}
