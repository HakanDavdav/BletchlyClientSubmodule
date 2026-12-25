package com.bletchly.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SystemBarsThemePlugin.class);
        registerPlugin(AudioRoutePlugin.class);
        super.onCreate(savedInstanceState);
        BletchlyMessagingService.ensureChannels(this);
        // Yazılar tarayıcıdakiyle aynı boyutta kalsın: WebView sistem yazı ölçeğini uygulamaz
        getBridge().getWebView().getSettings().setTextZoom(100);
    }
}
