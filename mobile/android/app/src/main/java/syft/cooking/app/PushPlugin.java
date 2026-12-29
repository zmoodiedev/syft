package syft.cooking.app;

import android.Manifest;
import android.content.Intent;
import android.os.Build;
import android.provider.Settings;

import androidx.core.app.NotificationManagerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.firebase.messaging.FirebaseMessaging;

/**
 * Phone notifications. Hands the site this phone's Firebase token, which it registers with our
 * server (see app/lib/nativePush.ts). Every answer has a state (granted, denied or prompt), plus
 * the token when there is one. MessagingService and MainActivity handle showing and tapping.
 */
@CapacitorPlugin(
    name = "Push",
    permissions = @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
)
public class PushPlugin extends Plugin {

    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(answer());
    }

    /** Asks for permission if Android still lets us, then answers with the token. */
    @PluginMethod
    public void enable(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "onPermission");
        } else {
            token(call);
        }
    }

    @PermissionCallback
    private void onPermission(PluginCall call) {
        if ("granted".equals(state())) token(call);
        else call.resolve(answer());
    }

    @PluginMethod
    public void token(PluginCall call) {
        try {
            FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task -> {
                if (!task.isSuccessful()) {
                    call.reject("Couldn't reach Google's notification service.", "failed", task.getException());
                    return;
                }
                JSObject out = answer();
                out.put("token", task.getResult());
                call.resolve(out);
            });
        } catch (IllegalStateException e) {
            // Built without google-services.json.
            call.reject("Notifications aren't set up in this build.", "not-configured", e);
        }
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        getActivity().startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
            .putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName()));
        call.resolve();
    }

    private JSObject answer() {
        JSObject out = new JSObject();
        out.put("state", state());
        return out;
    }

    private String state() {
        // Android 13 and up ask. Before that, apps can notify unless it's turned off in settings.
        if (Build.VERSION.SDK_INT >= 33) {
            PermissionState s = getPermissionState("notifications");
            if (s == PermissionState.DENIED) return "denied";
            if (s != PermissionState.GRANTED) return "prompt";
        }
        return NotificationManagerCompat.from(getContext()).areNotificationsEnabled() ? "granted" : "denied";
    }
}
