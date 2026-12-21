package com.garoose.sarifsame;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.text.TextUtils;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;

import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.BridgeActivity;

import org.json.JSONArray;
import org.json.JSONObject;

import java.lang.ref.WeakReference;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Executor;

public class MainActivity extends BridgeActivity {

    private static final int REQ_RUNTIME_PERMS = 4021;
    private static WeakReference<MainActivity> activeInstance = new WeakReference<>(null);

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        activeInstance = new WeakReference<>(this);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            WebSettings settings = webView.getSettings();
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(true);
            settings.setMediaPlaybackRequiresUserGesture(false);
            webView.addJavascriptInterface(new SarifSameBridge(this), "SarifSameAndroid");
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        activeInstance = new WeakReference<>(this);
        notifyPermissionsUpdated();
    }

    @Override
    public void onDestroy() {
        MainActivity current = activeInstance.get();
        if (current == this) {
            activeInstance.clear();
        }
        super.onDestroy();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_RUNTIME_PERMS) {
            notifyPermissionsUpdated();
        }
    }

    public static void deliverIncomingSms(String sender, String body, long receivedAt) {
        MainActivity activity = activeInstance.get();
        if (activity == null || activity.bridge == null || activity.bridge.getWebView() == null) {
            return;
        }
        final String js = "if(window.__sarifNativeSmsListener){window.__sarifNativeSmsListener("
                + JSONObject.quote(sender != null ? sender : "eDahab") + ","
                + JSONObject.quote(body != null ? body : "") + ","
                + receivedAt + ");}";
        activity.runOnUiThread(() -> {
            if (activity.bridge != null && activity.bridge.getWebView() != null) {
                activity.bridge.getWebView().evaluateJavascript(js, null);
            }
        });
    }

    private void notifyPermissionsUpdated() {
        if (this.bridge == null || this.bridge.getWebView() == null) return;
        runOnUiThread(() -> {
            if (this.bridge != null && this.bridge.getWebView() != null) {
                this.bridge.getWebView().evaluateJavascript(
                        "if(window.__sarifNativePermissionsUpdated){window.__sarifNativePermissionsUpdated();}",
                        null
                );
            }
        });
    }

    private void sendBiometricResult(boolean ok, String message) {
        if (this.bridge == null || this.bridge.getWebView() == null) return;
        final String js = "if(window.__sarifNativeBiometricResult){window.__sarifNativeBiometricResult("
                + ok + "," + JSONObject.quote(message != null ? message : "") + ");}";
        runOnUiThread(() -> {
            if (this.bridge != null && this.bridge.getWebView() != null) {
                this.bridge.getWebView().evaluateJavascript(js, null);
            }
        });
    }

    private boolean isGranted(String permission) {
        return ContextCompat.checkSelfPermission(this, permission) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean isAccessibilityEnabled() {
        try {
            ComponentName expected = new ComponentName(this, EdahabUssdAccessibilityService.class);
            String enabled = Settings.Secure.getString(
                    getContentResolver(),
                    Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
            );
            if (enabled == null || enabled.isEmpty()) return false;
            TextUtils.SimpleStringSplitter splitter = new TextUtils.SimpleStringSplitter(':');
            splitter.setString(enabled);
            while (splitter.hasNext()) {
                ComponentName component = ComponentName.unflattenFromString(splitter.next());
                if (component != null && component.equals(expected)) {
                    return true;
                }
            }
        } catch (Exception ignored) {
        }
        return false;
    }

    private boolean isBatteryUnrestricted() {
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            return pm != null && pm.isIgnoringBatteryOptimizations(getPackageName());
        } catch (Exception ignored) {
            return false;
        }
    }

    private boolean isBiometricReady() {
        try {
            BiometricManager manager = BiometricManager.from(this);
            int authenticators = BiometricManager.Authenticators.BIOMETRIC_STRONG
                    | BiometricManager.Authenticators.BIOMETRIC_WEAK;
            return manager.canAuthenticate(authenticators) == BiometricManager.BIOMETRIC_SUCCESS;
        } catch (Exception ignored) {
            return false;
        }
    }

    @SuppressLint("HardwareIds")
    private String computeHardwareDeviceId() {
        try {
            String androidId = Settings.Secure.getString(getContentResolver(), Settings.Secure.ANDROID_ID);
            if (androidId == null) androidId = "";
            String raw = "SARIF_SAME_ANDROID_V1|" + androidId + "|"
                    + Build.MANUFACTURER + "|" + Build.MODEL + "|" + Build.BOARD;
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(raw.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder();
            for (byte b : digest) {
                hex.append(String.format("%02X", b));
            }
            return "SS-" + hex.substring(0, 4) + "-" + hex.substring(4, 8) + "-" + hex.substring(8, 12);
        } catch (Exception e) {
            return "";
        }
    }

    public class SarifSameBridge {
        private final MainActivity host;

        SarifSameBridge(MainActivity host) {
            this.host = host;
        }

        @JavascriptInterface
        public boolean isNativeApp() {
            return true;
        }

        @JavascriptInterface
        public String getDeviceId() {
            return host.computeHardwareDeviceId();
        }

        @JavascriptInterface
        public String getDeviceLabel() {
            return Build.MANUFACTURER + " " + Build.MODEL + " (Android " + Build.VERSION.RELEASE + ")";
        }

        @JavascriptInterface
        public String getPermissionStatus() {
            JSONObject obj = new JSONObject();
            try {
                boolean notifGranted = Build.VERSION.SDK_INT < 33
                        || host.isGranted(Manifest.permission.POST_NOTIFICATIONS);
                obj.put("receiveSms", host.isGranted(Manifest.permission.RECEIVE_SMS));
                obj.put("readSms", host.isGranted(Manifest.permission.READ_SMS));
                obj.put("callPhone", host.isGranted(Manifest.permission.CALL_PHONE));
                obj.put("readPhoneState", host.isGranted(Manifest.permission.READ_PHONE_STATE));
                obj.put("notifications", notifGranted);
                obj.put("accessibilityEnabled", host.isAccessibilityEnabled());
                obj.put("batteryUnrestricted", host.isBatteryUnrestricted());
                obj.put("biometricAvailable", host.isBiometricReady());
                obj.put("sdkInt", Build.VERSION.SDK_INT);
                obj.put("deviceModel", Build.MANUFACTURER + " " + Build.MODEL);
            } catch (Exception ignored) {
            }
            return obj.toString();
        }

        @JavascriptInterface
        public void requestAllPermissions() {
            host.runOnUiThread(() -> {
                List<String> perms = new ArrayList<>();
                perms.add(Manifest.permission.RECEIVE_SMS);
                perms.add(Manifest.permission.READ_SMS);
                perms.add(Manifest.permission.CALL_PHONE);
                perms.add(Manifest.permission.READ_PHONE_STATE);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    perms.add(Manifest.permission.READ_PHONE_NUMBERS);
                }
                if (Build.VERSION.SDK_INT >= 33) {
                    perms.add(Manifest.permission.POST_NOTIFICATIONS);
                }
                ActivityCompat.requestPermissions(
                        host,
                        perms.toArray(new String[0]),
                        REQ_RUNTIME_PERMS
                );
            });
        }

        @JavascriptInterface
        public void openAccessibilitySettings() {
            host.runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    host.startActivity(intent);
                } catch (Exception ignored) {
                }
            });
        }

        @SuppressLint("BatteryLife")
        @JavascriptInterface
        public void requestIgnoreBatteryOptimization() {
            host.runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(
                            Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                            Uri.parse("package:" + host.getPackageName())
                    );
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    host.startActivity(intent);
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public String dialUssd(String code, boolean useDirectCall) {
            JSONObject res = new JSONObject();
            try {
                String cleanCode = code == null ? "" : code.trim();
                if (cleanCode.isEmpty()) {
                    res.put("ok", false);
                    res.put("mode", "ERROR");
                    res.put("message", "Koodhka USSD waa madhan yahay.");
                    return res.toString();
                }

                boolean canCall = useDirectCall && host.isGranted(Manifest.permission.CALL_PHONE);
                String action = canCall ? Intent.ACTION_CALL : Intent.ACTION_DIAL;
                Uri uri = Uri.parse("tel:" + Uri.encode(cleanCode));

                host.runOnUiThread(() -> {
                    try {
                        Intent intent = new Intent(action, uri);
                        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        host.startActivity(intent);
                    } catch (Exception ignored) {
                    }
                });

                res.put("ok", true);
                res.put("mode", canCall ? "CALL" : "DIAL");
                res.put("message", canCall
                        ? "Wicitaanka tooska ah ayaa la bilaabay: " + cleanCode
                        : "Dialer-ka ayaa la furay (gali Call permission si toos loogu waco): " + cleanCode);
            } catch (Exception e) {
                try {
                    res.put("ok", false);
                    res.put("mode", "ERROR");
                    res.put("message", "Wicitaanka USSD wuu fashilmay.");
                } catch (Exception ignored) {
                }
            }
            return res.toString();
        }

        @JavascriptInterface
        public void authenticateBiometric(String title, String subtitle) {
            host.runOnUiThread(() -> {
                if (!host.isBiometricReady()) {
                    host.sendBiometricResult(false, "Mobile-kan ma laha Face ID / Fingerprint diyaar ah.");
                    return;
                }
                Executor executor = ContextCompat.getMainExecutor(host);
                BiometricPrompt.AuthenticationCallback callback = new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                        super.onAuthenticationSucceeded(result);
                        host.sendBiometricResult(true, "OK");
                    }

                    @Override
                    public void onAuthenticationError(int errorCode, @NonNull CharSequence errString) {
                        super.onAuthenticationError(errorCode, errString);
                        host.sendBiometricResult(false, errString.toString());
                    }

                    @Override
                    public void onAuthenticationFailed() {
                        super.onAuthenticationFailed();
                        // Let the system prompt allow retry
                    }
                };

                BiometricPrompt.PromptInfo promptInfo = new BiometricPrompt.PromptInfo.Builder()
                        .setTitle(title != null && !title.isEmpty() ? title : "SARIF SAME")
                        .setSubtitle(subtitle != null && !subtitle.isEmpty()
                                ? subtitle
                                : "Xaqiiji Face ID ama Farahaaga (Fingerprint)")
                        .setNegativeButtonText("Cancel")
                        .setAllowedAuthenticators(
                                BiometricManager.Authenticators.BIOMETRIC_STRONG
                                        | BiometricManager.Authenticators.BIOMETRIC_WEAK
                        )
                        .build();

                new BiometricPrompt(host, executor, callback).authenticate(promptInfo);
            });
        }

        @JavascriptInterface
        public String flushPendingSms() {
            try {
                SharedPreferences prefs = host.getSharedPreferences(
                        EdahabSmsReceiver.PREFS_NAME,
                        Context.MODE_PRIVATE
                );
                String raw = prefs.getString(EdahabSmsReceiver.KEY_PENDING_SMS, "[]");
                prefs.edit().putString(EdahabSmsReceiver.KEY_PENDING_SMS, "[]").apply();
                return raw != null ? raw : "[]";
            } catch (Exception e) {
                return "[]";
            }
        }
    }
}
