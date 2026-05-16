#!/usr/bin/env bash
set -euo pipefail

HOST="${1:?Usage: ./redis-cli-test.sh <host> <password>}"
PASSWORD="${2:?Usage: ./redis-cli-test.sh <host> <password>}"

echo "Testing Redis PING..."
redis-cli -h "$HOST" -p 6379 -a "$PASSWORD" PING

echo "Checking Redis cluster info..."
redis-cli -h "$HOST" -p 6379 -a "$PASSWORD" INFO cluster
