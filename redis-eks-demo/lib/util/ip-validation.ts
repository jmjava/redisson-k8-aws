import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import type { RedisInstanceConfig } from '../config/types';

function ipv4ToInt(ip: string): number {
  const octets = ip.split('.').map((o) => Number(o));
  if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    throw new Error(`Invalid IPv4 address: ${ip}`);
  }
  return ((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0;
}

function cidrToRange(cidr: string): { base: number; broadcast: number } {
  const [addr, prefixStr] = cidr.split('/');
  const prefix = Number(prefixStr);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
    throw new Error(`Invalid CIDR prefix: ${cidr}`);
  }
  const base = ipv4ToInt(addr);
  const hostBits = 32 - prefix;
  const size = hostBits === 32 ? 0xffffffff : (1 << hostBits) - 1;
  const mask = ~size >>> 0;
  const networkBase = base & mask;
  const broadcast = networkBase | size;
  return { base: networkBase >>> 0, broadcast: broadcast >>> 0 };
}

export function assertIpv4InCidr(ip: string, cidr: string, context: string): void {
  const ipInt = ipv4ToInt(ip);
  const { base, broadcast } = cidrToRange(cidr);
  if (ipInt < base || ipInt > broadcast) {
    throw new Error(`${context}: IPv4 ${ip} is not inside ${cidr}`);
  }
}

export function validateRedisStaticIp(vpc: ec2.IVpc, subnet: ec2.ISubnet, redis: RedisInstanceConfig): void {
  const vpcCidr = vpc.vpcCidrBlock;
  if (cdk.Token.isUnresolved(vpcCidr)) {
    return;
  }
  assertIpv4InCidr(redis.staticPrivateIp, vpcCidr, `Redis ${redis.name} static private IP must be inside VPC CIDR`);

  const subnetCidr = subnet.ipv4CidrBlock;
  if (cdk.Token.isUnresolved(subnetCidr)) {
    return;
  }
  assertIpv4InCidr(redis.staticPrivateIp, subnetCidr, `Redis ${redis.name} static private IP must be inside NLB subnet CIDR`);
}
