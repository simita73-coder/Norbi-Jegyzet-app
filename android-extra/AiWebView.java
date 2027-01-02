package __PACKAGE__;

import android.content.Context;
import android.util.AttributeSet;
import android.view.View;

import com.getcapacitor.CapacitorWebView;

import java.lang.ref.WeakReference;

/**
 * Az app weboldal-része (v7.3). Az Android webes motorja a nem látszó oldalt kb. 1 perc után lefagyasztja (időzítők, válaszok
 * feldolgozása), ezért az AI-munka másik appra váltáskor megállt. Amíg az AiService fut, ez a nézet láthatónak mondja magát,
 * így tovább dolgozik; utána visszaáll a valódi állapot, tehát máskor nem fogyaszt a háttérben.
 */
public class AiWebView extends CapacitorWebView {

    private static volatile boolean keep = false;
    private static WeakReference<AiWebView> inst = new WeakReference<>(null);
    private int real = View.VISIBLE;

    public AiWebView(Context context, AttributeSet attrs) {
        super(context, attrs);
        inst = new WeakReference<>(this);
    }

    /** Be: a háttérben is dolgozzon. Ki: a valódi láthatóság szerint. */
    static void setKeep(boolean on) {
        keep = on;
        AiWebView w = inst.get();
        if (w != null) {
            w.post(w::applyVisibility);
        }
    }

    private void applyVisibility() {
        super.onWindowVisibilityChanged(keep ? View.VISIBLE : real);
    }

    @Override
    protected void onWindowVisibilityChanged(int visibility) {
        real = visibility;
        super.onWindowVisibilityChanged(keep ? View.VISIBLE : visibility);
    }
}
