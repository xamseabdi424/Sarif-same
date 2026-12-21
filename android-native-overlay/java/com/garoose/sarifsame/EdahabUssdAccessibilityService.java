package com.garoose.sarifsame;

import android.accessibilityservice.AccessibilityService;
import android.view.accessibility.AccessibilityEvent;

/**
 * Scoped strictly to phone/USSD dialer packages via accessibility_service_config.xml.
 * Users can explicitly enable SARIF SAME in Android Accessibility Settings to assist USSD dialogs.
 */
public class EdahabUssdAccessibilityService extends AccessibilityService {

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        // Deliberately conservative: never auto-submits unknown carrier prompts.
        // USSD execution is safely driven by explicit operator action / Start Caller.
    }

    @Override
    public void onInterrupt() {
        // No-op safe interrupt handler
    }
}
