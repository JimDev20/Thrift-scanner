#!/usr/bin/env bash
# Installs the APK next to the old 1.3 app, opens it with no network, updates it in place and opens it again.
set -euo pipefail
ID=io.github.jimdev20.thriftscan
OLD=https://raw.githubusercontent.com/JimDev20/Thrift-scanner/2524dd6/thriftscan.apk
PREV=https://raw.githubusercontent.com/JimDev20/Thrift-scanner/0091101/thriftscan.apk
mkdir -p shots
# When a step fails, save what the phone was doing.
report() {
  local code=$?
  if [ "$code" -ne 0 ]; then
    adb exec-out screencap -p > shots/failure.png || true
    adb logcat -d > shots/failure.log || true
    echo "RESULT failed; app process: $(adb shell pidof "$ID" || echo none)"
    adb shell cat /proc/meminfo | head -3 || true
    grep -iE "lowmemorykiller|FATAL EXCEPTION|ANR in|has died" shots/failure.log | tail -15 || true
  fi
}
trap report EXIT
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
curl -fsSL --retry 6 --retry-all-errors --retry-delay 5 "$PREV" -o prev.apk
adb install prev.apk; echo "RESULT 1.4 installs beside 1.3"
adb install -r thriftscan.apk; echo "RESULT this version installs over 1.4"
adb shell cmd connectivity airplane-mode enable || true
adb shell svc wifi disable; adb shell svc data disable; sleep 3
if adb shell ping -c1 -W2 8.8.8.8 >/dev/null 2>&1; then echo "RESULT still online"; exit 1; fi
open_app first-open-offline 'Know what you are holding'; echo "RESULT opens with no network"
# Finish the welcome, so the update can prove that saved data is kept.
dump() {
  for _ in $(seq 6); do
    if adb shell uiautomator dump /sdcard/ui.xml 2>&1 | tee -a shots/dump.txt | grep -q dumped; then adb pull /sdcard/ui.xml shots/first-open-offline.xml >/dev/null; return 0; fi
    sleep 4
  done
  echo "RESULT the screen could not be read"; return 1
}
# On a short screen the button can start below the edge.
if ! grep -oE '"Skip setup"[^>]*' shots/first-open-offline.xml | grep -qE 'bounds="\[[0-9]+,[0-9]+\]\[[0-9]+,([0-5][0-9]{2}|6[0-2][0-9])\]"'; then
  for _ in $(seq 5); do adb shell input swipe 160 450 160 150 300; sleep 1; done
  dump
fi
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
