import JSZip from 'jszip';

export interface ProjectFileEntry {
  path: string;
  language: 'kotlin' | 'xml' | 'gradle' | 'markdown';
  summary: string;
  content: string;
}

export const ANDROID_PROJECT_FILES: ProjectFileEntry[] = [
  {
    path: 'settings.gradle.kts',
    language: 'gradle',
    summary: 'Root Gradle settings for SARIF SAME Android project',
    content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "SARIF_SAME"
include(":app")
`,
  },
  {
    path: 'app/build.gradle.kts',
    language: 'gradle',
    summary: 'App module Gradle config (API 26–35, Compose, Room, DataStore, Keystore)',
    content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("com.google.devtools.ksp")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "com.sarifsame.edahab"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.sarifsame.edahab"
        minSdk = 26 // Android 8.0+
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            // Configure release signing via local.properties / keystore outside VCS
        }
        debug {
            applicationIdSuffix = ".debug"
            isDebuggable = true
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    buildFeatures {
        compose = true
        buildConfig = true
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.10.01")
    implementation(composeBom)
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.navigation:navigation-compose:2.8.4")

    // Room offline database
    implementation("androidx.room:room-runtime:2.6.1")
    implementation("androidx.room:room-ktx:2.6.1")
    ksp("androidx.room:room-compiler:2.6.1")

    // DataStore preferences
    implementation("androidx.datastore:datastore-preferences:1.1.1")

    // Background reliability
    implementation("androidx.work:work-runtime-ktx:2.10.0")

    // Biometric authentication (Face ID / Fingerprint bound to device)
    implementation("androidx.biometric:biometric:1.1.0")
    implementation("androidx.fragment:fragment-ktx:1.8.5")

    // Testing
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.jetbrains.kotlinx:kotlinx-coroutines-test:1.9.0")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
    androidTestImplementation("androidx.compose.ui:ui-test-junit4")
}
`,
  },
  {
    path: 'app/src/main/AndroidManifest.xml',
    language: 'xml',
    summary: 'Minimal offline permissions, SMS receiver, and AccessibilityService declaration',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <!-- Notice: No INTERNET permission. SARIF SAME runs 100% offline. -->
    <uses-permission android:name="android.permission.RECEIVE_SMS" />
    <uses-permission android:name="android.permission.READ_SMS" />
    <uses-permission android:name="android.permission.SEND_SMS" />
    <uses-permission android:name="android.permission.CALL_PHONE" />
    <uses-permission android:name="android.permission.READ_PHONE_STATE" />
    <uses-permission android:name="android.permission.READ_PHONE_NUMBERS" />
    <uses-permission android:name="android.permission.ANSWER_PHONE_CALLS" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_PHONE_CALL" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />
    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />
    <uses-permission android:name="android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS" />
    <uses-permission android:name="android.permission.USE_BIOMETRIC" />

    <uses-feature android:name="android.hardware.telephony" android:required="true" />

    <application
        android:name=".SarifSameApp"
        android:allowBackup="false"
        android:fullBackupContent="false"
        android:label="SARIF SAME"
        android:supportsRtl="false"
        android:theme="@android:style/Theme.Material.NoActionBar">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <!-- Real-time SMS broadcast receiver (requires user-granted RECEIVE_SMS) -->
        <receiver
            android:name=".sms.EdahabSmsReceiver"
            android:exported="true"
            android:permission="android.permission.BROADCAST_SMS">
            <intent-filter android:priority="999">
                <action android:name="android.provider.Telephony.SMS_RECEIVED" />
            </intent-filter>
        </receiver>

        <!-- Restores monitoring schedule after reboot -->
        <receiver
            android:name=".receiver.BootReceiver"
            android:exported="false">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
            </intent-filter>
        </receiver>

        <!-- Optional user-enabled AccessibilityService for multi-step USSD menus -->
        <service
            android:name=".ussd.EdahabUssdAccessibilityService"
            android:exported="true"
            android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE">
            <intent-filter>
                <action android:name="android.accessibilityservice.AccessibilityService" />
            </intent-filter>
            <meta-data
                android:name="android.accessibilityservice"
                android:resource="@xml/accessibility_service_config" />
        </service>
    </application>
</manifest>
`,
  },
  {
    path: 'app/src/main/res/xml/accessibility_service_config.xml',
    language: 'xml',
    summary: 'Restricts AccessibilityService strictly to phone/USSD dialog packages',
    content: `<?xml version="1.0" encoding="utf-8"?>
<accessibility-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:accessibilityEventTypes="typeWindowStateChanged|typeWindowContentChanged"
    android:accessibilityFeedbackType="feedbackGeneric"
    android:accessibilityFlags="flagReportViewIds|flagRetrieveInteractiveWindows"
    android:canRetrieveWindowContent="true"
    android:notificationTimeout="150"
    android:packageNames="com.android.phone,com.android.server.telecom,com.samsung.android.incallui,com.google.android.dialer,com.android.dialer,com.transsion.dialer,com.miui.phone,com.coloros.phone,com.oppo.phone,com.huawei.phone"
    android:description="@string/ussd_accessibility_description" />
`,
  },
  {
    path: 'app/src/main/java/com/sarifsame/edahab/parser/EdahabSmsParser.kt',
    language: 'kotlin',
    summary: 'Dynamic eDahab SMS parser separating USD, SLSH, USD balance, and SLSH balance',
    content: `package com.sarifsame.edahab.parser

import java.math.BigDecimal

enum class BalanceCurrency { USD, SLSH, UNAVAILABLE }

data class ParsedEdahabSms(
    val tix: String,
    val tixPrefix: String,
    val exchangedUsd: BigDecimal,
    val equivalentShilling: BigDecimal?,
    val customerName: String,
    val customerPhone: String,
    val balanceAmount: BigDecimal?,
    val balanceCurrency: BalanceCurrency,
    val usdBalance: BigDecimal?,
    val rawSms: String
)

sealed class SmsParseResult {
    data class Valid(val data: ParsedEdahabSms, val warnings: List<String> = emptyList()) : SmsParseResult()
    data class Rejected(val code: String, val reason: String) : SmsParseResult()
}

object EdahabSmsParser {
    private val USD_UNIT = "(?:USD|US\\\\$|Dollar|Doolar|Doollar|\\\\$)"
    private val SLSH_UNIT = "(?:Shilling|Shilin|Shilings|SLSH|Somaliland\\\\s+Shilling|Sh\\\\.?)"

    private val TIX_REGEX = Regex(
        "\\\\b(?:Tix|Ref)\\\\s*:?\\\\s*([A-Z]{2,4}\\\\d{6}\\\\.\\\\d{4}\\\\.\\\\d{5,12}|[A-Z]{2,4}[A-Z0-9.-]{8,24})\\\\b",
        RegexOption.IGNORE_CASE
    )
    private val USD_FIRST = Regex(
        "(?:lacag\\\\s+dhan|amount)?\\\\s*([\\\\d,]+(?:\\\\.\\\\d+)?)\\\\s*$USD_UNIT\\\\s*(?:oo\\\\s+u\\\\s+dhiganta|equivalent\\\\s+to|=)\\\\s*([\\\\d,]+(?:\\\\.\\\\d+)?)\\\\s*$SLSH_UNIT",
        RegexOption.IGNORE_CASE
    )
    private val SLSH_FIRST = Regex(
        "(?:lacag\\\\s+dhan|amount)?\\\\s*([\\\\d,]+(?:\\\\.\\\\d+)?)\\\\s*$SLSH_UNIT\\\\s*(?:oo\\\\s+u\\\\s+dhiganta|equivalent\\\\s+to|=)\\\\s*([\\\\d,]+(?:\\\\.\\\\d+)?)\\\\s*$USD_UNIT",
        RegexOption.IGNORE_CASE
    )
    private val CUSTOMER_REGEX = Regex(
        "(?:u\\\\s+sar+iftay|for|to|macmiilka)\\\\s+([A-Za-z][A-Za-z0-9/'.\\\\-\\\\s]{2,70}?)\\\\s*\\\\(\\\\s*(\\\\+?\\\\d{6,15})\\\\s*\\\\)",
        RegexOption.IGNORE_CASE
    )
    private val BALANCE_REGEX = Regex(
        "(?:hadhaag(?:aaga|aagu|aga)|haraag(?:aaga|aagu|aga)|balance)\\\\s*(?:waa|:|is)?\\\\s*:?\\\\s*([\\\\d,]+(?:\\\\.\\\\d+)?)\\\\s*($USD_UNIT|$SLSH_UNIT)?",
        RegexOption.IGNORE_CASE
    )

    private fun parseAmount(raw: String): BigDecimal? =
        raw.replace(",", "").trim().toBigDecimalOrNull()?.takeIf { it > BigDecimal.ZERO }

    fun parse(
        rawSms: String,
        sender: String,
        allowedSenders: Set<String>,
        processedTix: Set<String>,
        strictSender: Boolean = true
    ): SmsParseResult {
        val normalized = rawSms.replace(Regex("\\\\s+"), " ").trim()
        if (normalized.length < 20) return SmsParseResult.Rejected("MALFORMED", "Message too short")

        val actKeyRegex = Regex("\\\\bACT-\\\\d{8}-[DA]-[A-F0-9]{16}\\\\b", RegexOption.IGNORE_CASE)
        if (actKeyRegex.containsMatchIn(normalized)) {
            return SmsParseResult.Rejected(
                "ACTIVATION_KEY_SMS",
                "Kani waa Active Key (ACT-...), ma aha SMS sarif — lama dialer-gareynayo."
            )
        }

        if (strictSender) {
            val cleanSender = sender.lowercase().replace(Regex("[^a-z0-9]"), "")
            val ok = allowedSenders.any {
                val target = it.lowercase().replace(Regex("[^a-z0-9]"), "")
                cleanSender.contains(target) || target.contains(cleanSender)
            }
            if (!ok) return SmsParseResult.Rejected("SENDER_REJECTED", "Sender not allowed")
        }

        if (!normalized.contains(Regex("sarrif|sarif|exchange", RegexOption.IGNORE_CASE))) {
            return SmsParseResult.Rejected("NOT_EXCHANGE", "Missing exchange wording")
        }

        val tix = TIX_REGEX.find(normalized)?.groupValues?.get(1)?.trimEnd('.', ',', ';')?.uppercase()
            ?: return SmsParseResult.Rejected("MISSING_TIX", "No valid TIX found")

        if (processedTix.contains(tix)) {
            return SmsParseResult.Rejected("DUPLICATE_TIX", "Already processed: $tix")
        }

        val tixPrefix = tix.takeWhile { it.isLetter() }
        val bodyBeforeBalance = normalized.split(Regex("hadhaag|haraag|balance", RegexOption.IGNORE_CASE))[0]

        val usdFirst = USD_FIRST.find(bodyBeforeBalance)
        val slshFirst = SLSH_FIRST.find(bodyBeforeBalance)

        val exchangedUsd: BigDecimal?
        val equivalentSlsh: BigDecimal?
        when {
            usdFirst != null -> {
                exchangedUsd = parseAmount(usdFirst.groupValues[1])
                equivalentSlsh = parseAmount(usdFirst.groupValues[2])
            }
            slshFirst != null -> {
                equivalentSlsh = parseAmount(slshFirst.groupValues[1])
                exchangedUsd = parseAmount(slshFirst.groupValues[2])
            }
            else -> return SmsParseResult.Rejected("MISSING_USD", "Exchanged USD amount missing")
        }

        if (exchangedUsd == null) return SmsParseResult.Rejected("INVALID_USD", "USD value invalid")

        val customerMatch = CUSTOMER_REGEX.find(bodyBeforeBalance)
            ?: return SmsParseResult.Rejected("MISSING_CUSTOMER", "Customer details missing")

        val customerName = customerMatch.groupValues[1].replace(Regex("\\\\s+"), " ").trim()
        val customerPhone = customerMatch.groupValues[2].removePrefix("+").trim()

        val warnings = mutableListOf<String>()
        val balMatch = BALANCE_REGEX.find(normalized)
        val balAmount = balMatch?.groupValues?.get(1)?.let { parseAmount(it) }
        val balUnit = balMatch?.groupValues?.get(2)?.trim().orEmpty()

        val balanceCurrency = when {
            balUnit.matches(Regex("^$USD_UNIT$", RegexOption.IGNORE_CASE)) -> BalanceCurrency.USD
            balUnit.matches(Regex("^$SLSH_UNIT$", RegexOption.IGNORE_CASE)) -> BalanceCurrency.SLSH
            else -> BalanceCurrency.UNAVAILABLE
        }
        val usdBalance = if (balanceCurrency == BalanceCurrency.USD) balAmount else null
        if (balanceCurrency == BalanceCurrency.SLSH) {
            warnings += "Balance is in SLSH; usdBalance kept null."
        }

        return SmsParseResult.Valid(
            ParsedEdahabSms(
                tix = tix,
                tixPrefix = tixPrefix,
                exchangedUsd = exchangedUsd,
                equivalentShilling = equivalentSlsh,
                customerName = customerName,
                customerPhone = customerPhone,
                balanceAmount = balAmount,
                balanceCurrency = balanceCurrency,
                usdBalance = usdBalance,
                rawSms = rawSms
            ),
            warnings
        )
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/sarifsame/edahab/security/KeystoreCryptoManager.kt',
    language: 'kotlin',
    summary: 'Hardware-backed Android Keystore AES-256-GCM encryption for Admin & Confirmation PINs',
    content: `package com.sarifsame.edahab.security

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

data class EncryptedSecret(val ivBase64: String, val cipherBase64: String)

object KeystoreCryptoManager {
    private const val ANDROID_KEYSTORE = "AndroidKeyStore"
    private const val KEY_ALIAS = "sarif_same_master_pin_key_v1"
    private const val TRANSFORMATION = "AES/GCM/NoPadding"

    private fun getOrCreateKey(): SecretKey {
        val ks = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        (ks.getKey(KEY_ALIAS, null) as? SecretKey)?.let { return it }

        val keyGen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE)
        val spec = KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .setUserAuthenticationRequired(false)
            .build()
        keyGen.init(spec)
        return keyGen.generateKey()
    }

    fun encrypt(plaintext: CharArray): EncryptedSecret {
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey())
        val bytes = String(plaintext).toByteArray(Charsets.UTF_8)
        val encrypted = cipher.doFinal(bytes)
        bytes.fill(0)
        return EncryptedSecret(
            ivBase64 = Base64.encodeToString(cipher.iv, Base64.NO_WRAP),
            cipherBase64 = Base64.encodeToString(encrypted, Base64.NO_WRAP)
        )
    }

    fun decrypt(secret: EncryptedSecret): String {
        val cipher = Cipher.getInstance(TRANSFORMATION)
        val spec = GCMParameterSpec(128, Base64.decode(secret.ivBase64, Base64.NO_WRAP))
        cipher.init(Cipher.DECRYPT_MODE, getOrCreateKey(), spec)
        val plain = cipher.doFinal(Base64.decode(secret.cipherBase64, Base64.NO_WRAP))
        return String(plain, Charsets.UTF_8)
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/sarifsame/edahab/ussd/EdahabUssdAccessibilityService.kt',
    language: 'kotlin',
    summary: 'Safe step-by-step AccessibilityService driver for eDahab 10500# USSD menus',
    content: `package com.sarifsame.edahab.ussd

import android.accessibilityservice.AccessibilityService
import android.os.Bundle
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Automates only verified eDahab USSD prompts when user explicitly enables
 * AccessibilityService and USSD automation.
 *
 * Security rules:
 *  - Never logs Admin PIN.
 *  - Never confirms unknown or tampered recipient/amount dialogs.
 *  - Always uses configured Forwarding Phone and extracted exchanged USD.
 */
class EdahabUssdAccessibilityService : AccessibilityService() {

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        val root = rootInActiveWindow ?: return
        val session = UssdSessionCoordinator.activeSession ?: return

        val screenText = collectText(root)
        val action = UssdSessionCoordinator.decideNextStep(screenText, session) ?: return

        when (action) {
            is UssdAction.SendInput -> {
                val inputNode = findEditText(root) ?: return
                val args = Bundle().apply {
                    putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, action.value)
                }
                inputNode.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
                clickPositiveButton(root)
            }
            is UssdAction.Complete -> {
                UssdSessionCoordinator.completeSession(action.status, action.responseText)
                clickPositiveButton(root)
            }
            is UssdAction.HaltForManual -> {
                UssdSessionCoordinator.pauseForManualApproval(action.reason)
            }
        }
    }

    override fun onInterrupt() {
        UssdSessionCoordinator.pauseForManualApproval("Accessibility service interrupted")
    }

    private fun collectText(node: AccessibilityNodeInfo): String {
        val sb = StringBuilder()
        node.text?.let { sb.append(it).append(' ') }
        for (i in 0 until node.childCount) {
            node.getChild(i)?.let { sb.append(collectText(it)) }
        }
        return sb.toString()
    }

    private fun findEditText(node: AccessibilityNodeInfo): AccessibilityNodeInfo? {
        if (node.className == "android.widget.EditText") return node
        for (i in 0 until node.childCount) {
            node.getChild(i)?.let { findEditText(it)?.let { found -> return found } }
        }
        return null
    }

    private fun clickPositiveButton(node: AccessibilityNodeInfo): Boolean {
        val targets = listOf("send", "ok", "yes", "dir", "haa")
        val text = node.text?.toString()?.lowercase().orEmpty()
        if (node.isClickable && targets.any { text == it }) {
            return node.performAction(AccessibilityNodeInfo.ACTION_CLICK)
        }
        for (i in 0 until node.childCount) {
            node.getChild(i)?.let { if (clickPositiveButton(it)) return true }
        }
        return false
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/sarifsame/edahab/data/TransactionEntity.kt',
    language: 'kotlin',
    summary: 'Room database entity with unique index on TIX reference for duplicate prevention',
    content: `package com.sarifsame.edahab.data

import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(
    tableName = "transactions",
    indices = [Index(value = ["tix"], unique = true)]
)
data class TransactionEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val tix: String,
    val tixPrefix: String,
    val processedAtEpochMs: Long,
    val sender: String,
    val customerName: String,
    val customerPhone: String,
    val forwardingPhone: String,
    val exchangedUsd: String,
    val equivalentShilling: String?,
    val balanceAmount: String?,
    val balanceCurrency: String,
    val usdBalance: String?,
    val rawSms: String,
    val status: String,
    val ussdCode: String = "10500#",
    val ussdResponse: String? = null,
    val failureReason: String? = null,
    val retryCount: Int = 0
)
`,
  },
  {
    path: 'app/src/main/java/com/sarifsame/edahab/security/DeviceIdProvider.kt',
    language: 'kotlin',
    summary: 'Reads real Android phone ANDROID_ID + hardware model hashed with SHA-256 to prevent login on another phone',
    content: `package com.sarifsame.edahab.security

import android.annotation.SuppressLint
import android.content.Context
import android.os.Build
import android.provider.Settings
import java.security.MessageDigest

object DeviceIdProvider {
    @SuppressLint("HardwareIds")
    fun getHardwareDeviceId(context: Context): String {
        val androidId = Settings.Secure.getString(
            context.contentResolver,
            Settings.Secure.ANDROID_ID
        ).orEmpty()
        val raw = listOf(
            "SARIF_SAME_ANDROID_V1",
            androidId,
            Build.MANUFACTURER,
            Build.MODEL,
            Build.BOARD,
            Build.DEVICE
        ).joinToString("|")

        val digest = MessageDigest.getInstance("SHA-256").digest(raw.toByteArray(Charsets.UTF_8))
        val hex = digest.joinToString("") { "%02X".format(it) }
        return "SS-\${hex.substring(0, 4)}-\${hex.substring(4, 8)}-\${hex.substring(8, 12)}"
    }

    fun getDeviceLabel(): String = "\${Build.MANUFACTURER} \${Build.MODEL} (Android \${Build.VERSION.RELEASE})"
}
`,
  },
  {
    path: 'app/src/main/java/com/sarifsame/edahab/security/PermissionsAndAccessibilityManager.kt',
    language: 'kotlin',
    summary: 'Checks and requests all runtime SMS/Phone/Notification permissions plus Accessibility, Overlay, and Battery Unrestricted intents',
    content: `package com.sarifsame.edahab.security

import android.Manifest
import android.annotation.SuppressLint
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.text.TextUtils
import androidx.core.content.ContextCompat
import com.sarifsame.edahab.ussd.EdahabUssdAccessibilityService

object PermissionsAndAccessibilityManager {

    fun requiredRuntimePermissions(): Array<String> {
        val list = mutableListOf(
            Manifest.permission.RECEIVE_SMS,
            Manifest.permission.READ_SMS,
            Manifest.permission.CALL_PHONE,
            Manifest.permission.READ_PHONE_STATE
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            list.add(Manifest.permission.READ_PHONE_NUMBERS)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            list.add(Manifest.permission.POST_NOTIFICATIONS)
        }
        return list.toTypedArray()
    }

    fun optionalRuntimePermissions(): Array<String> = arrayOf(
        Manifest.permission.SEND_SMS,
        Manifest.permission.ANSWER_PHONE_CALLS
    )

    fun hasAllRequiredPermissions(context: Context): Boolean =
        requiredRuntimePermissions().all { perm ->
            ContextCompat.checkSelfPermission(context, perm) == PackageManager.PERMISSION_GRANTED
        }

    fun isAccessibilityServiceEnabled(context: Context): Boolean {
        val expected = ComponentName(context, EdahabUssdAccessibilityService::class.java)
        val enabledServices = Settings.Secure.getString(
            context.contentResolver,
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        ) ?: return false

        val splitter = TextUtils.SimpleStringSplitter(':')
        splitter.setString(enabledServices)
        while (splitter.hasNext()) {
            val component = ComponentName.unflattenFromString(splitter.next())
            if (component != null && component == expected) return true
        }
        return false
    }

    fun isBatteryOptimizationIgnored(context: Context): Boolean {
        val pm = context.getSystemService(Context.POWER_SERVICE) as PowerManager
        return pm.isIgnoringBatteryOptimizations(context.packageName)
    }

    fun canDrawOverlays(context: Context): Boolean = Settings.canDrawOverlays(context)

    fun openAccessibilitySettings(context: Context) {
        context.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        })
    }

    fun openOverlaySettings(context: Context) {
        context.startActivity(
            Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:\${context.packageName}")
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
        )
    }

    @SuppressLint("BatteryLife")
    fun requestIgnoreBatteryOptimizations(context: Context) {
        context.startActivity(
            Intent(
                Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                Uri.parse("package:\${context.packageName}")
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
        )
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/sarifsame/edahab/security/BiometricAuthHelper.kt',
    language: 'kotlin',
    summary: 'Device-bound AndroidX BiometricPrompt helper for Face ID / Fingerprint unlock (User & Admin)',
    content: `package com.sarifsame.edahab.security

import androidx.biometric.BiometricManager
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_STRONG
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_WEAK
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity

/**
 * Authenticates User or Admin with the phone's enrolled Face ID / Fingerprint.
 * Binds strictly to the local device hardware — no biometric data ever leaves the phone.
 */
object BiometricAuthHelper {

    private const val ALLOWED_AUTHENTICATORS = BIOMETRIC_STRONG or BIOMETRIC_WEAK

    fun canAuthenticate(activity: FragmentActivity): Boolean {
        val manager = BiometricManager.from(activity)
        return manager.canAuthenticate(ALLOWED_AUTHENTICATORS) == BiometricManager.BIOMETRIC_SUCCESS
    }

    fun authenticate(
        activity: FragmentActivity,
        title: String = "SARIF SAME — Fur App-ka",
        subtitle: String = "Isticmaal Face ID ama Farahaaga (Fingerprint)",
        negativeButtonText: String = "Cancel",
        onSuccess: () -> Unit,
        onError: (String) -> Unit
    ) {
        if (!canAuthenticate(activity)) {
            onError("Qalabkan ma laha Face ID / Fingerprint diyaar ah.")
            return
        }

        val executor = ContextCompat.getMainExecutor(activity)
        val callback = object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                super.onAuthenticationSucceeded(result)
                onSuccess()
            }

            override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                super.onAuthenticationError(errorCode, errString)
                onError(errString.toString())
            }

            override fun onAuthenticationFailed() {
                super.onAuthenticationFailed()
                onError("Xaqiijinta way fashilantay — dib u isku day.")
            }
        }

        val promptInfo = BiometricPrompt.PromptInfo.Builder()
            .setTitle(title)
            .setSubtitle(subtitle)
            .setNegativeButtonText(negativeButtonText)
            .setAllowedAuthenticators(ALLOWED_AUTHENTICATORS)
            .build()

        BiometricPrompt(activity, executor, callback).authenticate(promptInfo)
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/sarifsame/edahab/ussd/EdahabFifoCallerQueue.kt',
    language: 'kotlin',
    summary: 'Thread-safe FIFO USSD queue with single-flight lock, dial counters, and instant Stop Caller safety',
    content: `package com.sarifsame.edahab.ussd

import java.math.BigDecimal
import java.util.concurrent.ConcurrentLinkedQueue
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger

data class QueuedTransferJob(
    val tix: String,
    val exchangedUsd: BigDecimal,
    val forwardingPhone: String,
    val customerName: String
)

/**
 * Strict FIFO (First-In, First-Out) USSD queue for incoming eDahab exchange SMS.
 * Guarantees:
 *  - Only ONE USSD session runs at a time (single-flight lock).
 *  - New SMS arriving mid-process are safely queued behind the current job.
 *  - Duplicate TIX jobs are ignored.
 *  - stopAll() halts further dialing immediately without losing queued records.
 */
object EdahabFifoCallerQueue {
    private val queue = ConcurrentLinkedQueue<QueuedTransferJob>()
    private val inFlight = AtomicBoolean(false)
    private val running = AtomicBoolean(false)
    private val seenTix = ConcurrentLinkedQueue<String>()

    val sessionDialCount = AtomicInteger(0)
    val sessionSentCount = AtomicInteger(0)

    fun isRunning(): Boolean = running.get()

    fun queueSize(): Int = queue.size

    fun enqueue(job: QueuedTransferJob): Boolean {
        if (seenTix.contains(job.tix)) return false
        seenTix.add(job.tix)
        return queue.offer(job)
    }

    fun startCaller() {
        running.set(true)
    }

    fun stopAll() {
        running.set(false)
        inFlight.set(false)
    }

    fun acquireNextIfIdle(): QueuedTransferJob? {
        if (!running.get()) return null
        if (!inFlight.compareAndSet(false, true)) return null
        val next = queue.poll()
        if (next == null) {
            inFlight.set(false)
            return null
        }
        sessionDialCount.incrementAndGet()
        return next
    }

    fun markCompleted(success: Boolean) {
        if (success) {
            sessionSentCount.incrementAndGet()
        }
        inFlight.set(false)
    }
}
`,
  },
  {
    path: 'SOMALI_INSTALL_GUIDE.md',
    language: 'markdown',
    summary: 'Hagaha rakibaadda, dejinta, iyo ogolaanshaha barnaamijka SARIF SAME (Af-Soomaali)',
    content: `# SARIF SAME — Hagaha Rakibaadda iyo Dejinta (Af-Soomaali)

## 1. Rakibaadda APK-ga
1. Fur Android Studio, soo geli mashruuca **SARIF_SAME**, oo sug Gradle sync.
2. Dooro **Build > Build Bundle(s) / APK(s) > Build APK(s)** si aad u hesho \`app-debug.apk\`.
3. Ku wareeji faylka \`app-debug.apk\` taleefankaaga Android (Android 8.0 ama ka sareeya).
4. Ka daar taleefanka: **Settings > Install unknown apps** oo u ogolow file manager-kaaga.
5. Guji APK-ga oo dhammaystir rakibaadda.

## 2. Dejinta Ugu Horreysa (Setup)
1. Geli **Exchanger Name** (Magaca goobta/sariflaha).
2. Geli **Forwarding Phone** (Lambarka aad doonayso in lacagta USD loogu diro USSD).
   - **DIGNIIN:** Ha gelin lambarka macmiilka. SARIF SAME wuxuu lacagta u diraa oo keliya *Forwarding Phone*.
3. Geli **Admin PIN** (PIN-ka eDahab) iyo **Confirmation PIN** (PIN-ka gudaha app-ka).
   - Labada PIN-ba waxaa lagu qariyaa **Android Keystore (AES-256-GCM)**.

## 3. Furaha Activation-ka
1. Ku geli qaybta **Activation**.
2. Nuqul ka qaado **Device ID** oo u dir maamulaha si uu kuugu soo saaro **Active Key** ku xidhan taleefankaaga.
3. Geli **Admin Key** iyo **Active Key** oo guji **Verify & Activate**.

## 4. Ogolaanshaha Muhiimka ah (Permissions)
- **RECEIVE_SMS / READ_SMS:** Si uu barnaamijku u akhriyo SMS-yada eDahab kaliya.
- **CALL_PHONE:** Si uu u waco koodhka \`10500#\`.
- **USE_BIOMETRIC:** Si User-ka iyo Admin-kuba ugu furaan app-ka **Face ID / Fingerprint** ku xidhan taleefanka.
- **Accessibility Service (SARIF SAME):** Kaliya haddii aad rabto in menu-ga USSD si otomaatig ah loo buuxiyo.
- **Battery Optimization:** Dooro **Unrestricted** si aan Android-ku u xidhin barnaamijka markii shaashaddu damto.

## 5. Badbaadada Lacagta & Safka FIFO
- Barnaamijku marna laba jeer ma diro hal **TIX**, wuxuuna joojiyaa fariimaha **ACT-...** (Active Keys) si aan loo wicin.
- Haddii SMS cusub soo dhaco inta mid hore socdo, wuxuu si nabad ah u galaa **Safka FIFO** (kii soo horreeyay ayaa hor maraya).
- Haddii natiijada USSD noqoto **Unknown**, si otomaatig ah dib uguma noqdo. Marka hore ka hubi hadhaagaaga eDahab.
- Wax xog ah oo shaqsiyadeed ama PIN ah lama diro dibadda — barnaamijku wuxuu ku shaqeeyaa **100% Offline** (ma jiro \`INTERNET\` permission).
`,
  },
  {
    path: 'ANDROID_LIMITATIONS.md',
    language: 'markdown',
    summary: 'Documented Android OS, Play Store, dual-SIM, and eDahab carrier limitations',
    content: `# Known Android & Carrier Limitations

1. **Google Play Restricted Permissions**: \`RECEIVE_SMS\`, \`READ_SMS\`, \`CALL_PHONE\`, and \`AccessibilityService\` automation are heavily restricted on Google Play. For private business deployment across authorized exchanger phones, distribute signed APKs directly (sideload / enterprise MDM).
2. **Multi-Step USSD Automation**: Android's public \`TelephonyManager.sendUssdRequest()\` handles single-shot USSD responses reliably on Android 8+, but does not expose interactive replies across all OEM dialers. Multi-step menu entry (\`10500#\` -> \`1\` -> Forwarding Phone -> USD -> PIN) relies on a user-enabled \`AccessibilityService\`, whose UI node hierarchy varies by OEM (Samsung One UI, Xiaomi MIUI/HyperOS, Tecno HiOS, stock Android).
3. **Dual-SIM Routing**: On some dual-SIM chipsets, \`SubscriptionManager\` overrides default SIM selection correctly, while others ignore subscription hints for USSD dialogs. Always verify the default calling SIM in Android Settings before enabling automation.
4. **OEM Battery Killing**: Aggressive background restrictions on Xiaomi, Oppo, Vivo, and Tecno phones can kill SMS broadcast receivers unless the user disables battery optimization and enables Autostart.
5. **Carrier Wording Changes**: If eDahab changes the exact Somali wording of its exchange SMS or USSD confirmation prompts, unknown prompts are intentionally halted until the parser/menu signatures are updated.
`,
  },
];

export async function downloadAndroidProjectZip(): Promise<void> {
  const zip = new JSZip();
  for (const file of ANDROID_PROJECT_FILES) {
    zip.file(file.path, file.content);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'SARIF_SAME_Android_Kotlin_v1.0.zip';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
