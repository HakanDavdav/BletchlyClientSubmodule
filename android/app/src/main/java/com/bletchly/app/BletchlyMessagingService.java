package com.bletchly.app;

import android.app.ActivityManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.app.Notification;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffXfermode;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;
import android.service.notification.StatusBarNotification;
import android.util.Log;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.Person;
import androidx.core.graphics.drawable.IconCompat;
import com.capacitorjs.plugins.pushnotifications.MessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Builds Bletchly's notifications from the backend's data-only pushes (PushSender). The backend decides kind, tag and
 * group; this class only renders them:
 * <ul>
 *   <li>activity: one expandable notification per activity (unique tag), stacked in one group.</li>
 *   <li>chat: one notification per conversation (tag bletchly_chat_{senderId}, or bletchly_chat_{groupId} for a group
 *   whose lines read "sender: message") whose MessagingStyle accumulates the conversation's messages with the sender's
 *   (or group's) avatar; conversations are stacked in one group.</li>
 *   <li>call: a ringing Hut call (tag bletchly_call_{inviteId}) on the calls channel; it rings until answered elsewhere
 *   (call_cancel withdraws it), until it times out (ttlSeconds), or until call_missed replaces it under the same tag.</li>
 * </ul>
 * Taps reopen MainActivity with "google.message_id" and "route" extras, which the push plugin forwards to JS as
 * pushNotificationActionPerformed.
 */
public class BletchlyMessagingService extends MessagingService {

    private static final String TAG = "BletchlyPush";
    static final String CHANNEL_ACTIVITY = "activity";
    static final String CHANNEL_CHAT = "chat";
    static final String CHANNEL_CALL = "calls";
    private static final int AVATAR_PX = 96;
    // Every chat line carries its sender's avatar bitmap; capping the lines keeps the notification parcel small.
    private static final int MAX_CHAT_LINES = 10;
    // ActorAvatar's no-image fallback in the web app: initial in --color-primary-dark on --color-primary-light.
    private static final int AVATAR_BACKGROUND = 0xFFDBEAFE;
    private static final int AVATAR_INITIAL = 0xFF1D4ED8;

    /** Creates the notification channels; idempotent. Called at app start and before every notification. */
    static void ensureChannels(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(
            CHANNEL_ACTIVITY, context.getString(R.string.notification_channel_activity), NotificationManager.IMPORTANCE_DEFAULT));
        manager.createNotificationChannel(new NotificationChannel(
            CHANNEL_CHAT, context.getString(R.string.notification_channel_chat), NotificationManager.IMPORTANCE_HIGH));

        // Hut calls ring with the phone's ringtone, at ringtone volume.
        NotificationChannel calls = new NotificationChannel(
            CHANNEL_CALL, context.getString(R.string.notification_channel_call), NotificationManager.IMPORTANCE_HIGH);
        calls.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE), new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build());
        manager.createNotificationChannel(calls);
    }

    @Override
    public void onMessageReceived(@NonNull RemoteMessage remoteMessage) {
        // Keeps the plugin's delivery to JS (pushNotificationReceived) intact.
        super.onMessageReceived(remoteMessage);

        Map<String, String> data = remoteMessage.getData();
        String kind = data.get("kind");
        if (kind == null) return;

        NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        String tag = data.get("tag");
        // The call was answered, declined or cancelled: stop the ringing notification whether or not the app is open.
        if ("call_cancel".equals(kind)) {
            manager.cancel(tag, 0);
            return;
        }

        // While the app is open the user sees the change in the app itself (SignalR); no system notification.
        if (isAppInForeground()) return;

        ensureChannels(this);
        String group = data.get("group");
        String title = data.get("title");
        String body = data.get("body");
        PendingIntent contentIntent = buildContentIntent(remoteMessage.getMessageId(), tag, data.get("route"));

        if ("chat".equals(kind)) {
            showChat(manager, tag, group, title, body, data.get("image"), remoteMessage.getSentTime(), contentIntent);
        } else if ("call".equals(kind)) {
            showCall(manager, tag, group, title, body, data.get("image"), Long.parseLong(data.get("ttlSeconds")), contentIntent);
        } else if ("call_missed".equals(kind)) {
            showMissedCall(manager, tag, group, title, body, data.get("image"), contentIntent);
        } else if ("activity".equals(kind)) {
            showActivity(manager, tag, group, title, body, "true".equals(data.get("silent")), contentIntent);
        }
    }

    private void showActivity(NotificationManager manager, String tag, String group, String title, String body,
                              boolean silent, PendingIntent contentIntent) {
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ACTIVITY)
            .setSmallIcon(R.drawable.ic_stat_notification)
            .setColor(AVATAR_INITIAL)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setGroup(group)
            .setSilent(silent)
            .setAutoCancel(true)
            .setContentIntent(contentIntent);

        manager.notify(tag, 0, builder.build());
        manager.notify(group + "_summary", 0, buildGroupSummary(CHANNEL_ACTIVITY, group).build());
    }

    private void showChat(NotificationManager manager, String tag, String group, String title, String body,
                          String imageUrl, long sentTime, PendingIntent contentIntent) {
        Bitmap avatar = loadAvatar(imageUrl, title);
        Person sender = new Person.Builder()
            .setKey(tag)
            .setName(title)
            .setIcon(IconCompat.createWithBitmap(avatar))
            .build();

        // The device user; never displayed because every line has a sender.
        NotificationCompat.MessagingStyle style = new NotificationCompat.MessagingStyle(new Person.Builder().setName("You").build());
        NotificationCompat.MessagingStyle previous = findActiveMessagingStyle(manager, tag);
        if (previous != null) {
            List<NotificationCompat.MessagingStyle.Message> lines = previous.getMessages();
            for (NotificationCompat.MessagingStyle.Message line : lines.subList(Math.max(0, lines.size() - (MAX_CHAT_LINES - 1)), lines.size())) {
                style.addMessage(line);
            }
        }
        style.addMessage(body, sentTime, sender);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_CHAT)
            .setSmallIcon(R.drawable.ic_stat_notification)
            .setColor(AVATAR_INITIAL)
            .setLargeIcon(avatar)
            .setStyle(style)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setGroup(group)
            // The conversation's first message alerts; later ones are added to it silently.
            .setOnlyAlertOnce(true)
            .setAutoCancel(true)
            .setContentIntent(contentIntent);

        manager.notify(tag, 0, builder.build());
        manager.notify(group + "_summary", 0, buildGroupSummary(CHANNEL_CHAT, group).build());
    }

    private void showCall(NotificationManager manager, String tag, String group, String title, String body,
                          String imageUrl, long ttlSeconds, PendingIntent contentIntent) {
        Notification notification = new NotificationCompat.Builder(this, CHANNEL_CALL)
            .setSmallIcon(R.drawable.ic_stat_hut)
            .setColor(AVATAR_INITIAL)
            .setLargeIcon(loadAvatar(imageUrl, title))
            .setContentTitle(title)
            .setContentText(body)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setGroup(group)
            .setOngoing(true)
            .setAutoCancel(true)
            // The invite expires on the backend after ttlSeconds; the ring stops with it even if no push arrives.
            .setTimeoutAfter(ttlSeconds * 1000)
            .setContentIntent(contentIntent)
            .build();
        // Repeats the ringtone until the notification is tapped, cancelled or times out.
        notification.flags |= Notification.FLAG_INSISTENT;

        manager.notify(tag, 0, notification);
    }

    /** Replaces the ringing notification (same tag) with a regular one in the chat channel. */
    private void showMissedCall(NotificationManager manager, String tag, String group, String title, String body,
                                String imageUrl, PendingIntent contentIntent) {
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_CHAT)
            .setSmallIcon(R.drawable.ic_stat_hut)
            .setColor(AVATAR_INITIAL)
            .setLargeIcon(loadAvatar(imageUrl, title))
            .setContentTitle(title)
            .setContentText(body)
            .setCategory(NotificationCompat.CATEGORY_MISSED_CALL)
            .setGroup(group)
            .setAutoCancel(true)
            .setContentIntent(contentIntent);

        manager.notify(tag, 0, builder.build());
        manager.notify(group + "_summary", 0, buildGroupSummary(CHANNEL_CHAT, group).build());
    }

    /** Silent summary that makes Android stack the group's notifications. */
    private NotificationCompat.Builder buildGroupSummary(String channel, String group) {
        return new NotificationCompat.Builder(this, channel)
            .setSmallIcon(R.drawable.ic_stat_notification)
            .setColor(AVATAR_INITIAL)
            .setGroup(group)
            .setGroupSummary(true)
            .setSilent(true)
            .setAutoCancel(true);
    }

    private static NotificationCompat.MessagingStyle findActiveMessagingStyle(NotificationManager manager, String tag) {
        for (StatusBarNotification active : manager.getActiveNotifications()) {
            if (tag.equals(active.getTag())) {
                return NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(active.getNotification());
            }
        }
        return null;
    }

    private PendingIntent buildContentIntent(String messageId, String tag, String route) {
        Intent intent = new Intent(this, MainActivity.class)
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP)
            .putExtra("google.message_id", messageId)
            .putExtra("route", route);
        return PendingIntent.getActivity(this, tag.hashCode(), intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static boolean isAppInForeground() {
        ActivityManager.RunningAppProcessInfo info = new ActivityManager.RunningAppProcessInfo();
        ActivityManager.getMyMemoryState(info);
        return info.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND;
    }

    /** The sender's avatar, round; without an image (or when it cannot be fetched) the web app's initial avatar. */
    private static Bitmap loadAvatar(String imageUrl, String name) {
        if (imageUrl != null) {
            HttpURLConnection connection = null;
            try {
                connection = (HttpURLConnection) new URL(imageUrl).openConnection();
                connection.setConnectTimeout(5000);
                connection.setReadTimeout(5000);
                try (InputStream stream = connection.getInputStream()) {
                    Bitmap downloaded = BitmapFactory.decodeStream(stream);
                    if (downloaded != null) return circleCrop(downloaded);
                }
            } catch (IOException e) {
                Log.w(TAG, "Avatar download failed: " + imageUrl, e);
            } finally {
                if (connection != null) connection.disconnect();
            }
        }
        return initialAvatar(name);
    }

    private static Bitmap circleCrop(Bitmap source) {
        int side = Math.min(source.getWidth(), source.getHeight());
        int left = (source.getWidth() - side) / 2;
        int top = (source.getHeight() - side) / 2;
        float radius = AVATAR_PX / 2f;

        Bitmap output = Bitmap.createBitmap(AVATAR_PX, AVATAR_PX, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(output);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        canvas.drawCircle(radius, radius, radius, paint);
        paint.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.SRC_IN));
        canvas.drawBitmap(source, new Rect(left, top, left + side, top + side), new Rect(0, 0, AVATAR_PX, AVATAR_PX), paint);
        return output;
    }

    private static Bitmap initialAvatar(String name) {
        float center = AVATAR_PX / 2f;
        Bitmap output = Bitmap.createBitmap(AVATAR_PX, AVATAR_PX, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(output);

        Paint background = new Paint(Paint.ANTI_ALIAS_FLAG);
        background.setColor(AVATAR_BACKGROUND);
        canvas.drawCircle(center, center, center, background);

        Paint text = new Paint(Paint.ANTI_ALIAS_FLAG);
        text.setColor(AVATAR_INITIAL);
        text.setTypeface(Typeface.DEFAULT_BOLD);
        text.setTextSize(AVATAR_PX * 0.42f);
        text.setTextAlign(Paint.Align.CENTER);
        String initial = name.isEmpty() ? "?" : new String(Character.toChars(name.codePointAt(0))).toUpperCase(Locale.ROOT);
        canvas.drawText(initial, center, center - (text.descent() + text.ascent()) / 2f, text);
        return output;
    }
}
