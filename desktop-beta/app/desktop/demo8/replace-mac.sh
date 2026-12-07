#!/bin/sh
set -eu
pid=$1
dest=$2
stage=$3
version=$4
nonce=$5
[ "$(dirname "$stage")" = "$(dirname "$dest")" ] || exit 2
case "$(basename "$stage")" in .aum-update-??????) ;; *) exit 2;; esac
[ "$(cat "$stage/expected")" = "$version:$nonce" ] || exit 2
tries=0
while kill -0 "$pid" 2>/dev/null; do
  tries=$((tries+1))
  [ "$tries" -le 60 ] || exit 1
  sleep 1
done
if ! /bin/mv "$dest" "$stage/previous.app"; then /usr/bin/open "$dest"; exit 1; fi
if /bin/mv "$stage/next.app" "$dest"; then
  # Launch our own child so a failed startup cannot kill another instance.
  "$dest/Contents/MacOS/Electron" "--aum-upgrade=$(basename "$stage"):$nonce" >"$stage/startup.log" 2>&1 &
  child=$!
  tries=0
  while kill -0 "$child" 2>/dev/null && [ "$tries" -lt 90 ]; do
    if [ -f "$stage/ready" ] && [ "$(cat "$stage/ready")" = "$version:$nonce:$child" ]; then
      /bin/rm -rf "$stage"
      exit 0
    fi
    tries=$((tries+1)); sleep 1
  done
  if kill -0 "$child" 2>/dev/null; then
    kill -TERM "$child" 2>/dev/null || :
    tries=0
    while kill -0 "$child" 2>/dev/null && [ "$tries" -lt 5 ]; do tries=$((tries+1)); sleep 1; done
    kill -KILL "$child" 2>/dev/null || :
  fi
  wait "$child" 2>/dev/null || :
  /bin/mv "$dest" "$stage/failed.app"
fi
/bin/mv "$stage/previous.app" "$dest"
/usr/bin/open "$dest"
exit 1
