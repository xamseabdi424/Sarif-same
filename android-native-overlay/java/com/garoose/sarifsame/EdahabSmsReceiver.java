package com.garoose.sarifsame;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.provider.Telephony;
import android.telephony.SmsMessage;

import org.json.JSONArray;
import org.json.JSONObject;

public class EdahabSmsReceiver extends BroadcastReceiver {

    public static final String PREFS_NAME = "sarif_same_pending_sms";
    public static final String KEY_PENDING_SMS = "pending_list";
    private static final int MAX_BUFFERED_SMS = 50;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(intent.getAction())) {
            return;
        }
        SmsMessage[] messages = Telephony.Sms.Intents.getMessagesFromIntent(intent);
        if (messages == null || messages.length == 0) {
            return;
        }

        String sender = messages[0].getDisplayOriginatingAddress();
        if (sender == null || sender.isEmpty()) {
            sender = "eDahab";
        }
        StringBuilder bodyBuilder = new StringBuilder();
        for (SmsMessage sms : messages) {
            if (sms != null && sms.getMessageBody() != null) {
                bodyBuilder.append(sms.getMessageBody());
            }
        }
        String body = bodyBuilder.toString().trim();
        if (body.isEmpty()) {
            return;
        }

        long now = System.currentTimeMillis();

        // Buffer incoming SMS safely so nothing is lost when app is closed or backgrounded
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String existingRaw = prefs.getString(KEY_PENDING_SMS, "[]");
            JSONArray list = new JSONArray(existingRaw != null ? existingRaw : "[]");

            JSONObject entry = new JSONObject();
            entry.put("sender", sender);
            entry.put("body", body);
            entry.put("receivedAt", now);
            list.put(entry);

            // Cap buffer length
            JSONArray trimmed = new JSONArray();
            int start = Math.max(0, list.length() - MAX_BUFFERED_SMS);
            for (int i = start; i < list.length(); i++) {
                trimmed.put(list.get(i));
            }
            prefs.edit().putString(KEY_PENDING_SMS, trimmed.toString()).apply();
        } catch (Exception ignored) {
        }

        // Also deliver live into the open WebView if active
        MainActivity.deliverIncomingSms(sender, body, now);
    }
}
