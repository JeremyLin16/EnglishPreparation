#!/usr/bin/env bash
# Runs the JVM logic tests and the static Android checks. Needs ANDROID_ALL (see ../build.sh).
set -euo pipefail
cd "$(dirname "$0")"
ANDROID_ALL=${ANDROID_ALL:?set ANDROID_ALL to the android-all jar}
OUT=$(mktemp -d)
javac -nowarn -encoding UTF-8 --release 8 -cp "$ANDROID_ALL" -d "$OUT" ../src/app/englishdaily/companion/Core.java CoreTest.java
java -cp "$OUT:$ANDROID_ALL" app.englishdaily.companion.CoreTest
python3 check_android.py
rm -rf "$OUT"
