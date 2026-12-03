#!/bin/sh
# rebuild and (re)start the static server on :8173
cd "$(dirname "$0")/.." && npx vite build >/tmp/build.log 2>&1 || { tail -20 /tmp/build.log; exit 1; }
pkill -f "http.server 8173" 2>/dev/null
setsid nohup python3 -m http.server 8173 --directory dist >/tmp/http.log 2>&1 &
sleep 1
