#!/usr/bin/env bash
# Builds the English Daily widget APK without Gradle or the Android SDK manager.
#
# Needs (Ubuntu 24.04):  sudo apt-get install aapt apksigner zipalign dalvik-exchange android-framework-res openjdk-21-jdk-headless
# and the Android 15 framework classes from Maven Central (used only to compile against):
#   https://repo.maven.apache.org/maven2/org/robolectric/android-all/15-robolectric-12650502/android-all-15-robolectric-12650502.jar
#
# Usage: ANDROID_ALL=/path/android-all.jar ./build.sh [out.apk]
# Signing key: $KEYSTORE (default ~/.android/english-daily.jks, created if missing). Keep it private and reuse it,
# otherwise phones cannot install an update over an older build (uninstall the old one first in that case).
set -euo pipefail
cd "$(dirname "$0")"
ANDROID_ALL=${ANDROID_ALL:?set ANDROID_ALL to the android-all jar}
FRAMEWORK_RES=${FRAMEWORK_RES:-/usr/share/android-framework-res/framework-res.apk}
KEYSTORE=${KEYSTORE:-$HOME/.android/english-daily.jks}
KS_PASS=${KS_PASS:-englishdaily}
OUT=${1:-build/english-daily-widget.apk}

rm -rf build/gen build/classes build/dex build/*.apk
mkdir -p build/gen build/classes build/dex "$(dirname "$OUT")"

echo "1/6 resources"
aapt package -f -m -J build/gen -M AndroidManifest.xml -S res -I "$FRAMEWORK_RES" \
  --min-sdk-version 26 --target-sdk-version 35 -0 arsc -F build/unaligned.apk

echo "2/6 javac"
javac -nowarn -encoding UTF-8 --release 8 -cp "$ANDROID_ALL" -d build/classes \
  $(find src build/gen -name '*.java')

echo "3/6 dex"
dalvik-exchange --dex --min-sdk-version=26 --output=build/dex/classes.dex build/classes

echo "4/6 package"
(cd build/dex && aapt add ../unaligned.apk classes.dex >/dev/null)

echo "5/6 align"
zipalign -p -f 4 build/unaligned.apk build/aligned.apk

echo "6/6 sign"
if [ ! -f "$KEYSTORE" ]; then
  mkdir -p "$(dirname "$KEYSTORE")"
  keytool -genkeypair -keystore "$KEYSTORE" -storepass "$KS_PASS" -keypass "$KS_PASS" -alias englishdaily \
    -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=English Daily" >/dev/null 2>&1
fi
apksigner sign --ks "$KEYSTORE" --ks-pass "pass:$KS_PASS" --ks-key-alias englishdaily --out "$OUT" build/aligned.apk
apksigner verify "$OUT"
rm -f "$OUT.idsig"
echo "built $OUT ($(du -k "$OUT" | cut -f1) KB)"
