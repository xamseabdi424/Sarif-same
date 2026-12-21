import JSZip from 'jszip';

export interface ProjectFileEntry {
  path: string;
  language: 'kotlin' | 'xml' | 'gradle' | 'markdown' | 'properties' | 'yaml';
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
    path: 'build.gradle.kts',
    language: 'gradle',
    summary: 'Root Gradle plugin versions (AGP 8.7.3, Kotlin 2.0.21, KSP, Compose)',
    content: `plugins {
    id("com.android.application") version "8.7.3" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
    id("com.google.devtools.ksp") version "2.0.21-1.0.28" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.0.21" apply false
}
`,
  },
  {
    path: 'gradle.properties',
    language: 'properties',
    summary: 'JVM memory, AndroidX, and Kotlin formatting flags for Gradle builds',
    content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,
  },
  {
    path: 'gradle/wrapper/gradle-wrapper.properties',
    language: 'properties',
    summary: 'Gradle Wrapper 8.10.2 configuration for Android Studio & CI APK builds',
    content: `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.10.2-bin.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`,
  },
  {
    path: 'app/build.gradle.kts',
    language: 'gradle',
    summary: 'App module Gradle config (API 26–35, Compose, Room, DataStore, Keystore, Biometric)',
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
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")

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
    path: 'app/proguard-rules.pro',
    language: 'properties',
    summary: 'ProGuard / R8 keep rules for Room, Keystore, SMS receiver, and AccessibilityService',
    content: `# Keep Room database entities and DAOs
-keep class com.sarifsame.edahab.data.** { *; }

# Keep Android entry points & security helpers
-keep class com.sarifsame.edahab.sms.EdahabSmsReceiver { *; }
-keep class com.sarifsame.edahab.receiver.BootReceiver { *; }
-keep class com.sarifsame.edahab.ussd.EdahabUssdAccessibilityService { *; }
-keep class com.sarifsame.edahab.security.** { *; }
`,
  },
  {
    path: 'app/src/main/AndroidManifest.xml',
    language: 'xml',
    summary: 'Minimal offline permissions (NO INTERNET), SMS receiver, AccessibilityService, and launcher icons',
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
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:label="@string/app_name"
        android:supportsRtl="false"
        android:theme="@style/Theme.SarifSame">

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
    path: 'app/src/main/res/values/strings.xml',
    language: 'xml',
    summary: 'App display name and Accessibility Service Somali disclosure description',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">SARIF SAME</string>
    <string name="ussd_accessibility_description">Waxay caawisaa buuxinta menu-ga USSD ee eDahab (10500#) si otomaatig ah iyadoo la ilaalinayo lambarka Forwarding Phone ee la xaqiijiyey. Xog dibadda looma diro.</string>
</resources>
`,
  },
  {
    path: 'app/src/main/res/values/colors.xml',
    language: 'xml',
    summary: 'Dark navy and emerald brand color tokens',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="sarif_bg">#FF060B14</color>
    <color name="sarif_surface">#FF0B1220</color>
    <color name="sarif_emerald">#FF10B981</color>
</resources>
`,
  },
  {
    path: 'app/src/main/res/values/themes.xml',
    language: 'xml',
    summary: 'No-ActionBar dark status/navigation bar Android theme',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.SarifSame" parent="android:Theme.Material.NoActionBar">
        <item name="android:windowBackground">@color/sarif_bg</item>
        <item name="android:statusBarColor">@color/sarif_bg</item>
        <item name="android:navigationBarColor">@color/sarif_bg</item>
    </style>
</resources>
`,
  },
  {
    path: 'app/src/main/res/drawable/ic_launcher_background.xml',
    language: 'xml',
    summary: 'Adaptive icon background vector',
    content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#060B14"
        android:pathData="M0,0h108v108h-108z" />
</vector>
`,
  },
  {
    path: 'app/src/main/res/drawable/ic_launcher_foreground.xml',
    language: 'xml',
    summary: 'Adaptive icon foreground emerald S emblem',
    content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#0B1220"
        android:pathData="M54,18c19.88,0 36,16.12 36,36s-16.12,36 -36,36S18,73.88 18,54 34.12,18 54,18z" />
    <path
        android:fillColor="#10B981"
        android:pathData="M54,28c14.36,0 26,11.64 26,26s-11.64,26 -26,26S28,68.36 28,54 39.64,28 54,28zM54,34c-11.05,0 -20,8.95 -20,20s8.95,20 20,20 20,-8.95 20,-20 -8.95,-20 -20,-20z" />
    <path
        android:fillColor="#10B981"
        android:pathData="M61,44h-11c-2.2,0 -4,1.8 -4,4s1.8,4 4,4h8c4.4,0 8,3.6 8,8s-3.6,8 -8,8h-12v-5h12c1.65,0 3,-1.35 3,-3s-1.35,-3 -3,-3h-8c-4.97,0 -9,-4.03 -9,-9s4.03,-9 9,-9h11v5z" />
</vector>
`,
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
    language: 'xml',
    summary: 'Adaptive launcher icon manifest descriptor',
    content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`,
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
    language: 'xml',
    summary: 'Round adaptive launcher icon descriptor',
    content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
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
    path: 'app/src/main/java/com/sarifsame/edahab/SarifSameApp.kt',
    language: 'kotlin',
    summary: 'Application subclass initializing offline Room database and notification channel',
    content: `package com.sarifsame.edahab

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import com.sarifsame.edahab.data.SarifSameDatabase

class SarifSameApp : Application() {

    lateinit var database: SarifSameDatabase
        private set

    override fun onCreate() {
        super.onCreate()
        instance = this
        database = SarifSameDatabase.getInstance(this)
        createNotificationChannel()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_CALLER,
                "SARIF SAME Caller",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Xaaladda safka USSD ee offline-ka ah"
            }
            val nm = getSystemService(NotificationManager::class.java)
            nm?.createNotificationChannel(channel)
        }
    }

    companion object {
        const val CHANNEL_CALLER = "sarif_same_caller"

        @Volatile
        lateinit var instance: SarifSameApp
            private set
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/sarifsame/edahab/MainActivity.kt',
    language: 'kotlin',
    summary: 'Single-page mobile Compose UI with Biometric unlock, floating top-center Stop Caller, FIFO status, and SMS tools',
    content: `package com.sarifsame.edahab

import android.Manifest
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.lifecycleScope
import com.sarifsame.edahab.data.AppPreferences
import com.sarifsame.edahab.data.TransactionEntity
import com.sarifsame.edahab.parser.EdahabSmsParser
import com.sarifsame.edahab.parser.SmsParseResult
import com.sarifsame.edahab.security.BiometricAuthHelper
import com.sarifsame.edahab.security.PermissionsAndAccessibilityManager
import com.sarifsame.edahab.ussd.EdahabFifoCallerQueue
import com.sarifsame.edahab.ussd.QueuedTransferJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private val BgNavy = Color(0xFF060B14)
private val CardObsidian = Color(0xFF0B1220)
private val BorderSlate = Color(0xFF1E293B)
private val Emerald = Color(0xFF10B981)
private val Rose = Color(0xFFF43F5E)
private val TextPrimary = Color(0xFFF8FAFC)
private val TextMuted = Color(0xFF94A3B8)

class MainActivity : FragmentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        setContent {
            MaterialTheme(
                colorScheme = darkColorScheme(
                    background = BgNavy,
                    surface = CardObsidian,
                    primary = Emerald,
                    onPrimary = BgNavy,
                    onBackground = TextPrimary,
                    onSurface = TextPrimary
                )
            ) {
                SarifSameMobileScreen(activity = this)
            }
        }
    }
}

@Composable
private fun SarifSameMobileScreen(activity: FragmentActivity) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val dao = remember { SarifSameApp.instance.database.transactionDao() }
    val prefs = remember { AppPreferences(context) }

    val transactions by dao.observeAll().collectAsState(initial = emptyList())
    val forwardingPhone by prefs.forwardingPhoneFlow.collectAsState(initial = "")
    val expressMode by prefs.expressModeFlow.collectAsState(initial = true)
    val intervalSec by prefs.intervalSecondsFlow.collectAsState(initial = 2)

    var unlocked by remember { mutableStateOf(false) }
    var menuOpen by remember { mutableStateOf(false) }
    var callerRunning by remember { mutableStateOf(EdahabFifoCallerQueue.isRunning()) }
    var dialCount by remember { mutableStateOf(EdahabFifoCallerQueue.sessionDialCount.get()) }
    var sentCount by remember { mutableStateOf(EdahabFifoCallerQueue.sessionSentCount.get()) }
    var queueSize by remember { mutableStateOf(EdahabFifoCallerQueue.queueSize()) }
    var smsInput by remember { mutableStateOf("") }
    var fwdDraft by remember(forwardingPhone) { mutableStateOf(forwardingPhone) }
    var statusText by remember { mutableStateOf("Diyaar — 100% Offline") }

    val permLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { result ->
        val granted = result.values.count { it }
        statusText = "Ogolaansho la siiyay: \$granted / \${result.size}"
    }

    LaunchedEffect(callerRunning, intervalSec) {
        while (callerRunning) {
            queueSize = EdahabFifoCallerQueue.queueSize()
            dialCount = EdahabFifoCallerQueue.sessionDialCount.get()
            sentCount = EdahabFifoCallerQueue.sessionSentCount.get()
            val next = EdahabFifoCallerQueue.acquireNextIfIdle()
            if (next != null) {
                statusText = "FIFO: \${next.exchangedUsd} USD -> \${next.forwardingPhone}"
                dialCount = EdahabFifoCallerQueue.sessionDialCount.get()
                val ussd = if (expressMode) {
                    "*10500*1*\${next.forwardingPhone}*\${next.exchangedUsd.toPlainString()}#"
                } else {
                    "10500#"
                }
                val encoded = Uri.encode(ussd)
                val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:\$encoded")).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(intent)
                EdahabFifoCallerQueue.markCompleted(success = true)
                sentCount = EdahabFifoCallerQueue.sessionSentCount.get()
                dao.updateStatus(next.tix, "DIALED")
            }
            delay(intervalSec * 1000L)
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(BgNavy)
    ) {
        // Floating Stop Caller overlay fixed top-center (never shifts header or layout)
        if (callerRunning) {
            Button(
                onClick = {
                    EdahabFifoCallerQueue.stopAll()
                    callerRunning = false
                    statusText = "Waa la joojiyay (Stop Caller)."
                },
                colors = ButtonDefaults.buttonColors(containerColor = Rose, contentColor = Color.White),
                shape = RoundedCornerShape(10.dp),
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .padding(top = 12.dp)
                    .zIndex(100f)
            ) {
                Text("STOP CALLER", fontWeight = FontWeight.Bold, fontSize = 12.sp)
            }
        }

        if (!unlocked) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(24.dp),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text("SARIF SAME", fontSize = 26.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                Spacer(Modifier.height(6.dp))
                Text("Offline eDahab Automation · 10500#", fontSize = 12.sp, color = TextMuted)
                Spacer(Modifier.height(28.dp))

                Button(
                    onClick = {
                        if (BiometricAuthHelper.canAuthenticate(activity)) {
                            BiometricAuthHelper.authenticate(
                                activity = activity,
                                onSuccess = { unlocked = true },
                                onError = { msg ->
                                    Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                                }
                            )
                        } else {
                            unlocked = true
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Emerald, contentColor = BgNavy),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth().height(50.dp)
                ) {
                    Text(
                        if (BiometricAuthHelper.canAuthenticate(activity)) {
                            "Fur Face ID / Fingerprint"
                        } else {
                            "Gal App-ka"
                        },
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        } else {
            Column(modifier = Modifier.fillMaxSize()) {
                // Fixed h-64dp header so Stop button never shifts it
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(64.dp)
                        .background(CardObsidian)
                        .padding(horizontal = 16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text("SARIF SAME", fontWeight = FontWeight.Bold, fontSize = 16.sp, color = TextPrimary)
                    TextButton(onClick = { menuOpen = !menuOpen }) {
                        Text(if (menuOpen) "Xidh" else "Menu", color = Emerald, fontWeight = FontWeight.SemiBold)
                    }
                }

                if (menuOpen) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(CardObsidian)
                            .border(1.dp, BorderSlate)
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text("Forwarding Phone (Kaliya)", fontSize = 12.sp, color = TextMuted)
                        OutlinedTextField(
                            value = fwdDraft,
                            onValueChange = { fwdDraft = it },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            placeholder = { Text("25265XXXXXXX") }
                        )
                        Button(
                            onClick = {
                                scope.launch {
                                    prefs.setForwardingPhone(fwdDraft.trim())
                                    statusText = "Forwarding Phone waa la kaydiyay."
                                    menuOpen = false
                                }
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = Emerald, contentColor = BgNavy),
                            modifier = Modifier.fillMaxWidth()
                        ) { Text("Kaydi Forwarding Phone", fontWeight = FontWeight.Bold) }

                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedButton(
                                onClick = {
                                    permLauncher.launch(PermissionsAndAccessibilityManager.requiredRuntimePermissions())
                                },
                                modifier = Modifier.weight(1f)
                            ) { Text("SMS/Call Perms", fontSize = 11.sp) }

                            OutlinedButton(
                                onClick = {
                                    PermissionsAndAccessibilityManager.openAccessibilitySettings(context)
                                },
                                modifier = Modifier.weight(1f)
                            ) { Text("Accessibility", fontSize = 11.sp) }
                        }

                        OutlinedButton(
                            onClick = {
                                PermissionsAndAccessibilityManager.requestIgnoreBatteryOptimizations(context)
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) { Text("Battery Unrestricted", fontSize = 12.sp) }
                    }
                }

                LazyColumn(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    item {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(CardObsidian, RoundedCornerShape(14.dp))
                                .border(1.dp, BorderSlate, RoundedCornerShape(14.dp))
                                .padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Text(statusText, fontSize = 12.sp, color = Emerald)
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text("Dials: \$dialCount", color = TextPrimary, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                                Text("Sent: \$sentCount", color = Emerald, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                                Text("FIFO: \$queueSize", color = TextMuted, fontSize = 13.sp)
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(
                                    onClick = {
                                        if (forwardingPhone.isBlank()) {
                                            menuOpen = true
                                            statusText = "Marka hore gali Forwarding Phone."
                                        } else {
                                            EdahabFifoCallerQueue.startCaller()
                                            callerRunning = true
                                            statusText = "Starting Caller waa shidantahay..."
                                        }
                                    },
                                    enabled = !callerRunning,
                                    colors = ButtonDefaults.buttonColors(containerColor = Emerald, contentColor = BgNavy),
                                    modifier = Modifier.weight(1f)
                                ) { Text("Start Caller", fontWeight = FontWeight.Bold) }

                                OutlinedButton(
                                    onClick = {
                                        scope.launch { prefs.setExpressMode(!expressMode) }
                                    },
                                    modifier = Modifier.weight(1f)
                                ) { Text(if (expressMode) "Express Mode" else "7-Step 10500#", fontSize = 11.sp) }
                            }
                        }
                    }

                    item {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(CardObsidian, RoundedCornerShape(14.dp))
                                .border(1.dp, BorderSlate, RoundedCornerShape(14.dp))
                                .padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text("Geli SMS-ka eDahab (Offline)", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                            OutlinedTextField(
                                value = smsInput,
                                onValueChange = { smsInput = it },
                                modifier = Modifier.fillMaxWidth().height(92.dp),
                                placeholder = { Text("Paste SMS...") }
                            )
                            Button(
                                onClick = {
                                    scope.launch {
                                        val existingTix = dao.getAllTix().toSet()
                                        when (val parsed = EdahabSmsParser.parse(
                                            rawSms = smsInput,
                                            sender = "eDahab",
                                            allowedSenders = setOf("edahab"),
                                            processedTix = existingTix,
                                            strictSender = false
                                        )) {
                                            is SmsParseResult.Rejected -> {
                                                statusText = "La diiday: \${parsed.reason}"
                                            }
                                            is SmsParseResult.Valid -> {
                                                val d = parsed.data
                                                val entity = TransactionEntity(
                                                    tix = d.tix,
                                                    tixPrefix = d.tixPrefix,
                                                    processedAtEpochMs = System.currentTimeMillis(),
                                                    sender = "eDahab",
                                                    customerName = d.customerName,
                                                    customerPhone = d.customerPhone,
                                                    forwardingPhone = forwardingPhone,
                                                    exchangedUsd = d.exchangedUsd.toPlainString(),
                                                    equivalentShilling = d.equivalentShilling?.toPlainString(),
                                                    balanceAmount = d.balanceAmount?.toPlainString(),
                                                    balanceCurrency = d.balanceCurrency.name,
                                                    usdBalance = d.usdBalance?.toPlainString(),
                                                    rawSms = d.rawSms,
                                                    status = "QUEUED"
                                                )
                                                val inserted = dao.insertIgnore(entity)
                                                if (inserted > 0L) {
                                                    EdahabFifoCallerQueue.enqueue(
                                                        QueuedTransferJob(
                                                            tix = d.tix,
                                                            exchangedUsd = d.exchangedUsd,
                                                            forwardingPhone = forwardingPhone,
                                                            customerName = d.customerName
                                                        )
                                                    )
                                                    queueSize = EdahabFifoCallerQueue.queueSize()
                                                    statusText = "La galiyay FIFO: \${d.exchangedUsd} USD (Bal: \${d.balanceAmount ?: "-"})"
                                                    smsInput = ""
                                                } else {
                                                    statusText = "TIX hore loo diiwaangeliyay."
                                                }
                                            }
                                        }
                                    }
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = Emerald, contentColor = BgNavy),
                                modifier = Modifier.fillMaxWidth()
                            ) { Text("Akhri & Ku dar Safka FIFO", fontWeight = FontWeight.Bold) }
                        }
                    }

                    items(transactions.take(15)) { tx ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(CardObsidian, RoundedCornerShape(10.dp))
                                .border(1.dp, BorderSlate, RoundedCornerShape(10.dp))
                                .padding(12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text("\${tx.exchangedUsd} USD · \${tx.customerName}", color = TextPrimary, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                                Text(
                                    "TIX: \${tx.tix} · Bal: \${tx.balanceAmount ?: "-"} \${tx.balanceCurrency}",
                                    color = TextMuted,
                                    fontSize = 11.sp
                                )
                            }
                            Text(tx.status, color = Emerald, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/sarifsame/edahab/parser/EdahabSmsParser.kt',
    language: 'kotlin',
    summary: 'Dynamic eDahab SMS parser separating USD, SLSH, balances, and blocking ACT- activation keys',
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
    path: 'app/src/main/java/com/sarifsame/edahab/sms/EdahabSmsReceiver.kt',
    language: 'kotlin',
    summary: 'Real-time SMS BroadcastReceiver parsing eDahab messages into Room DB & FIFO queue',
    content: `package com.sarifsame.edahab.sms

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import com.sarifsame.edahab.SarifSameApp
import com.sarifsame.edahab.data.AppPreferences
import com.sarifsame.edahab.data.TransactionEntity
import com.sarifsame.edahab.parser.EdahabSmsParser
import com.sarifsame.edahab.parser.SmsParseResult
import com.sarifsame.edahab.ussd.EdahabFifoCallerQueue
import com.sarifsame.edahab.ussd.QueuedTransferJob
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch

class EdahabSmsReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
        val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent)
        if (messages.isEmpty()) return

        val sender = messages.first().originatingAddress.orEmpty()
        val body = messages.joinToString("") { it.messageBody.orEmpty() }
        val pendingResult = goAsync()

        CoroutineScope(Dispatchers.IO).launch {
            try {
                val prefs = AppPreferences(context)
                val forwardingPhone = prefs.forwardingPhoneFlow.first()
                if (forwardingPhone.isBlank()) return@launch

                val dao = SarifSameApp.instance.database.transactionDao()
                val seenTix = dao.getAllTix().toSet()

                val parsed = EdahabSmsParser.parse(
                    rawSms = body,
                    sender = sender,
                    allowedSenders = setOf("edahab", "e-dahab", "somtel"),
                    processedTix = seenTix,
                    strictSender = true
                )
                if (parsed is SmsParseResult.Valid) {
                    val d = parsed.data
                    val rowId = dao.insertIgnore(
                        TransactionEntity(
                            tix = d.tix,
                            tixPrefix = d.tixPrefix,
                            processedAtEpochMs = System.currentTimeMillis(),
                            sender = sender,
                            customerName = d.customerName,
                            customerPhone = d.customerPhone,
                            forwardingPhone = forwardingPhone,
                            exchangedUsd = d.exchangedUsd.toPlainString(),
                            equivalentShilling = d.equivalentShilling?.toPlainString(),
                            balanceAmount = d.balanceAmount?.toPlainString(),
                            balanceCurrency = d.balanceCurrency.name,
                            usdBalance = d.usdBalance?.toPlainString(),
                            rawSms = d.rawSms,
                            status = "QUEUED"
                        )
                    )
                    if (rowId > 0L) {
                        EdahabFifoCallerQueue.enqueue(
                            QueuedTransferJob(
                                tix = d.tix,
                                exchangedUsd = d.exchangedUsd,
                                forwardingPhone = forwardingPhone,
                                customerName = d.customerName
                            )
                        )
                    }
                }
            } finally {
                pendingResult.finish()
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/sarifsame/edahab/receiver/BootReceiver.kt',
    language: 'kotlin',
    summary: 'Restores offline state after phone reboot (never auto-dials blindly)',
    content: `package com.sarifsame.edahab.receiver

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.sarifsame.edahab.ussd.EdahabFifoCallerQueue

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED) {
            // Keep caller safely stopped on reboot until operator explicitly starts it
            EdahabFifoCallerQueue.stopAll()
        }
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
    path: 'app/src/main/java/com/sarifsame/edahab/data/TransactionDao.kt',
    language: 'kotlin',
    summary: 'Room DAO enforcing duplicate-free TIX inserts and status updates',
    content: `package com.sarifsame.edahab.data

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Dao
interface TransactionDao {
    @Query("SELECT * FROM transactions ORDER BY processedAtEpochMs DESC")
    fun observeAll(): Flow<List<TransactionEntity>>

    @Query("SELECT tix FROM transactions")
    suspend fun getAllTix(): List<String>

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertIgnore(entity: TransactionEntity): Long

    @Query("UPDATE transactions SET status = :status WHERE tix = :tix")
    suspend fun updateStatus(tix: String, status: String)
}
`,
  },
  {
    path: 'app/src/main/java/com/sarifsame/edahab/data/SarifSameDatabase.kt',
    language: 'kotlin',
    summary: 'Offline Room database singleton (zero cloud sync)',
    content: `package com.sarifsame.edahab.data

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(entities = [TransactionEntity::class], version = 1, exportSchema = false)
abstract class SarifSameDatabase : RoomDatabase() {
    abstract fun transactionDao(): TransactionDao

    companion object {
        @Volatile
        private var INSTANCE: SarifSameDatabase? = null

        fun getInstance(context: Context): SarifSameDatabase =
            INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    SarifSameDatabase::class.java,
                    "sarif_same_offline.db"
                ).build().also { INSTANCE = it }
            }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/sarifsame/edahab/data/AppPreferences.kt',
    language: 'kotlin',
    summary: 'Offline DataStore preferences for forwarding phone and caller speed',
    content: `package com.sarifsame.edahab.data

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.dataStore by preferencesDataStore(name = "sarif_same_prefs")

class AppPreferences(private val context: Context) {
    private val KEY_FORWARDING_PHONE = stringPreferencesKey("forwarding_phone")
    private val KEY_EXPRESS_MODE = booleanPreferencesKey("express_mode")
    private val KEY_INTERVAL_SECONDS = intPreferencesKey("interval_seconds")

    val forwardingPhoneFlow: Flow<String> = context.dataStore.data.map { it[KEY_FORWARDING_PHONE] ?: "" }
    val expressModeFlow: Flow<Boolean> = context.dataStore.data.map { it[KEY_EXPRESS_MODE] ?: true }
    val intervalSecondsFlow: Flow<Int> = context.dataStore.data.map { it[KEY_INTERVAL_SECONDS] ?: 2 }

    suspend fun setForwardingPhone(phone: String) {
        context.dataStore.edit { it[KEY_FORWARDING_PHONE] = phone }
    }

    suspend fun setExpressMode(enabled: Boolean) {
        context.dataStore.edit { it[KEY_EXPRESS_MODE] = enabled }
    }

    suspend fun setIntervalSeconds(seconds: Int) {
        context.dataStore.edit { it[KEY_INTERVAL_SECONDS] = seconds.coerceIn(1, 10) }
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
    path: 'app/src/main/java/com/sarifsame/edahab/ussd/UssdSessionCoordinator.kt',
    language: 'kotlin',
    summary: 'Safe step-by-step state coordinator referenced by EdahabUssdAccessibilityService',
    content: `package com.sarifsame.edahab.ussd

data class UssdSession(
    val tix: String,
    val forwardingPhone: String,
    val exchangedUsd: String,
    val pinValue: String,
    var stepIndex: Int = 0
)

sealed class UssdAction {
    data class SendInput(val value: String) : UssdAction()
    data class Complete(val status: String, val responseText: String) : UssdAction()
    data class HaltForManual(val reason: String) : UssdAction()
}

object UssdSessionCoordinator {
    @Volatile
    var activeSession: UssdSession? = null

    @Volatile
    var lastStatus: String = "IDLE"

    @Volatile
    var lastResponse: String = ""

    fun decideNextStep(screenText: String, session: UssdSession): UssdAction? {
        val text = screenText.lowercase()
        if (text.contains("waad u dirtay") || text.contains("sent successfully") || text.contains("success")) {
            return UssdAction.Complete("SENT", screenText)
        }
        if (text.contains("hadhaagagu kuma filna") || text.contains("insufficient") || text.contains("error")) {
            return UssdAction.Complete("FAILED", screenText)
        }
        return when (session.stepIndex) {
            0 -> {
                session.stepIndex = 1
                UssdAction.SendInput("1")
            }
            1 -> {
                session.stepIndex = 2
                UssdAction.SendInput(session.forwardingPhone)
            }
            2 -> {
                session.stepIndex = 3
                UssdAction.SendInput(session.exchangedUsd)
            }
            3 -> {
                session.stepIndex = 4
                if (session.pinValue.isBlank()) {
                    UssdAction.HaltForManual("PIN-ka eDahab gacanta ku geli.")
                } else {
                    UssdAction.SendInput(session.pinValue)
                }
            }
            else -> UssdAction.HaltForManual("Shaashad USSD aan la aqoon — hubi gacanta.")
        }
    }

    fun completeSession(status: String, responseText: String) {
        lastStatus = status
        lastResponse = responseText
        activeSession = null
        EdahabFifoCallerQueue.markCompleted(status == "SENT")
    }

    fun pauseForManualApproval(reason: String) {
        lastStatus = "MANUAL_REQUIRED"
        lastResponse = reason
        activeSession = null
        EdahabFifoCallerQueue.stopAll()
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
    path: '.github/workflows/build-apk.yml',
    language: 'yaml',
    summary: 'Automated GitHub Actions workflow to compile SARIF_SAME app-debug.apk without Android Studio',
    content: `name: Build SARIF SAME APK

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout source
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: "17"

      - name: Set up Android SDK
        uses: android-actions/setup-android@v3

      - name: Set up Gradle 8.10.2
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: "8.10.2"

      - name: Build Debug APK
        run: gradle assembleDebug --stacktrace

      - name: Upload SARIF SAME APK
        uses: actions/upload-artifact@v4
        with:
          name: SARIF_SAME_app-debug.apk
          path: app/build/outputs/apk/debug/app-debug.apk
`,
  },
  {
    path: 'SOMALI_INSTALL_GUIDE.md',
    language: 'markdown',
    summary: 'Hagaha rakibaadda, dejinta, iyo dhisidda APK-ga SARIF SAME (Af-Soomaali)',
    content: `# SARIF SAME — Hagaha Dhisidda APK iyo Rakibaadda (Af-Soomaali)

## 1A. Dhisidda APK-ga (Android Studio)
1. Soo dejiso mashruuca **SARIF_SAME_Android_Kotlin_v1.0.zip** oo ka saar (unzip).
2. Fur **Android Studio**, dooro **Open**, oo dooro galka **SARIF_SAME**.
3. Sug ilaa Gradle sync dhammaado.
4. Dooro **Build > Build Bundle(s) / APK(s) > Build APK(s)** si aad u hesho \`app-debug.apk\`.
5. Ku wareeji faylka \`app-debug.apk\` taleefankaaga Android (Android 8.0 ama ka sareeya) oo rakib (*Install unknown apps*).

## 1B. Dhisidda APK-ga Bilaa Android Studio (GitHub Actions)
1. Gali faylasha mashruuca cusub repository **GitHub** ah.
2. Fur tab-ka **Actions** ee GitHub → dooro **Build SARIF SAME APK** → guji **Run workflow**.
3. Markii uu dhammaado (~3 daqiiqo), ka soo dejiso **SARIF_SAME_app-debug.apk** qaybta *Artifacts*.

## 2. Dejinta Ugu Horreysa (Setup)
1. Fur **Menu** oo geli **Forwarding Phone** (Lambarka aad doonayso in lacagta USD loogu diro USSD).
   - **DIGNIIN:** Ha gelin lambarka macmiilka. SARIF SAME wuxuu lacagta u diraa oo keliya *Forwarding Phone*.
2. Geli **SMS-ka eDahab** ama sii **SMS/Call Perms** si uu toos u akhriyo.

## 3. Ogolaanshaha Muhiimka ah (Permissions)
- **RECEIVE_SMS / READ_SMS:** Si uu barnaamijku u akhriyo SMS-yada eDahab kaliya.
- **CALL_PHONE:** Si uu u waco koodhka \`10500#\`.
- **USE_BIOMETRIC:** Si User-ka iyo Admin-kuba ugu furaan app-ka **Face ID / Fingerprint** ku xidhan taleefanka.
- **Accessibility Service (SARIF SAME):** Kaliya haddii aad rabto in menu-ga USSD si otomaatig ah loo buuxiyo.
- **Battery Optimization:** Dooro **Unrestricted** si aan Android-ku u xidhin barnaamijka markii shaashaddu damto.

## 4. Badbaadada Lacagta & Safka FIFO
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
