echo "RESULT old version: $(adb install old.apk 2>&1 | tr '\n' ' ')"
echo "RESULT new over old: $(adb install -r new.apk 2>&1 | tr '\n' ' ')"
adb uninstall app.ukayscout.scanner
echo "RESULT new after uninstall: $(adb install new.apk 2>&1 | tr '\n' ' ')"
exit 0
