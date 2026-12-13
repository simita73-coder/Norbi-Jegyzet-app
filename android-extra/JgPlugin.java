package __PACKAGE__;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteStatement;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.Settings;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.webkit.MimeTypeMap;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.security.KeyStore;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Norbi-Jegyzet natív része:
 *  - SQLite a telefon tárhelyén (Norbi/Jegyzet/jegyzet.db, "minden fájl kezelése" engedéllyel),
 *  - fájlok: base64 írás/olvasás (képek), másolás, listázás, törlés (csak a Norbi/Jegyzet mappán belül),
 *  - webcím megnyitása a böngészőben,
 *  - "Megosztás" fogadása: szöveg/link és kép(ek),
 *  - Android Keystore: a zárt oldalak adatkulcsának be- és kicsomagolása a telefon biztonsági chipjével
 *    (a kulcs a chipből nem másolható ki; egy lemásolt adatbázis e nélkül nem fejthető vissza).
 */
@CapacitorPlugin(name = "JgNative")
public class JgPlugin extends Plugin {

    private static final String KS_ALIAS = "norbi_jegyzet_adatkulcs";
    private static final String APP_DIR = "Norbi/Jegyzet";

    private SQLiteDatabase db = null;

    private String pendingText = null;
    private String pendingSubject = null;
    private final List<String> pendingFiles = new ArrayList<>();

    private static String msg(Exception e) {
        return e.getMessage() == null ? e.toString() : e.getMessage();
    }

    private boolean granted() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            return Environment.isExternalStorageManager();
        }
        return true;
    }

    private File appDir() {
        return new File(Environment.getExternalStorageDirectory(), APP_DIR);
    }

    /** Csak a Norbi/Jegyzet mappán belüli fájlokat engedjük írni/törölni. */
    private boolean insideAppDir(File f) {
        try {
            String root = appDir().getCanonicalPath() + File.separator;
            return f.getCanonicalPath().startsWith(root);
        } catch (Exception e) {
            return false;
        }
    }

    // ------------------------------------------------------------------ megosztás fogadása

    @Override
    public void load() {
        readShareIntent(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (readShareIntent(intent)) {
            notifyListeners("shared", takePending());
        }
    }

    private boolean readShareIntent(Intent intent) {
        if (intent == null) {
            return false;
        }
        String action = intent.getAction();
        if (!Intent.ACTION_SEND.equals(action) && !Intent.ACTION_SEND_MULTIPLE.equals(action)) {
            return false;
        }
        String text = intent.getStringExtra(Intent.EXTRA_TEXT);
        String subject = intent.getStringExtra(Intent.EXTRA_SUBJECT);
        List<Uri> uris = new ArrayList<>();
        try {
            if (Intent.ACTION_SEND_MULTIPLE.equals(action)) {
                ArrayList<Uri> list = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
                if (list != null) {
                    uris.addAll(list);
                }
            } else {
                Uri u = intent.getParcelableExtra(Intent.EXTRA_STREAM);
                if (u != null) {
                    uris.add(u);
                }
            }
        } catch (Exception ignored) {
            // nem végzetes
        }
        intent.setAction(Intent.ACTION_MAIN);   // ne dolgozzuk fel kétszer
        pendingFiles.clear();
        int i = 0;
        for (Uri u : uris) {
            String p = copyShared(u, i++);
            if (p != null) {
                pendingFiles.add(p);
            }
        }
        boolean hasText = text != null && !text.trim().isEmpty();
        if (!hasText && pendingFiles.isEmpty()) {
            return false;
        }
        pendingText = hasText ? text : "";
        pendingSubject = subject;
        return true;
    }

    /** A megosztott tartalom (content://) bemásolása az app gyorsítótárába; az útvonallal tér vissza. */
    private String copyShared(Uri uri, int idx) {
        try {
            String mime = getContext().getContentResolver().getType(uri);
            String ext = mime == null ? null : MimeTypeMap.getSingleton().getExtensionFromMimeType(mime);
            if (ext == null) {
                ext = "jpg";
            }
            File dir = new File(getContext().getCacheDir(), "megosztas");
            if (!dir.isDirectory()) {
                dir.mkdirs();
            }
            File out = new File(dir, "megosztott_" + System.currentTimeMillis() + "_" + idx + "." + ext);
            try (InputStream in = getContext().getContentResolver().openInputStream(uri);
                 OutputStream os = new FileOutputStream(out)) {
                if (in == null) {
                    return null;
                }
                byte[] buf = new byte[1 << 16];
                int n;
                while ((n = in.read(buf)) > 0) {
                    os.write(buf, 0, n);
                }
            }
            return out.getAbsolutePath();
        } catch (Exception e) {
            return null;
        }
    }

    private JSObject takePending() {
        JSObject r = new JSObject();
        r.put("text", pendingText == null ? "" : pendingText);
        r.put("subject", pendingSubject == null ? "" : pendingSubject);
        JSArray files = new JSArray();
        for (String p : pendingFiles) {
            files.put(p);
        }
        r.put("files", files);
        pendingText = null;
        pendingSubject = null;
        pendingFiles.clear();
        return r;
    }

    @PluginMethod
    public void getShared(PluginCall call) {
        call.resolve(takePending());
    }

    // ------------------------------------------------------------------ engedély, útvonalak

    @PluginMethod
    public void info(PluginCall call) {
        JSObject r = new JSObject();
        r.put("root", Environment.getExternalStorageDirectory().getAbsolutePath());
        r.put("sdk", Build.VERSION.SDK_INT);
        r.put("granted", granted());
        call.resolve(r);
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        try {
            String pkg = getContext().getPackageName();
            Intent intent;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                intent = new Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION, Uri.parse("package:" + pkg));
            } else {
                intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg));
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject(msg(e));
        }
    }

    /** Az app saját beállításai (akkumulátor, értesítések, automatikus indítás ellenőrzéséhez). */
    @PluginMethod
    public void openAppDetails(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.parse("package:" + getContext().getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject(msg(e));
        }
    }

    @PluginMethod
    public void checkPath(PluginCall call) {
        File f = new File(call.getString("path", ""));
        JSObject r = new JSObject();
        r.put("exists", f.exists());
        r.put("isFile", f.isFile());
        r.put("isDir", f.isDirectory());
        r.put("size", f.isFile() ? f.length() : 0);
        call.resolve(r);
    }

    @PluginMethod
    public void mkdirs(PluginCall call) {
        File d = new File(call.getString("path", ""));
        if (!insideAppDir(new File(d, "x"))) {
            call.reject("Csak a Norbi/Jegyzet mappán belül");
            return;
        }
        if (!d.isDirectory() && !d.mkdirs()) {
            call.reject("A mappa nem hozható létre: " + d.getPath());
            return;
        }
        call.resolve();
    }

    // ------------------------------------------------------------------ SQLite

    @PluginMethod
    public void openDb(PluginCall call) {
        try {
            String path = call.getString("path", "");
            File f = new File(path);
            File parent = f.getParentFile();
            if (parent != null && !parent.isDirectory() && !parent.mkdirs()) {
                call.reject("A mappa nem hozható létre: " + parent.getPath());
                return;
            }
            boolean created = !f.isFile();
            closeDbQuietly();
            db = SQLiteDatabase.openDatabase(path, null,
                    SQLiteDatabase.OPEN_READWRITE | SQLiteDatabase.CREATE_IF_NECESSARY | SQLiteDatabase.NO_LOCALIZED_COLLATORS);
            try {
                Cursor c = db.rawQuery("PRAGMA journal_mode=DELETE", null);
                c.moveToFirst();
                c.close();
            } catch (Exception ignored) {
                // nem végzetes
            }
            JSObject r = new JSObject();
            r.put("path", path);
            r.put("size", f.length());
            r.put("created", created);
            call.resolve(r);
        } catch (Exception e) {
            closeDbQuietly();
            call.reject("Az adatbázis nem nyitható meg: " + msg(e));
        }
    }

    @PluginMethod
    public void closeDb(PluginCall call) {
        closeDbQuietly();
        call.resolve();
    }

    private void closeDbQuietly() {
        try {
            if (db != null) {
                db.close();
            }
        } catch (Exception ignored) {
            // nincs mit tenni
        }
        db = null;
    }

    private boolean ready(PluginCall call) {
        if (db == null) {
            call.reject("Az adatbázis nincs megnyitva");
            return false;
        }
        return true;
    }

    private String[] textArgs(JSONArray params) throws Exception {
        if (params == null) {
            return new String[0];
        }
        String[] out = new String[params.length()];
        for (int i = 0; i < out.length; i++) {
            Object o = params.get(i);
            out[i] = (o == null || o == JSONObject.NULL) ? null : String.valueOf(o);
        }
        return out;
    }

    private void bindAll(SQLiteStatement st, JSONArray params) throws Exception {
        if (params == null) {
            return;
        }
        for (int i = 0; i < params.length(); i++) {
            Object o = params.get(i);
            int idx = i + 1;
            if (o == null || o == JSONObject.NULL) {
                st.bindNull(idx);
            } else if (o instanceof Boolean) {
                st.bindLong(idx, ((Boolean) o) ? 1 : 0);
            } else if (o instanceof Integer || o instanceof Long) {
                st.bindLong(idx, ((Number) o).longValue());
            } else if (o instanceof Number) {
                double d = ((Number) o).doubleValue();
                if (d == Math.rint(d) && Math.abs(d) < 9.0e15) {
                    st.bindLong(idx, (long) d);
                } else {
                    st.bindDouble(idx, d);
                }
            } else {
                st.bindString(idx, String.valueOf(o));
            }
        }
    }

    /** SELECT. Válasz: {rows:[[...]]}. */
    @PluginMethod
    public void query(PluginCall call) {
        if (!ready(call)) {
            return;
        }
        Cursor c = null;
        try {
            c = db.rawQuery(call.getString("sql"), textArgs(call.getArray("params")));
            int n = c.getColumnCount();
            JSArray rows = new JSArray();
            while (c.moveToNext()) {
                JSArray row = new JSArray();
                for (int i = 0; i < n; i++) {
                    switch (c.getType(i)) {
                        case Cursor.FIELD_TYPE_INTEGER:
                            row.put(c.getLong(i));
                            break;
                        case Cursor.FIELD_TYPE_FLOAT:
                            try {
                                row.put(c.getDouble(i));
                            } catch (Exception e) {
                                row.put(JSONObject.NULL);
                            }
                            break;
                        case Cursor.FIELD_TYPE_STRING:
                            row.put(c.getString(i));
                            break;
                        default:
                            row.put(JSONObject.NULL);
                    }
                }
                rows.put(row);
            }
            JSObject r = new JSObject();
            r.put("rows", rows);
            call.resolve(r);
        } catch (Exception e) {
            call.reject(msg(e));
        } finally {
            if (c != null) {
                c.close();
            }
        }
    }

    private static long execOne(SQLiteStatement st, String sql) {
        String u = sql.trim().toUpperCase(Locale.ROOT);
        if (u.startsWith("INSERT")) {
            return st.executeInsert();
        }
        if (u.startsWith("UPDATE") || u.startsWith("DELETE") || u.startsWith("REPLACE")) {
            return st.executeUpdateDelete();
        }
        st.execute();
        return 0;
    }

    /** INSERT / UPDATE / DELETE. Válasz: INSERT-nél {id}, egyébként {changes}. */
    @PluginMethod
    public void run(PluginCall call) {
        if (!ready(call)) {
            return;
        }
        SQLiteStatement st = null;
        try {
            String sql = call.getString("sql");
            st = db.compileStatement(sql);
            bindAll(st, call.getArray("params"));
            long v = execOne(st, sql);
            JSObject r = new JSObject();
            if (sql.trim().toUpperCase(Locale.ROOT).startsWith("INSERT")) {
                r.put("id", v);
            } else {
                r.put("changes", v);
            }
            call.resolve(r);
        } catch (Exception e) {
            call.reject(msg(e));
        } finally {
            if (st != null) {
                st.close();
            }
        }
    }

    /** Több utasítás egy tranzakcióban: ops=[{sql, params}]. */
    @PluginMethod
    public void batch(PluginCall call) {
        if (!ready(call)) {
            return;
        }
        try {
            JSArray ops = call.getArray("ops");
            JSArray results = new JSArray();
            db.beginTransaction();
            try {
                if (ops != null) {
                    for (int i = 0; i < ops.length(); i++) {
                        JSONObject op = ops.getJSONObject(i);
                        String sql = op.getString("sql");
                        SQLiteStatement st = db.compileStatement(sql);
                        try {
                            bindAll(st, op.optJSONArray("params"));
                            results.put(execOne(st, sql));
                        } finally {
                            st.close();
                        }
                    }
                }
                db.setTransactionSuccessful();
            } finally {
                db.endTransaction();
            }
            JSObject r = new JSObject();
            r.put("results", results);
            call.resolve(r);
        } catch (Exception e) {
            call.reject(msg(e));
        }
    }

    @PluginMethod
    public void exec(PluginCall call) {
        if (!ready(call)) {
            return;
        }
        try {
            db.execSQL(call.getString("sql"));
            call.resolve();
        } catch (Exception e) {
            call.reject(msg(e));
        }
    }

    // ------------------------------------------------------------------ fájlok

    /** Bináris fájl írása base64-ből (csak a Norbi/Jegyzet mappán belül; ideiglenes névvel, majd átnevezéssel). */
    @PluginMethod
    public void writeBase64(PluginCall call) {
        File tmp = null;
        try {
            File f = new File(call.getString("path", ""));
            if (!insideAppDir(f)) {
                call.reject("Csak a Norbi/Jegyzet mappán belül írható");
                return;
            }
            File parent = f.getParentFile();
            if (parent != null && !parent.isDirectory() && !parent.mkdirs()) {
                call.reject("A mappa nem hozható létre: " + parent.getPath());
                return;
            }
            byte[] data = Base64.decode(call.getString("data", ""), Base64.DEFAULT);
            tmp = new File(f.getPath() + ".tmp");
            try (FileOutputStream os = new FileOutputStream(tmp)) {
                os.write(data);
                os.getFD().sync();
            }
            if (f.exists() && !f.delete()) {
                tmp.delete();
                call.reject("A régi fájl nem írható felül: " + f.getPath());
                return;
            }
            if (!tmp.renameTo(f)) {
                tmp.delete();
                call.reject("A fájl nem menthető: " + f.getPath());
                return;
            }
            JSObject r = new JSObject();
            r.put("size", f.length());
            call.resolve(r);
        } catch (Exception e) {
            if (tmp != null && tmp.exists()) {
                tmp.delete();
            }
            call.reject(msg(e));
        }
    }

    /** Bináris fájl olvasása base64-ként (képek, a megosztott fájlok a gyorsítótárból). */
    @PluginMethod
    public void readBase64(PluginCall call) {
        try {
            File f = new File(call.getString("path", ""));
            if (!f.isFile()) {
                call.reject("A fájl nem található: " + f.getPath());
                return;
            }
            byte[] buf = new byte[(int) f.length()];
            try (FileInputStream in = new FileInputStream(f)) {
                int off = 0;
                while (off < buf.length) {
                    int n = in.read(buf, off, buf.length - off);
                    if (n < 0) {
                        break;
                    }
                    off += n;
                }
            }
            JSObject r = new JSObject();
            r.put("data", Base64.encodeToString(buf, Base64.NO_WRAP));
            call.resolve(r);
        } catch (Exception e) {
            call.reject(msg(e));
        }
    }

    /** Fájl másolása (biztonsági mentés, visszaállítás); a célt felülírja, ha overwrite=true. */
    @PluginMethod
    public void copyFile(PluginCall call) {
        File tmp = null;
        try {
            File src = new File(call.getString("src", ""));
            File dst = new File(call.getString("dst", ""));
            boolean overwrite = Boolean.TRUE.equals(call.getBoolean("overwrite", false));
            if (!src.isFile()) {
                call.reject("A másolandó fájl nem található: " + src.getPath());
                return;
            }
            if (!insideAppDir(dst)) {
                call.reject("Csak a Norbi/Jegyzet mappán belülre másolható");
                return;
            }
            if (dst.exists() && !overwrite) {
                call.reject("A célfájl már létezik: " + dst.getPath());
                return;
            }
            File parent = dst.getParentFile();
            if (parent != null && !parent.isDirectory() && !parent.mkdirs()) {
                call.reject("A mappa nem hozható létre: " + parent.getPath());
                return;
            }
            tmp = new File(dst.getPath() + ".tmp");
            try (FileInputStream in = new FileInputStream(src); FileOutputStream out = new FileOutputStream(tmp)) {
                byte[] buf = new byte[1 << 16];
                int n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                }
                out.getFD().sync();
            }
            if (tmp.length() != src.length()) {
                tmp.delete();
                call.reject("A másolás nem sikerült (méreteltérés)");
                return;
            }
            if (dst.exists() && !dst.delete()) {
                tmp.delete();
                call.reject("A célfájl nem írható felül: " + dst.getPath());
                return;
            }
            if (!tmp.renameTo(dst)) {
                tmp.delete();
                call.reject("A másolás nem sikerült: " + dst.getPath());
                return;
            }
            JSObject r = new JSObject();
            r.put("size", dst.length());
            call.resolve(r);
        } catch (Exception e) {
            if (tmp != null && tmp.exists()) {
                tmp.delete();
            }
            call.reject(msg(e));
        }
    }

    @PluginMethod
    public void listFiles(PluginCall call) {
        try {
            File dir = new File(call.getString("dir", ""));
            JSArray names = new JSArray();
            File[] list = dir.isDirectory() ? dir.listFiles() : null;
            if (list != null) {
                for (File f : list) {
                    if (f.isFile()) {
                        JSObject o = new JSObject();
                        o.put("name", f.getName());
                        o.put("size", f.length());
                        o.put("mtime", f.lastModified());
                        names.put(o);
                    }
                }
            }
            JSObject r = new JSObject();
            r.put("files", names);
            call.resolve(r);
        } catch (Exception e) {
            call.reject(msg(e));
        }
    }

    /** Törlés: csak a Norbi/Jegyzet mappán belül, vagy a saját gyorsítótárban (megosztott fájlok). */
    @PluginMethod
    public void deleteFile(PluginCall call) {
        try {
            File f = new File(call.getString("path", ""));
            boolean inCache = f.getCanonicalPath().startsWith(getContext().getCacheDir().getCanonicalPath() + File.separator);
            if (!insideAppDir(f) && !inCache) {
                call.reject("Csak a Norbi/Jegyzet mappán belül törölhető");
                return;
            }
            if (f.isFile() && !f.delete()) {
                call.reject("A fájl nem törölhető: " + f.getPath());
                return;
            }
            call.resolve();
        } catch (Exception e) {
            call.reject(msg(e));
        }
    }

    @PluginMethod
    public void openUrl(PluginCall call) {
        try {
            String url = call.getString("url", "").trim();
            String low = url.toLowerCase(Locale.ROOT);
            if (!(low.startsWith("http://") || low.startsWith("https://"))) {
                call.reject("Csak http/https cím nyitható meg: " + url);
                return;
            }
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("Nincs böngésző, amely megnyitná a címet");
        } catch (Exception e) {
            call.reject(msg(e));
        }
    }

    // ------------------------------------------------------------------ Hangos emlékeztető (VoiceAlarm / VoiceService)

    /** Bejegyzés hangos időpontjai: id, times (ms tömb), path (a Hangok mappában), title. */
    @PluginMethod
    public void voiceSchedule(PluginCall call) {
        try {
            Integer id = call.getInt("id");
            JSArray ts = call.getArray("times");
            String path = call.getString("path", "");
            if (id == null || ts == null || !VoiceAlarm.allowedPath(path)) {
                call.reject("Hibás adat vagy nem létező hangfájl: " + path);
                return;
            }
            long[] times = new long[ts.length()];
            for (int i = 0; i < times.length; i++) {
                times[i] = ts.getLong(i);
            }
            VoiceAlarm.schedule(getContext(), id, times, path, call.getString("title", ""));
            call.resolve();
        } catch (Exception e) {
            call.reject(msg(e));
        }
    }

    @PluginMethod
    public void voiceCancel(PluginCall call) {
        Integer id = call.getInt("id");
        if (id != null) {
            VoiceAlarm.cancel(getContext(), id);
        }
        call.resolve();
    }

    @PluginMethod
    public void voiceCancelAll(PluginCall call) {
        VoiceAlarm.cancelAll(getContext());
        call.resolve();
    }

    /** A most szóló felvétel leállítása (pl. kipipáláskor). */
    @PluginMethod
    public void voiceStop(PluginCall call) {
        try {
            getContext().stopService(new Intent(getContext(), VoiceService.class));
        } catch (Exception e) {
            // nem futott
        }
        call.resolve();
    }

    /** A hangos bejegyzések szöveges értesítésének csatornája (csengőhang nélkül). */
    @PluginMethod
    public void voiceChannel(PluginCall call) {
        try {
            VoiceAlarm.ensureQuietChannel(getContext());
            JSObject r = new JSObject();
            r.put("id", VoiceAlarm.QUIET_CHANNEL);
            call.resolve(r);
        } catch (Exception e) {
            call.reject(msg(e));
        }
    }

    // ------------------------------------------------------------------ Android Keystore (biztonsági chip)

    private SecretKey ksKey(boolean create) throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.containsAlias(KS_ALIAS)) {
            KeyStore.Entry e = ks.getEntry(KS_ALIAS, null);
            if (e instanceof KeyStore.SecretKeyEntry) {
                return ((KeyStore.SecretKeyEntry) e).getSecretKey();
            }
        }
        if (!create) {
            return null;
        }
        KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        kg.init(new KeyGenParameterSpec.Builder(KS_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build());
        return kg.generateKey();
    }

    /** Adat becsomagolása a chip kulcsával. Bemenet: data (base64). Válasz: data (base64: 12 bájt IV + titkos szöveg). */
    @PluginMethod
    public void ksWrap(PluginCall call) {
        try {
            byte[] plain = Base64.decode(call.getString("data", ""), Base64.DEFAULT);
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, ksKey(true));
            byte[] iv = c.getIV();
            byte[] ct = c.doFinal(plain);
            byte[] out = new byte[iv.length + ct.length];
            System.arraycopy(iv, 0, out, 0, iv.length);
            System.arraycopy(ct, 0, out, iv.length, ct.length);
            JSObject r = new JSObject();
            r.put("data", Base64.encodeToString(out, Base64.NO_WRAP));
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Biztonsági chip hiba: " + msg(e));
        }
    }

    @PluginMethod
    public void ksUnwrap(PluginCall call) {
        try {
            SecretKey key = ksKey(false);
            if (key == null) {
                call.reject("NINCS_KULCS");
                return;
            }
            byte[] in = Base64.decode(call.getString("data", ""), Base64.DEFAULT);
            if (in.length < 13) {
                call.reject("Hibás adat");
                return;
            }
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, in, 0, 12));
            byte[] plain = c.doFinal(in, 12, in.length - 12);
            JSObject r = new JSObject();
            r.put("data", Base64.encodeToString(plain, Base64.NO_WRAP));
            call.resolve(r);
        } catch (Exception e) {
            call.reject("NEM_NYITHATO: " + msg(e));
        }
    }
}
