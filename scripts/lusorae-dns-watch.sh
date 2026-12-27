#!/bin/bash
set -euo pipefail
export LC_ALL=C
umask 077
base=/var/lib/lusorae-ops/dns-baseline.sha256
mode=${1:-check}
tmp=$(mktemp)
trap 'rm -f -- "$tmp"' EXIT
for query in 'lusorae.pt A' 'lusorae.pt AAAA' 'lusorae.pt CAA' 'lusorae.pt NS' 'lusorae.pt MX' 'lusorae.pt DS' 'lusorae.pt DNSKEY' 'www.lusorae.pt A' 'www.lusorae.pt CNAME' 'www.lusorae.pt CAA' '_dmarc.lusorae.pt TXT'; do
  read -r name type <<< "$query"
  if ! json=$(curl -fsS --max-time 8 --get --data-urlencode "name=$name" --data-urlencode "type=$type" https://dns.google/resolve); then echo "DNS_LOOKUP_FAILED $query" >&2; exit 2; fi
  if ! canonical=$(jq -ce 'if .Status == 0 then {status:.Status,ad:(.AD//false),answers:([.Answer[]? | {name,type,data}] | sort_by(.name,.type,.data))} else error("DNS response not NOERROR") end' <<< "$json"); then echo "DNS_INVALID_RESPONSE $query" >&2; exit 2; fi
  hash=$(printf '%s' "$canonical" | sha256sum | cut -d ' ' -f1)
  printf '%s %s\n' "$query" "$hash" >> "$tmp"
done
case "$mode" in
  init) if [[ -e "$base" ]]; then echo 'BASELINE_ALREADY_EXISTS' >&2; exit 2; fi; install -m 0600 "$tmp" "$base"; echo 'DNS_BASELINE_CREATED';;
  check) if [[ ! -r "$base" ]]; then echo 'BASELINE_MISSING' >&2; exit 2; fi; if cmp -s "$base" "$tmp"; then echo 'DNS_BASELINE_OK'; else echo 'DNS_DRIFT_REVIEW_REQUIRED' >&2; awk 'NR==FNR{old[$1 FS $2]=$3;next} old[$1 FS $2]!=$3{print $1,$2}' "$base" "$tmp" >&2; exit 1; fi;;
  *) echo 'Unknown mode' >&2; exit 2;;
esac
