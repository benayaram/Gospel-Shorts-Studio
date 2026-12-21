#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [ ! -d android ]; then
  temp=$(mktemp -d)
  flutter create --no-pub --platforms=android --org com.holyword --project-name holy_word "$temp/studio"
  cp -R "$temp/studio/android" .
  python3 - <<'PY'
from pathlib import Path
manifest = Path('android/app/src/main/AndroidManifest.xml')
text = manifest.read_text().replace('<application', '<uses-permission android:name="android.permission.INTERNET"/>\n    <application android:allowBackup="false"').replace('android:label="holy_word"', 'android:label="Holy Word"')
manifest.write_text(text)
build = Path('android/app/build.gradle.kts')
build.write_text(build.read_text().replace('minSdk = flutter.minSdkVersion', 'minSdk = maxOf(24, flutter.minSdkVersion)'))
PY
fi
flutter pub get
