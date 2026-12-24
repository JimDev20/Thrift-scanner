P=app.ukayscout.scanner
echo "RESULT clean install: $(adb install new.apk 2>&1 | tail -1)"
adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 12
echo "RESULT running: $(adb shell pidof $P)"
echo "RESULT crashes: $(adb logcat -d | grep -c 'FATAL EXCEPTION')"
adb uninstall $P
echo "RESULT old version: $(adb install old.apk 2>&1 | tail -1)"
echo "RESULT new over old: $(adb install -r new.apk 2>&1 | tail -1)"
exit 0
