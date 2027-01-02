package __PACKAGE__;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

/**
 * Az AI-letöltés háttérfutása (v7.0): amíg dolgozik, egy állandó értesítés mutatja, hol tart. Ettől az Android nem állítja le
 * az appot, ha közben másikra váltasz vagy lezárod a telefont. Magát a letöltést a weboldal-rész végzi, ez csak életben tartja.
 */
public class AiService extends Service {

    static final String ACTION_START = "hu.norbi.jegyzet.AI_START";
    static final String ACTION_USER_STOP = "hu.norbi.jegyzet.AI_USER_STOP";
    private static final String CHANNEL = "jegyzet_ai";
    private static final String CHANNEL_DONE = "jegyzet_ai_kesz";
    private static final int NOTIF_ID = 770078;
    private static final int NOTIF_DONE_ID = 770079;
    private static final long WAKE_MS = 6L * 3600L * 1000L;

    static volatile boolean running = false;
    private PowerManager.WakeLock wake = null;

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private static NotificationManager nm(Context c) {
        return (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
    }

    private static void ensureChannels(Context c) {
        if (Build.VERSION.SDK_INT < 26) {
            return;
        }
        if (nm(c).getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "AI-letöltés folyamatban", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Látszik, amíg az AI-k dolgoznak (hang nélkül)");
            ch.setSound(null, null);
            nm(c).createNotificationChannel(ch);
        }
        if (nm(c).getNotificationChannel(CHANNEL_DONE) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL_DONE, "AI-letöltés kész", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("Szól, ha a letöltés elkészült vagy megállt");
            nm(c).createNotificationChannel(ch);
        }
    }

    private static PendingIntent openIntent(Context c, int code) {
        Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        return open == null ? null : PendingIntent.getActivity(c, code, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    @SuppressWarnings("deprecation")
    private static Notification build(Context c, String title, String text, int cur, int max, String stopLabel) {
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CHANNEL) : new Notification.Builder(c);
        b.setSmallIcon(android.R.drawable.stat_sys_download)
                .setContentTitle(title == null || title.isEmpty() ? "🤖 AI-letöltés" : title)
                .setContentText(text == null ? "" : text)
                .setOnlyAlertOnce(true)
                .setOngoing(true);
        if (max > 0) {
            b.setProgress(max, Math.min(cur, max), false);
        }
        if (stopLabel != null && !stopLabel.isEmpty()) {
            Intent stop = new Intent(c, AiService.class);
            stop.setAction(ACTION_USER_STOP);
            b.addAction(android.R.drawable.ic_media_pause, stopLabel,
                    PendingIntent.getService(c, 11, stop, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        }
        PendingIntent open = openIntent(c, 12);
        if (open != null) {
            b.setContentIntent(open);
        }
        return b.build();
    }

    /** Indítás; csak akkor engedi az Android, ha az app épp látszik. */
    static void start(Context c, String title, String text) {
        nm(c).cancel(NOTIF_DONE_ID);
        Intent i = new Intent(c, AiService.class);
        i.setAction(ACTION_START);
        i.putExtra("title", title);
        i.putExtra("text", text);
        if (Build.VERSION.SDK_INT >= 26) {
            c.startForegroundService(i);
        } else {
            c.startService(i);
        }
    }

    /** A haladás frissítése az értesítésben. */
    static void update(Context c, String title, String text, int cur, int max, String stopLabel) {
        if (running) {
            nm(c).notify(NOTIF_ID, build(c, title, text, cur, max, stopLabel));
        }
    }

    /** Hangos értesítés arról, hogy elkészült vagy megállt. */
    @SuppressWarnings("deprecation")
    static void notifyDone(Context c, String title, String text) {
        ensureChannels(c);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CHANNEL_DONE) : new Notification.Builder(c);
        b.setSmallIcon(android.R.drawable.stat_sys_download_done)
                .setContentTitle(title)
                .setContentText(text == null ? "" : text)
                .setStyle(new Notification.BigTextStyle().bigText(text == null ? "" : text))
                .setAutoCancel(true);
        PendingIntent open = openIntent(c, 13);
        if (open != null) {
            b.setContentIntent(open);
        }
        nm(c).notify(NOTIF_DONE_ID, b.build());
    }

    static void clearDone(Context c) {
        nm(c).cancel(NOTIF_DONE_ID);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? null : intent.getAction();
        if (ACTION_USER_STOP.equals(action)) {
            JgPlugin.aiStopAsked();
            if (!running) {
                stopSelf();
            }
            return START_NOT_STICKY;
        }
        if (!ACTION_START.equals(action)) {
            stopAll();
            return START_NOT_STICKY;
        }
        ensureChannels(this);
        Notification n = build(this, intent.getStringExtra("title"), intent.getStringExtra("text"), 0, 0, null);
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
            } else {
                startForeground(NOTIF_ID, n);
            }
        } catch (Exception e) {
            stopSelf();
            return START_NOT_STICKY;
        }
        running = true;
        if (wake == null) {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "norbijegyzet:ai");
            wake.setReferenceCounted(false);
        }
        wake.acquire(WAKE_MS);
        return START_NOT_STICKY;
    }

    /** Az Android 15-től naponta 6 óra a korlát: ha letelt, rendben leállunk (különben hibával zárná be az appot). */
    public void onTimeout(int startId, int fgsType) {
        stopAll();
    }

    /** Az appot kisöpörték a legutóbbiak közül: a letöltés is megáll. */
    @Override
    public void onTaskRemoved(Intent rootIntent) {
        if (running) {
            notifyDone(this, "⏸ Az AI-letöltés megállt", "Az app bezárult. Amit már letöltött, megmaradt; nyisd meg az appot a folytatáshoz.");
        }
        stopAll();
        super.onTaskRemoved(rootIntent);
    }

    private void stopAll() {
        release();
        if (Build.VERSION.SDK_INT >= 24) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        }
        stopSelf();
    }

    private void release() {
        running = false;
        AiWebView.setKeep(false);
        if (wake != null) {
            try {
                wake.release();
            } catch (Exception e) {
                // már elengedte
            }
            wake = null;
        }
    }

    @Override
    public void onDestroy() {
        release();
        super.onDestroy();
    }
}
