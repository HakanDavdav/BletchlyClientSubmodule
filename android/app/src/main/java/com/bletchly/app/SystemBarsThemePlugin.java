package com.bletchly.app;

import android.graphics.Color;
import android.os.Build;
import android.view.View;
import android.view.Window;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Durum çubuğu ve gezinme çubuğu bölgesini uygulama temasına uydurur.
 * Android 15+'ta çubuklar şeffaftır; WebView'e bırakılan kenar boşluklarında
 * (adjustMarginsForEdgeToEdge) görünen zemin burada boyanır. Daha eski
 * sürümlerde çubuk renkleri doğrudan ayarlanır.
 */
@CapacitorPlugin(name = "SystemBarsTheme")
public class SystemBarsThemePlugin extends Plugin {

    @PluginMethod
    @SuppressWarnings("deprecation")
    public void apply(PluginCall call) {
        boolean dark = Boolean.TRUE.equals(call.getBoolean("dark", false));
        int color = Color.parseColor(call.getString("color"));

        getActivity().runOnUiThread(() -> {
            Window window = getActivity().getWindow();
            window.getDecorView().setBackgroundColor(color);
            ((View) getBridge().getWebView().getParent()).setBackgroundColor(color);

            WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
            controller.setAppearanceLightStatusBars(!dark);

            // Gezinme çubuğunda koyu ikon desteği API 26 ile geldi
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                window.setNavigationBarColor(color);
                controller.setAppearanceLightNavigationBars(!dark);
            }
            call.resolve();
        });
    }
}
