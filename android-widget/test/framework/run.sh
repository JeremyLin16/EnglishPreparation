#!/usr/bin/env bash
# Runs the widget app in real Android 15 framework code on the JVM (Robolectric, no emulator).
#   FlowTest    sync, widget, alarms, notifications, links into the web app
#   RenderTest  a picture of every widget size and of the settings page, light and dark
#
# Needs an APK from ../../build.sh, JDK 21, maven, git, aapt, android-framework-res, and on the first run access to
# Maven Central and GitHub. androidx.test:monitor normally comes from Google's Maven repository; here it is compiled
# from source, and stub/ has the few annotations it asks for.
#
# Usage: ANDROID_ALL=/path/android-all.jar ./run.sh <app.apk> [work directory]     pictures: <work directory>/shots
set -euo pipefail
export LC_ALL=C.UTF-8                                        # the tests contain Chinese
HERE=$(cd "$(dirname "$0")" && pwd); APP=$HERE/../..
ANDROID_ALL=$(realpath "${ANDROID_ALL:?set ANDROID_ALL to the android-all jar}")
APK=$(realpath "${1:?which APK?}"); WORK=${2:-$(mktemp -d)}; mkdir -p "$WORK"; cd "$WORK"
MONITOR=d32bb14109c3a7dcff24166dbdbe5c13acd0825e            # a commit of github.com/android/android-test
quiet() { grep -v "^Note\|Picked up" || true; }

[ -d lib ] || { echo "libraries"; mvn -q -f "$HERE/pom.xml" dependency:copy-dependencies -DoutputDirectory="$WORK/lib"; }
LIBS=$(ls lib/*.jar | grep -v android-all | tr '\n' ':')

if [ ! -d monitor ]; then
  echo "androidx.test monitor"
  git init -q src; git -C src remote add origin https://github.com/android/android-test.git
  git -C src sparse-checkout set runner/monitor/java
  git -C src fetch -q --depth 1 --filter=blob:none origin $MONITOR; git -C src checkout -q FETCH_HEAD
  mkdir monitor.tmp
  javac -nowarn -proc:none -encoding UTF-8 -cp "$ANDROID_ALL:$LIBS" -d monitor.tmp $(find "$HERE/stub" src/runner/monitor/java -name '*.java' |
    grep -v "/hidden/\|/MonitoringInstrumentation.java\|/FileTestStorage.java\|/DefaultInterceptingActivityFactory.java\|/InstrumentationConnection.java\|/PlatformTestStorageRegistry.java") 2>&1 | quiet
  mv monitor.tmp monitor
fi

echo "compile"
rm -rf gen classes shots; mkdir -p gen classes shots deps config/com/android/tools
aapt package -f -m -J gen -M "$APP/AndroidManifest.xml" -S "$APP/res" -I "${FRAMEWORK_RES:-/usr/share/android-framework-res/framework-res.apk}" \
  --min-sdk-version 26 --target-sdk-version 35
javac -nowarn -proc:none -encoding UTF-8 -cp "monitor:$ANDROID_ALL:$LIBS" -d classes $(find "$APP/src" "$HERE/app" gen -name '*.java') 2>&1 | quiet
cp lib/android-all-instrumented-*.jar deps/
cat > config/com/android/tools/test_config.properties <<END
android_merged_manifest=$(realpath "$APP/AndroidManifest.xml")
android_resource_apk=$APK
android_custom_package=app.englishdaily.companion
END

java -Dshots=shots -Drobolectric.offline=true -Drobolectric.dependency.dir="$WORK/deps" -cp "classes:config:monitor:$LIBS:$ANDROID_ALL" \
  org.junit.runner.JUnitCore app.englishdaily.companion.FlowTest app.englishdaily.companion.RenderTest 2>&1 | quiet
echo "pictures in $WORK/shots"
