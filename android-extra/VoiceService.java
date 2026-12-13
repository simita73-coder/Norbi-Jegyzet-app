package __PACKAGE__;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

/**
 * Hangfelvétel lejátszása az ébresztő hangerején (lenémított telefonon is szól), előtérben futó szolgáltatásként,
 * egy „Leállítás” gombos értesítéssel. A felvétel végén magától leáll.
 */
public class VoiceService extends Service implements MediaPlayer.OnCompletionListener, MediaPlayer.OnErrorListener {

    static final String ACTION_PLAY = "hu.norbi.jegyzet.VOICE_PLAY";
    static final String ACTION_STOP = "hu.norbi.jegyzet.VOICE_STOP";
    private static final String CHANNEL = "jegyzet_hang_lejatszas";
    private static final int NOTIF_ID = 770077;

    private MediaPlayer player = null;

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT < 26) {
            return;
        }
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Hangfelvétel lejátszása", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Látszik, amíg egy emlékeztető hangfelvétele szól (Leállítás gombbal)");
            ch.setSound(null, null);
            nm.createNotificationChannel(ch);
        }
    }

    @SuppressWarnings("deprecation")
    private Notification buildNotification(String title) {
        Intent stop = new Intent(this, VoiceService.class);
        stop.setAction(ACTION_STOP);
        PendingIntent stopPi = PendingIntent.getService(this, 1, stop, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        b.setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle("🔊 " + (title == null || title.isEmpty() ? "Emlékeztető" : title))
                .setContentText("Szól a hangfelvétel – koppints a Leállításra")
                .setOngoing(true)
                .setDeleteIntent(stopPi)
                .addAction(android.R.drawable.ic_media_pause, "⏹ Leállítás", stopPi);
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        if (open != null) {
            b.setContentIntent(PendingIntent.getActivity(this, 2, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        }
        return b.build();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || ACTION_STOP.equals(intent.getAction())) {
            stopAll();
            return START_NOT_STICKY;
        }
        String path = intent.getStringExtra("path");
        String title = intent.getStringExtra("title");
        ensureChannel();
        Notification n = buildNotification(title);
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(NOTIF_ID, n);
            }
        } catch (Exception e) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if (path == null || !VoiceAlarm.allowedPath(path)) {
            stopAll();
            return START_NOT_STICKY;
        }
        play(path);
        return START_NOT_STICKY;
    }

    private void play(String path) {
        releasePlayer();
        try {
            MediaPlayer mp = new MediaPlayer();
            mp.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build());
            mp.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
            mp.setDataSource(path);
            mp.setOnCompletionListener(this);
            mp.setOnErrorListener(this);
            mp.prepare();
            mp.start();
            player = mp;
        } catch (Exception e) {
            stopAll();
        }
    }

    private void releasePlayer() {
        if (player != null) {
            try {
                player.stop();
            } catch (Exception e) {
                // már leállt
            }
            player.release();
            player = null;
        }
    }

    @SuppressWarnings("deprecation")
    private void stopAll() {
        releasePlayer();
        if (Build.VERSION.SDK_INT >= 24) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
        stopSelf();
    }

    @Override
    public void onCompletion(MediaPlayer mp) {
        stopAll();
    }

    @Override
    public boolean onError(MediaPlayer mp, int what, int extra) {
        stopAll();
        return true;
    }

    @Override
    public void onDestroy() {
        releasePlayer();
        super.onDestroy();
    }
}
