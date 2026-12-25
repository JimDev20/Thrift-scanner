#!/usr/bin/env bash
# Installs the APK next to the old 1.3 app, opens it with no network, updates it in place and opens it again.
set -euo pipefail
ID=io.github.jimdev20.thriftscan
OLD=https://raw.githubusercontent.com/JimDev20/Thrift-scanner/2524dd6/thriftscan.apk
mkdir -p shots
open_app() {
  adb logcat -c
  adb shell am start -W -n "$ID/app.ukayscout.scanner.MainActivity"
  for _ in $(seq 15); do
    sleep 3
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 && adb pull /sdcard/ui.xml "shots/$1.xml" >/dev/null 2>&1 || true
    if grep -qiE "$2" "shots/$1.xml" 2>/dev/null; then break; fi
  done
  adb exec-out screencap -p > "shots/$1.png"
  adb logcat -d > "shots/$1.log"
  adb shell pidof "$ID"
  ! grep -E "FATAL EXCEPTION" "shots/$1.log"
  grep -qiE "$2" "shots/$1.xml" || { echo "RESULT $1: the app screen did not appear"; exit 1; }
}
curl -fsSL --retry 6 --retry-all-errors --retry-delay 5 "$OLD" -o old.apk
adb install old.apk; echo "RESULT old 1.3 installed"
adb install thriftscan.apk; echo "RESULT new app installs beside the old one"
adb shell cmd connectivity airplane-mode enable || true
adb shell svc wifi disable; adb shell svc data disable; sleep 3
if adb shell ping -c1 -W2 8.8.8.8 >/dev/null 2>&1; then echo "RESULT still online"; exit 1; fi
open_app first-open-offline 'Know what you are holding'; echo "RESULT opens with no network"
# Finish the welcome, so the update can prove that saved data is kept.
for _ in $(seq 5); do
  adb shell input swipe 160 450 160 150 300; sleep 1
done
# Slow emulators sometimes kill the screen dump, so try again.
for i in $(seq 6); do
  if adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 && adb pull /sdcard/ui.xml shots/first-open-offline.xml >/dev/null; then break; fi
  [ "$i" -lt 6 ] || { echo "RESULT the screen could not be read"; exit 1; }
  sleep 4
done
read -r X Y < <(python3 - <<'PY'
import re
n=next(x for x in re.findall(r'<node[^>]*>',open('shots/first-open-offline.xml',encoding='utf8').read()) if '"Skip setup"' in x)
a,b,c,d=map(int,re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',n).groups()); print((a+c)//2,(b+d)//2)
PY
)
adb shell input tap "$X" "$Y"; sleep 5
adb install -r next.apk; echo "RESULT update installs over it"
adb shell dumpsys package "$ID" | grep versionCode=999999
open_app after-update-offline 'Open camera|Scan Tag'; echo "RESULT opens after the update and kept its data"
