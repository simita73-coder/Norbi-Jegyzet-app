package __PACKAGE__;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;

/**
 * Hangos emlékeztető: a bejegyzés időpontjaiban (ugyanakkor, mint az értesítés) elindítja a hozzá tartozó
 * hangfelvételt a VoiceService-szel – akkor is, ha az app be van zárva.
 * Az időpontok a SharedPreferences-ben is megmaradnak, így a telefon újraindítása után visszaállíthatók.
 */
public final class VoiceAlarm {

    static final String ACTION_FIRE = "hu.norbi.jegyzet.VOICE_FIRE";
    /** A szöveges értesítés csatornája azoknál a bejegyzéseknél, amelyekhez hang tartozik (itt nincs csengőhang). */
    static final String QUIET_CHANNEL = "jegyzet_hangos";
    private static final String PREFS = "jg_voice";
    private static final int SLOTS = 50;
    private static final String HANG_DIR = "Norbi/Jegyzet/Hangok";

    private VoiceAlarm() {
    }

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** Csak a Norbi/Jegyzet/Hangok mappán belüli fájl játszható le. */
    static boolean allowedPath(String path) {
        try {
            File base = new File(Environment.getExternalStorageDirectory(), HANG_DIR).getCanonicalFile();
            File f = new File(path).getCanonicalFile();
            return f.getPath().startsWith(base.getPath() + File.separator) && f.isFile();
        } catch (Exception e) {
            return false;
        }
    }

    private static PendingIntent pending(Context ctx, int id, int k, int flags) {
        Intent i = new Intent(ctx, VoiceReceiver.class);
        i.setAction(ACTION_FIRE);
        i.setData(Uri.parse("jgvoice://item/" + id + "/" + k));
        i.putExtra("id", id);
        return PendingIntent.getBroadcast(ctx, id * SLOTS + k, i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void setAlarm(Context ctx, AlarmManager am, int id, int k, long at) {
        PendingIntent pi = pending(ctx, id, k, PendingIntent.FLAG_UPDATE_CURRENT);
        if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        } else {
            am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        }
    }

    /** Egy bejegyzés hangos időpontjainak beütemezése (a régieket előbb törli). */
    static void schedule(Context ctx, int id, long[] times, String path, String title) throws Exception {
        cancel(ctx, id);
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        JSONArray ta = new JSONArray();
        long now = System.currentTimeMillis();
        int k = 0;
        for (long t : times) {
            if (k >= SLOTS) {
                break;
            }
            if (t <= now) {
                continue;
            }
            setAlarm(ctx, am, id, k, t);
            ta.put(t);
            k++;
        }
        if (k == 0) {
            return;
        }
        JSONObject o = new JSONObject();
        o.put("path", path);
        o.put("title", title);
        o.put("times", ta);
        prefs(ctx).edit().putString(String.valueOf(id), o.toString()).apply();
    }

    /** Egy bejegyzés hangos időpontjainak törlése. */
    static void cancel(Context ctx, int id) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        for (int k = 0; k < SLOTS; k++) {
            PendingIntent pi = pending(ctx, id, k, PendingIntent.FLAG_NO_CREATE);
            if (pi != null) {
                am.cancel(pi);
                pi.cancel();
            }
        }
        prefs(ctx).edit().remove(String.valueOf(id)).apply();
    }

    /** Minden hangos időpont törlése. */
    static void cancelAll(Context ctx) {
        List<String> ids = new ArrayList<>(prefs(ctx).getAll().keySet());
        for (String s : ids) {
            try {
                cancel(ctx, Integer.parseInt(s));
            } catch (NumberFormatException e) {
                prefs(ctx).edit().remove(s).apply();
            }
        }
    }

    /** A telefon újraindítása / az app frissítése után: a még jövőbeli időpontok visszaállítása. */
    static void restore(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        long now = System.currentTimeMillis();
        Iterator<String> it = new ArrayList<>(prefs(ctx).getAll().keySet()).iterator();
        while (it.hasNext()) {
            String key = it.next();
            try {
                int id = Integer.parseInt(key);
                JSONArray ta = new JSONObject(prefs(ctx).getString(key, "{}")).optJSONArray("times");
                if (ta == null) {
                    continue;
                }
                for (int k = 0; k < ta.length() && k < SLOTS; k++) {
                    long t = ta.optLong(k, 0);
                    if (t > now) {
                        setAlarm(ctx, am, id, k, t);
                    }
                }
            } catch (Exception e) {
                // hibás bejegyzés: kihagyjuk
            }
        }
    }

    /** A bejegyzéshez tárolt hangfájl és cím (az időzítéskor elmentett adatokból). */
    static String[] lookup(Context ctx, int id) {
        try {
            String s = prefs(ctx).getString(String.valueOf(id), null);
            if (s == null) {
                return null;
            }
            JSONObject o = new JSONObject(s);
            return new String[]{o.optString("path", ""), o.optString("title", "")};
        } catch (Exception e) {
            return null;
        }
    }

    /** A hangos bejegyzések szöveges értesítésének csatornája: hangjelzés nélkül (a felvétel szól helyette), rezgéssel. */
    static void ensureQuietChannel(Context ctx) {
        if (Build.VERSION.SDK_INT < 26) {
            return;
        }
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm.getNotificationChannel(QUIET_CHANNEL) != null) {
            return;
        }
        NotificationChannel ch = new NotificationChannel(QUIET_CHANNEL, "Emlékeztetők hangfelvétellel", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Ezeknél az emlékeztetőknél a hozzájuk csatolt hangfelvétel szól a csengőhang helyett");
        ch.setSound(null, null);
        ch.enableVibration(true);
        ch.setLockscreenVisibility(1);
        nm.createNotificationChannel(ch);
    }
}
