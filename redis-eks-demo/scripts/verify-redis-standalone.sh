#!/usr/bin/env bash
set -euo pipefail

HOST="${1:?Usage: ./verify-redis-standalone.sh <host> <password>}"
PASSWORD="${2:?Usage: ./verify-redis-standalone.sh <host> <password>}"

echo "Testing PING..."
redis-cli -h "$HOST" -p 6379 -a "$PASSWORD" PING | grep PONG

echo "Checking INFO cluster..."
INFO_OUTPUT="$(redis-cli -h "$HOST" -p 6379 -a "$PASSWORD" INFO cluster)"

echo "$INFO_OUTPUT"

echo "$INFO_OUTPUT" | grep "cluster_enabled:0"

echo "Checking that CLUSTER INFO fails..."
set +e
CLUSTER_OUTPUT="$(redis-cli -h "$HOST" -p 6379 -a "$PASSWORD" CLUSTER INFO 2>&1)"
set -e

echo "$CLUSTER_OUTPUT"

echo "$CLUSTER_OUTPUT" | grep -i "cluster support disabled"

echo "OK: Redis is standalone and cluster mode is disabled."
