#!/bin/zsh
set -e
cd -- "${0:A:h}"
export GEMINI_API_KEY="$(security find-generic-password -s 'AdPilot Gemini' -w)"
export GEMINI_FREE_TIER_CONFIRMED=yes
exec node server.cjs
