package __PACKAGE__;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/**
 * Az ébresztés (AlarmManager) és a telefon újraindítása ide érkezik.
 * Ébresztéskor a lejátszó szolgáltatást indítja; a hangfájlt mindig a saját tárolt adatokból veszi
 * (nem a kapott Intentből), így más app nem tud vele tetszőleges fájlt lejátszatni.
 */
public class VoiceReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context ctx, Intent intent) {
        String a = intent == null ? null : intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) {
            VoiceAlarm.restore(ctx);
            return;
        }
        if (!VoiceAlarm.ACTION_FIRE.equals(a)) {
            return;
        }
        int id = intent.getIntExtra("id", -1);
        String[] d = VoiceAlarm.lookup(ctx, id);
        if (d == null || !VoiceAlarm.allowedPath(d[0])) {
            return;
        }
        Intent s = new Intent(ctx, VoiceService.class);
        s.setAction(VoiceService.ACTION_PLAY);
        s.putExtra("path", d[0]);
        s.putExtra("title", d[1]);
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                ctx.startForegroundService(s);
            } else {
                ctx.startService(s);
            }
        } catch (Exception e) {
            // ha a rendszer nem engedi elindítani, a szöveges értesítés ettől még megjelenik
        }
    }
}
