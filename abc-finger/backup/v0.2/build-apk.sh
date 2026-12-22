#!/bin/bash
# Builds the app page and ABC-Finger.apk. Needs the Android SDK in /opt/android-sdk (or ANDROID_HOME).
set -e
cd "$(dirname "$0")"
export ANDROID_HOME="${ANDROID_HOME:-/opt/android-sdk}"
python3 build.py
echo "sdk.dir=$ANDROID_HOME" > android/local.properties
(cd android && gradle --no-daemon -q assembleDebug)
cp android/app/build/outputs/apk/debug/app-debug.apk ABC-Finger.apk
echo "Built $(pwd)/ABC-Finger.apk"
