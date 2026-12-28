cd /home/claude/pp
curl -s -m 2 -o /dev/null localhost:9099/ || (setsid npx firebase emulators:start --only auth --project demo-pp > /tmp/auth.log 2>&1 &)
curl -s -m 2 -o /dev/null localhost:9000/dump || (setsid node test/rtdb.js > /tmp/rtdb.log 2>&1 &)
curl -s -m 2 -o /dev/null localhost:8080/ || (cd testsite && setsid python3 -m http.server 8080 --bind 127.0.0.1 >/dev/null 2>&1 &)
sleep 14
