#!/usr/bin/env bash
set -euo pipefail

HOST="${1:?Usage: ./scripts/validate-redisson-dns.sh <redis-hostname>}"

echo "Resolving $HOST..."

IPS="$(dig +short "$HOST" | grep -E '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$' || true)"
COUNT="$(echo "$IPS" | sed '/^$/d' | wc -l | tr -d ' ')"

echo "$IPS"

if [ "$COUNT" != "1" ]; then
  echo "ERROR: $HOST must resolve to exactly one IPv4 address for Redisson single-server mode."
  echo "Found $COUNT addresses."
  exit 1
fi

echo "OK: $HOST resolves to exactly one IP."
