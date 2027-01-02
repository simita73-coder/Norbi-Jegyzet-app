"""A `npx cap add android` által létrehozott Android-projekt kiegészítése (Norbi-Jegyzet):
- engedélyek: minden fájl kezelése (Norbi/Jegyzet mappa), értesítések, pontos időzítés, rezgés;
- megosztás-fogadás: szöveg/link, egy vagy több kép;
- a saját natív plugin (JgPlugin) és a MainActivity bemásolása;
- állandó aláírókulcs (így az új verzió a régire ráfrissíthető, az adatok megmaradnak).
A GitHub Actions futtatja, a projekt gyökeréből: python3 scripts/patch_android.py
"""
import json
import pathlib
import shutil
import sys

cfg = json.loads(pathlib.Path("capacitor.config.json").read_text(encoding="utf-8"))
app_id = cfg["appId"]
root = pathlib.Path("android")
if not root.is_dir():
    sys.exit("Nincs android mappa: előbb futtasd az `npx cap add android` parancsot.")

manifest = root / "app/src/main/AndroidManifest.xml"
text = manifest.read_text(encoding="utf-8")

perms = [
    "android.permission.MANAGE_EXTERNAL_STORAGE",
    "android.permission.READ_EXTERNAL_STORAGE",
    "android.permission.WRITE_EXTERNAL_STORAGE",
    "android.permission.POST_NOTIFICATIONS",
    "android.permission.SCHEDULE_EXACT_ALARM",
    "android.permission.USE_EXACT_ALARM",
    "android.permission.RECEIVE_BOOT_COMPLETED",
    "android.permission.VIBRATE",
    "android.permission.WAKE_LOCK",
    "android.permission.FOREGROUND_SERVICE",
    "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
    "android.permission.FOREGROUND_SERVICE_DATA_SYNC",
    "android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS",
]
add = "".join(f'    <uses-permission android:name="{p}" />\n' for p in perms if f'"{p}"' not in text)
if add:
    if "<application" not in text:
        sys.exit("A manifestben nincs <application> elem.")
    text = text.replace("<application", add + "    <application", 1)

share_filters = """            <intent-filter>
                <action android:name="android.intent.action.SEND" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="text/plain" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.SEND" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="*/*" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.SEND_MULTIPLE" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="*/*" />
            </intent-filter>
"""
if "android.intent.action.SEND" not in text:
    marker = "</activity>"
    if marker not in text:
        sys.exit("A manifestben nincs </activity>.")
    text = text.replace(marker, share_filters + "        " + marker, 1)

# Megosztáskor ne nyíljon új példány: a futó app kapja meg (handleOnNewIntent)
if 'android:launchMode="singleTask"' not in text:
    text = text.replace('android:name=".MainActivity"', 'android:name=".MainActivity"\n            android:launchMode="singleTask"', 1)

# Hangos emlékeztető: ébresztés-fogadó (újraindítás után is) és lejátszó szolgáltatás
voice = """        <receiver android:name=".VoiceReceiver" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            </intent-filter>
        </receiver>
        <service android:name=".VoiceService" android:exported="false" android:foregroundServiceType="mediaPlayback" />
"""
if ".VoiceReceiver" not in text:
    if "</application>" not in text:
        sys.exit("A manifestben nincs </application>.")
    text = text.replace("</application>", voice + "    </application>", 1)

# AI-letöltés a háttérben (v7.0)
if ".AiService" not in text:
    text = text.replace("</application>", '        <service android:name=".AiService" android:exported="false" android:foregroundServiceType="dataSync" />\n    </application>', 1)

manifest.write_text(text, encoding="utf-8")
print("Manifest rendben.")

# Mappás oldalak: a fájlok külső appal való megnyitásához a FileProvider-nek látnia kell a külső tárhelyet
paths = root / "app/src/main/res/xml/file_paths.xml"
if paths.is_file():
    px = paths.read_text(encoding="utf-8")
    if "<external-path" not in px:
        px = px.replace("</paths>", '    <external-path name="kulso_tarhely" path="." />\n</paths>', 1)
        paths.write_text(px, encoding="utf-8")
else:
    paths.parent.mkdir(parents=True, exist_ok=True)
    paths.write_text('<?xml version="1.0" encoding="utf-8"?>\n<paths xmlns:android="http://schemas.android.com/apk/res/android">\n'
                     '    <external-path name="kulso_tarhely" path="." />\n    <cache-path name="gyorsitotar" path="." />\n</paths>\n', encoding="utf-8")
print("FileProvider útvonalak rendben.")

pkg_dir = root / "app/src/main/java" / pathlib.Path(*app_id.split("."))
pkg_dir.mkdir(parents=True, exist_ok=True)
for name in ("JgPlugin.java", "MainActivity.java", "VoiceAlarm.java", "VoiceReceiver.java", "VoiceService.java", "AiService.java", "AiWebView.java"):
    src = pathlib.Path("android-extra") / name
    (pkg_dir / name).write_text(src.read_text(encoding="utf-8").replace("__PACKAGE__", app_id), encoding="utf-8")
    print("Bemásolva:", pkg_dir / name)

# A háttérben is dolgozó weboldal-rész (v7.3): ugyanaz az elrendezés, mint a Capacitoré, csak az AiWebView nézettel
layout = root / "app/src/main/res/layout/capacitor_bridge_layout_main.xml"
layout.parent.mkdir(parents=True, exist_ok=True)
layout.write_text(f"""<?xml version="1.0" encoding="utf-8"?>
<androidx.coordinatorlayout.widget.CoordinatorLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent">

    <{app_id}.AiWebView
        android:id="@+id/webview"
        android:layout_width="fill_parent"
        android:layout_height="fill_parent" />

</androidx.coordinatorlayout.widget.CoordinatorLayout>
""", encoding="utf-8")
print("Háttérben is dolgozó nézet rendben.")

shutil.copyfile("android-extra/debug.keystore", root / "app/debug.keystore")
gradle = root / "app/build.gradle"
g = gradle.read_text(encoding="utf-8")
if "debug.keystore" not in g:
    g += """

// Állandó debug aláírás (a patch_android.py adta hozzá)
android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
}
"""
    gradle.write_text(g, encoding="utf-8")
print("Aláírókulcs beállítva.")
