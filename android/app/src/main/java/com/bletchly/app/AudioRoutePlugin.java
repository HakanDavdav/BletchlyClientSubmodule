package com.bletchly.app;

import android.content.Context;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Hut aramasının sesini hoparlöre ya da ahizeye verir. Tarayıcıda bunu seçmenin yolu yok; WebView'deki arama
 * sistemin iletişim ses yolunu kullanır. Android 12+ iletişim cihazı seçer, daha eskisi hoparlör anahtarını kullanır.
 */
@CapacitorPlugin(name = "AudioRoute")
public class AudioRoutePlugin extends Plugin {

    private AudioManager audio() {
        return (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
    }

    @SuppressWarnings("deprecation")
    private boolean isSpeakerOn(AudioManager audio) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            AudioDeviceInfo device = audio.getCommunicationDevice();
            return device != null && device.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER;
        }
        return audio.isSpeakerphoneOn();
    }

    private void resolveState(PluginCall call, AudioManager audio) {
        JSObject result = new JSObject();
        result.put("on", isSpeakerOn(audio));
        call.resolve(result);
    }

    @PluginMethod
    public void isSpeakerphoneOn(PluginCall call) {
        resolveState(call, audio());
    }

    @PluginMethod
    @SuppressWarnings("deprecation")
    public void setSpeakerphone(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on"));
        AudioManager audio = audio();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            if (on) {
                AudioDeviceInfo speaker = null;
                for (AudioDeviceInfo device : audio.getAvailableCommunicationDevices()) {
                    if (device.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) {
                        speaker = device;
                        break;
                    }
                }
                if (speaker == null || !audio.setCommunicationDevice(speaker)) {
                    call.reject("The loudspeaker could not be selected");
                    return;
                }
            } else {
                audio.clearCommunicationDevice();
            }
        } else {
            audio.setSpeakerphoneOn(on);
        }
        resolveState(call, audio);
    }
}
