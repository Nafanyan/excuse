#!/bin/sh
# Integration tests against the local Supabase stack (`npx supabase start` first).
set -e
STATUS=$(npx supabase status -o json 2>/dev/null | sed -n '/^{/,$p')
key() { echo "$STATUS" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s)['$1']))"; }
SB_SERVICE=$(key SERVICE_ROLE_KEY) VITE_SUPABASE_ANON_KEY=$(key ANON_KEY) npx vitest run src/integration "$@"
