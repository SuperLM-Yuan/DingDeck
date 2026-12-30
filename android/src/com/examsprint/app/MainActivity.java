package com.examsprint.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.DialogInterface;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.speech.tts.TextToSpeech;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.security.KeyStore;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.URL;
import java.net.URLEncoder;
import org.json.JSONArray;
import org.json.JSONObject;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

public class MainActivity extends Activity implements TextToSpeech.OnInitListener {
    private WebView webView;
    private static final int PICK_MATERIAL = 3406;
    private ValueCallback<Uri[]> fileSelection;
    private volatile boolean suppressSelectionActionMode = false;

    @Override
    public void onActionModeStarted(android.view.ActionMode mode) {
        super.onActionModeStarted(mode);
        if (suppressSelectionActionMode && mode != null) {
            mode.finish();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == PICK_MATERIAL && fileSelection != null) {
            Uri[] results = null;
            if (resultCode == RESULT_OK && data != null) {
                java.util.ArrayList<Uri> list = new java.util.ArrayList<>();
                android.content.ClipData clip = data.getClipData();
                if (clip != null && clip.getItemCount() > 0) {
                    for (int i = 0; i < clip.getItemCount(); i++) {
                        Uri u = clip.getItemAt(i).getUri();
                        if (u != null && ("content".equals(u.getScheme()) || "file".equals(u.getScheme()))) {
                            list.add(u);
                        }
                    }
                } else {
                    Uri uri = data.getData();
                    if (uri != null && ("content".equals(uri.getScheme()) || "file".equals(uri.getScheme()))) {
                        list.add(uri);
                    }
                }
                if (!list.isEmpty()) {
                    results = list.toArray(new Uri[0]);
                } else {
                    results = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
                }
            }
            fileSelection.onReceiveValue(results);
            fileSelection = null;
        }
    }
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private long lastBackPress = 0L;

    // 原生 PCM 音效引擎（不依赖 WebView 首次触屏解锁，开屏直接按音量下键也能 0ms 清脆“叮！”）
    private static final int SFX_RATE = 44100;
    private final ExecutorService sfxExecutor = Executors.newCachedThreadPool();
    private final Object sfxLock = new Object();
    private AudioTrack activeTrack;
    private short[] pcmOk, pcmMid, pcmNo, pcmFlip;

    // 音量下键 & 音量上键 状态机：
    //   volRawHoldMode = true  (④ 单按与长按): 0ms 转发原始 ACTION_DOWN / ACTION_UP 给 JS 统一按阶段时长实时高亮与松手确认
    //   volRawHoldMode = false (③ 单、二、三击):
    //     choiceVolMode = 0: 常规刷词/非选择题（320ms 1/2/3击识别）
    //     choiceVolMode = 1: 选择题不分组单多击（每次按下 0ms 即时转发 JS，由底部蓝条蓄满确认）
    //     choiceVolMode = 2: 选择题自动分组根节点（按下 0ms 即时框选放大分组）
    //     choiceVolMode = 3: 选择题自动分组聚焦内（短按松手 0ms 即选，长按 380ms 逐级退回）
    private volatile boolean volumeKeyEnabled = true;
    private volatile boolean volRawHoldMode = true;
    private volatile int choiceVolMode = 0;
    private int rawHoldActiveKey = 0;
    private int choiceHoldActiveKey = 0;
    private boolean choiceHoldTriggered = false;
    private int volDownTapCount = 0;
    private int volUpTapCount = 0;

    // 华为 M-Pencil / 通用手写笔双击适配（HarmonyOS 4.2 MatePad Pro keycode 718 / Android 14 KEYCODE_STYLUS_BUTTON_* / MotionEvent 侧键）
    private volatile boolean stylusDoubleTapEnabled = true;
    private long lastStylusDoubleTapAt = 0L;
    private float lastStylusNormX = -1f;
    private float lastStylusNormY = -1f;
    private long lastStylusSeenAt = 0L;
    private int lastStylusMotionBtns = 0;
    private volatile String lastStylusDebugInfo = "";
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Runnable choiceHoldBacktrackRunnable = new Runnable() {
        @Override
        public void run() {
            if (choiceVolMode == 3 && choiceHoldActiveKey != 0) {
                choiceHoldTriggered = true;
                final String holdDir = (choiceHoldActiveKey == KeyEvent.KEYCODE_VOLUME_UP) ? "up" : "down";
                if (webView != null) {
                    webView.evaluateJavascript("window.__onChoiceBacktrack && window.__onChoiceBacktrack('vol','" + holdDir + "');", null);
                }
            }
        }
    };
    private final Runnable volDownCommitRunnable = new Runnable() {
        @Override
        public void run() {
            final int count = volDownTapCount;
            volDownTapCount = 0;
            if (count > 0 && webView != null) {
                webView.evaluateJavascript(
                        "window.__onVolumeDownTap && window.__onVolumeDownTap(" + count + ");",
                        null
                );
            }
        }
    };
    private final Runnable volUpCommitRunnable = new Runnable() {
        @Override
        public void run() {
            final int count = volUpTapCount;
            volUpTapCount = 0;
            if (count > 0 && webView != null) {
                webView.evaluateJavascript(
                        "window.__onVolumeUpTap && window.__onVolumeUpTap(" + count + ");",
                        null
                );
            }
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window win = getWindow();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            win.setStatusBarColor(Color.parseColor("#1F4E79"));
        }

        tts = new TextToSpeech(this, this);
        initNativeSfx();

        // 外层容器开启 fitsSystemWindows，彻底防止顶部标题栏被灵动岛/状态栏遮挡！
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#1F4E79"));
        root.setFitsSystemWindows(true);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#F3F6FA"));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);

        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setAllowFileAccess(true);
        ws.setAllowContentAccess(true);
        ws.setAllowFileAccessFromFileURLs(true);
        ws.setAllowUniversalAccessFromFileURLs(true);
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setBuiltInZoomControls(false);
        ws.setDisplayZoomControls(false);
        ws.setUseWideViewPort(true);
        ws.setLoadWithOverviewMode(true);
        ws.setCacheMode(WebSettings.LOAD_DEFAULT);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                // The native bridge belongs only to the packaged app.
                return !"file:///android_asset/web/index.html".equals(url);
            }

            private WebResourceResponse interceptLocalVisual(String url) {
                if (url == null || !url.startsWith("https://local.dingdeck/word_scenes/")) return null;
                try {
                    String rawName = url.substring("https://local.dingdeck/word_scenes/".length());
                    int q = rawName.indexOf('?');
                    if (q >= 0) rawName = rawName.substring(0, q);
                    String safe = new File(java.net.URLDecoder.decode(rawName, "UTF-8")).getName();
                    File f = new File(new File(getFilesDir(), "word_scenes"), safe);
                    if (f.exists() && f.isFile()) {
                        String mime = safe.endsWith(".png") ? "image/png" : (safe.endsWith(".jpg") || safe.endsWith(".jpeg") ? "image/jpeg" : "image/webp");
                        return new WebResourceResponse(mime, null, new FileInputStream(f));
                    }
                } catch (Exception ignored) {
                }
                return null;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP && request != null && request.getUrl() != null) {
                    WebResourceResponse r = interceptLocalVisual(request.getUrl().toString());
                    if (r != null) return r;
                }
                return super.shouldInterceptRequest(view, request);
            }

            @SuppressWarnings("deprecation")
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, String url) {
                WebResourceResponse r = interceptLocalVisual(url);
                if (r != null) return r;
                return super.shouldInterceptRequest(view, url);
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileSelection != null) fileSelection.onReceiveValue(null);
                fileSelection = callback;
                boolean allowMultiple = (params == null || params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                Intent picker = new Intent(Intent.ACTION_GET_CONTENT);
                picker.addCategory(Intent.CATEGORY_OPENABLE);
                picker.setType("*/*");
                picker.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                if (allowMultiple) {
                    picker.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                }
                Intent launchIntent = Intent.createChooser(
                        picker,
                        allowMultiple ? "选择文件（文件管理直接多选 · 最近列表长按多选）" : "选择文件"
                );
                try {
                    startActivityForResult(launchIntent, PICK_MATERIAL);
                } catch (android.content.ActivityNotFoundException e) {
                    Intent fallback = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    fallback.addCategory(Intent.CATEGORY_OPENABLE);
                    fallback.setType("*/*");
                    if (allowMultiple) fallback.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    try {
                        startActivityForResult(fallback, PICK_MATERIAL);
                    } catch (android.content.ActivityNotFoundException e2) {
                        callback.onReceiveValue(null);
                        fileSelection = null;
                        Toast.makeText(MainActivity.this, "请安装文件选择器或使用粘贴导入", Toast.LENGTH_SHORT).show();
                    }
                }
                return true;
            }

            @Override
            public boolean onJsAlert(WebView view, String url, String message, final JsResult result) {
                new AlertDialog.Builder(MainActivity.this)
                        .setTitle("提示")
                        .setMessage(message)
                        .setPositiveButton("确定", new DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(DialogInterface dialog, int which) {
                                result.confirm();
                            }
                        })
                        .setCancelable(false)
                        .show();
                return true;
            }

            @Override
            public boolean onJsConfirm(WebView view, String url, String message, final JsResult result) {
                new AlertDialog.Builder(MainActivity.this)
                        .setTitle("请确认")
                        .setMessage(message)
                        .setPositiveButton("确定", new DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(DialogInterface dialog, int which) {
                                result.confirm();
                            }
                        })
                        .setNegativeButton("取消", new DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(DialogInterface dialog, int which) {
                                result.cancel();
                            }
                        })
                        .setOnCancelListener(new DialogInterface.OnCancelListener() {
                            @Override
                            public void onCancel(DialogInterface dialog) {
                                result.cancel();
                            }
                        })
                        .show();
                return true;
            }
        });

        webView.addJavascriptInterface(new AndroidBridge(), "AndroidBridge");

        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
        ));
        setContentView(root);
        webView.loadUrl("file:///android_asset/web/index.html");
    }

    private void recordStylusPointer(MotionEvent ev) {
        if (ev == null || webView == null || ev.getPointerCount() <= 0) return;
        int tool = ev.getToolType(0);
        if (tool != MotionEvent.TOOL_TYPE_STYLUS && tool != MotionEvent.TOOL_TYPE_ERASER) return;
        int w = webView.getWidth();
        int h = webView.getHeight();
        if (w <= 0 || h <= 0) return;
        int[] loc = new int[2];
        webView.getLocationOnScreen(loc);
        float nx = (ev.getRawX() - loc[0]) / (float) w;
        float ny = (ev.getRawY() - loc[1]) / (float) h;
        lastStylusNormX = Math.max(0f, Math.min(1f, nx));
        lastStylusNormY = Math.max(0f, Math.min(1f, ny));
        lastStylusSeenAt = System.currentTimeMillis();
    }

    private void triggerStylusDoubleTap(final String srcTag) {
        if (!stylusDoubleTapEnabled || webView == null) return;
        long now = SystemClock.uptimeMillis();
        // 华为 M-Pencil 笔身双击（keycode 718）经常在 20~70ms 内连发两次脉冲，300ms 防抖确保 1 次物理双击只触发 1 次！
        if (now - lastStylusDoubleTapAt < 300L) return;
        lastStylusDoubleTapAt = now;
        final boolean hasFreshPos = (System.currentTimeMillis() - lastStylusSeenAt) < 15000L && lastStylusNormX >= 0f && lastStylusNormY >= 0f;
        final String sx = hasFreshPos ? String.format(Locale.US, "%.4f", lastStylusNormX) : "-1";
        final String sy = hasFreshPos ? String.format(Locale.US, "%.4f", lastStylusNormY) : "-1";
        final String safeTag = (srcTag == null ? "stylus" : srcTag.replaceAll("[^a-zA-Z0-9_\\-]", ""));
        webView.evaluateJavascript(
                "window.__onStylusDoubleTap && window.__onStylusDoubleTap(" + sx + "," + sy + ",'" + safeTag + "');",
                null
        );
    }

    private boolean isStylusDoubleTapKey(KeyEvent event) {
        if (event == null) return false;
        int code = event.getKeyCode();
        // 绝不拦截系统按键或音量键
        if (code == KeyEvent.KEYCODE_VOLUME_UP || code == KeyEvent.KEYCODE_VOLUME_DOWN
                || code == KeyEvent.KEYCODE_BACK || code == KeyEvent.KEYCODE_HOME
                || code == KeyEvent.KEYCODE_POWER || code == KeyEvent.KEYCODE_APP_SWITCH
                || code == KeyEvent.KEYCODE_MENU || code == KeyEvent.KEYCODE_CAMERA) {
            return false;
        }
        int scan = event.getScanCode();
        // 1) 华为 MatePad / HarmonyOS M-Pencil 专属双击码 718（及扩展 719/720）
        // 2) Android 14+ 标准手写笔按键码 308~311 (KEYCODE_STYLUS_BUTTON_PRIMARY/SECONDARY/TERTIARY/TAIL)
        // 3) Linux evdev 手写笔侧键扫描码 329/331/332 (BTN_STYLUS3 / BTN_STYLUS / BTN_STYLUS2) 或 718
        if (code == 718 || code == 719 || code == 720
                || (code >= 308 && code <= 311)
                || scan == 718 || scan == 329 || scan == 331 || scan == 332) {
            return true;
        }
        // 4) 来自手写笔设备（SOURCE_STYLUS / SOURCE_BLUETOOTH_STYLUS 或设备名含 pencil/stylus/m-pen）的自定义/F19-F22 键
        int src = event.getSource();
        boolean isStylusSrc = ((src & InputDevice.SOURCE_STYLUS) == InputDevice.SOURCE_STYLUS)
                || ((src & InputDevice.SOURCE_BLUETOOTH_STYLUS) == InputDevice.SOURCE_BLUETOOTH_STYLUS);
        String devName = "";
        try {
            InputDevice dev = event.getDevice();
            if (dev != null && dev.getName() != null) {
                devName = dev.getName().toLowerCase(Locale.US);
                if (devName.contains("pencil") || devName.contains("stylus") || devName.contains("m-pen") || devName.contains("huawei_pen")) {
                    isStylusSrc = true;
                }
            }
        } catch (Exception ignored) {
        }
        if (isStylusSrc) {
            lastStylusDebugInfo = "code=" + code + " scan=" + scan + " src=" + src + " dev=" + devName;
            if (code == KeyEvent.KEYCODE_UNKNOWN || code >= 700
                    || (code >= 149 && code <= 152)) { // F19~F22 / custom OEM code
                return true;
            }
        }
        return false;
    }

    private boolean handleStylusMotionButtons(MotionEvent ev) {
        if (ev == null) return false;
        recordStylusPointer(ev);
        if (!stylusDoubleTapEnabled) return false;
        int tool = ev.getPointerCount() > 0 ? ev.getToolType(0) : MotionEvent.TOOL_TYPE_UNKNOWN;
        if (tool != MotionEvent.TOOL_TYPE_STYLUS && tool != MotionEvent.TOOL_TYPE_ERASER) {
            lastStylusMotionBtns = 0;
            return false;
        }
        int action = ev.getActionMasked();
        int btns = ev.getButtonState();
        final int stylusMask = MotionEvent.BUTTON_STYLUS_PRIMARY | MotionEvent.BUTTON_STYLUS_SECONDARY;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                && (action == MotionEvent.ACTION_BUTTON_PRESS || action == MotionEvent.ACTION_BUTTON_RELEASE)) {
            int ab = ev.getActionButton();
            if ((ab & stylusMask) != 0) {
                if (action == MotionEvent.ACTION_BUTTON_PRESS) {
                    lastStylusDebugInfo = "motion_action_btn=" + ab;
                    triggerStylusDoubleTap("motion_btn_" + ab);
                }
                return true;
            }
        }
        int newlyPressed = (btns & stylusMask) & ~lastStylusMotionBtns;
        lastStylusMotionBtns = (btns & stylusMask);
        if (newlyPressed != 0) {
            lastStylusDebugInfo = "motion_state_btn=" + newlyPressed;
            triggerStylusDoubleTap("motion_state_" + newlyPressed);
            return true;
        }
        return false;
    }

    @Override
    public boolean dispatchTouchEvent(MotionEvent ev) {
        if (handleStylusMotionButtons(ev)) return true;
        return super.dispatchTouchEvent(ev);
    }

    @Override
    public boolean dispatchGenericMotionEvent(MotionEvent ev) {
        if (handleStylusMotionButtons(ev)) return true;
        return super.dispatchGenericMotionEvent(ev);
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (stylusDoubleTapEnabled && isStylusDoubleTapKey(event)) {
            int code = event.getKeyCode();
            int scan = event.getScanCode();
            lastStylusDebugInfo = "key=" + code + " scan=" + scan + " act=" + event.getAction();
            if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
                triggerStylusDoubleTap("key_" + code + "_scan_" + scan);
            }
            return true;
        }
        if (volumeKeyEnabled) {
            int code = event.getKeyCode();
            if (code == KeyEvent.KEYCODE_VOLUME_DOWN || code == KeyEvent.KEYCODE_VOLUME_UP) {
                final String dir = (code == KeyEvent.KEYCODE_VOLUME_UP) ? "up" : "down";

                // 模式 ④：单按与长按 —— 0ms 转发原始按下/松手给 JS 统一驱动滑档高亮、翻词与分组退回
                if (volRawHoldMode || rawHoldActiveKey == code) {
                    if (event.getAction() == KeyEvent.ACTION_DOWN) {
                        if (event.getRepeatCount() == 0 && rawHoldActiveKey == 0 && volRawHoldMode) {
                            rawHoldActiveKey = code;
                            if (webView != null) {
                                webView.evaluateJavascript("window.__onVolRawDown && window.__onVolRawDown('" + dir + "');", null);
                            }
                        }
                    } else if (event.getAction() == KeyEvent.ACTION_UP) {
                        if (rawHoldActiveKey == code) {
                            rawHoldActiveKey = 0;
                            final boolean canceled = event.isCanceled();
                            if (webView != null) {
                                if (canceled) {
                                    webView.evaluateJavascript("window.__onVolRawCancel && window.__onVolRawCancel();", null);
                                } else {
                                    webView.evaluateJavascript("window.__onVolRawUp && window.__onVolRawUp('" + dir + "');", null);
                                }
                            }
                        }
                    }
                    return true;
                }

                final int mode = choiceVolMode;

                // 模式 3：自动分组框内 —— 短按松手 0ms 即时选定，长按 380ms 退回上一级
                if (mode == 3 || choiceHoldActiveKey == code) {
                    if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0 && mode == 3) {
                        mainHandler.removeCallbacks(choiceHoldBacktrackRunnable);
                        choiceHoldActiveKey = code;
                        choiceHoldTriggered = false;
                        if (webView != null) {
                            webView.evaluateJavascript("window.__onChoiceHoldStart && window.__onChoiceHoldStart('" + dir + "', 380);", null);
                        }
                        mainHandler.postDelayed(choiceHoldBacktrackRunnable, 380L);
                    } else if (event.getAction() == KeyEvent.ACTION_UP && choiceHoldActiveKey == code) {
                        mainHandler.removeCallbacks(choiceHoldBacktrackRunnable);
                        final boolean wasBacktrack = choiceHoldTriggered;
                        choiceHoldActiveKey = 0;
                        choiceHoldTriggered = false;
                        if (!wasBacktrack && webView != null) {
                            webView.evaluateJavascript(
                                    "window.__onChoiceHoldCancel && window.__onChoiceHoldCancel();"
                                    + "window.__onChoiceVolPress && window.__onChoiceVolPress('" + dir + "');",
                                    null
                            );
                        }
                    }
                    return true;
                }

                // 模式 1（方案一蓝条跳选）或 模式 2（方案二根节点）：0ms 即时转发给 JS，绝不与 JS 计时器打架！
                if (mode == 1 || mode == 2) {
                    if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
                        if (webView != null) {
                            webView.evaluateJavascript("window.__onChoiceVolPress && window.__onChoiceVolPress('" + dir + "');", null);
                        }
                    }
                    return true;
                }

                // 模式 0：常规刷词 / 已作答后翻题（保留经典单/双/三击逻辑）
                if (code == KeyEvent.KEYCODE_VOLUME_DOWN) {
                    if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
                        volDownTapCount++;
                        mainHandler.removeCallbacks(volDownCommitRunnable);
                        if (volDownTapCount >= 3) {
                            mainHandler.post(volDownCommitRunnable);
                        } else {
                            mainHandler.postDelayed(volDownCommitRunnable, 320L);
                        }
                    }
                    return true;
                }
                if (code == KeyEvent.KEYCODE_VOLUME_UP) {
                    if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
                        volUpTapCount++;
                        mainHandler.removeCallbacks(volUpCommitRunnable);
                        if (volUpTapCount >= 3) {
                            mainHandler.post(volUpCommitRunnable);
                        } else {
                            mainHandler.postDelayed(volUpCommitRunnable, 300L);
                        }
                    }
                    return true;
                }
            }
        }
        return super.dispatchKeyEvent(event);
    }

    @Override
    public void onInit(int status) {
        if (status == TextToSpeech.SUCCESS) {
            ttsReady = true;
            try {
                tts.setLanguage(Locale.US);
            } catch (Exception ignored) {
            }
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
            webView.evaluateJavascript("(function(){return window.__closeAnyModal?window.__closeAnyModal():false;})()",
                    new ValueCallback<String>() {
                        @Override
                        public void onReceiveValue(String value) {
                            if ("true".equals(value)) {
                                return;
                            }
                            handleExitBack();
                        }
                    });
        } else {
            handleExitBack();
        }
    }

    private void handleExitBack() {
        long now = System.currentTimeMillis();
        if (now - lastBackPress < 2000L) {
            finish();
        } else {
            lastBackPress = now;
            Toast.makeText(this, "再按一次返回键退出（进度已自动保存）", Toast.LENGTH_SHORT).show();
        }
    }

    private void initNativeSfx() {
        sfxExecutor.execute(new Runnable() {
            @Override
            public void run() {
                pcmOk = synthBellChime();
                pcmMid = synthMidDrop();
                pcmNo = synthLowWarn();
                pcmFlip = synthFlipTick();
            }
        });
    }

    private short[] synthBellChime() {
        // 清脆通透“叮！”：C6(1046.5Hz) + E6(1318.5Hz) + C7(2093Hz) 铃铛泛音
        int n = (int) (SFX_RATE * 0.28);
        short[] buf = new short[n];
        for (int i = 0; i < n; i++) {
            double t = i / (double) SFX_RATE;
            double env1 = Math.min(1.0, t / 0.006) * Math.exp(-t * 14.0);
            double t2 = Math.max(0.0, t - 0.016);
            double env2 = (t >= 0.016 ? Math.min(1.0, t2 / 0.006) * Math.exp(-t2 * 13.0) : 0.0);
            double t3 = Math.max(0.0, t - 0.030);
            double env3 = (t >= 0.030 ? Math.min(1.0, t3 / 0.005) * Math.exp(-t3 * 16.0) : 0.0);
            double v = 0.45 * env1 * Math.sin(2 * Math.PI * 1046.5 * t)
                     + 0.30 * env2 * Math.sin(2 * Math.PI * 1318.5 * t2)
                     + 0.20 * env3 * Math.sin(2 * Math.PI * 2093.0 * t3);
            buf[i] = (short) Math.max(-32767, Math.min(32767, (int) (v * 26000)));
        }
        return buf;
    }

    private short[] synthMidDrop() {
        // 模糊：温润水滴双跳音“咚-噔”（D5 587Hz -> F5 698.5Hz）
        int n = (int) (SFX_RATE * 0.23);
        short[] buf = new short[n];
        for (int i = 0; i < n; i++) {
            double t = i / (double) SFX_RATE;
            double v = 0.0;
            if (t < 0.11) {
                double e = Math.min(1.0, t / 0.008) * Math.exp(-t * 24.0);
                v += 0.42 * e * Math.sin(2 * Math.PI * 587.3 * t);
            }
            if (t >= 0.075) {
                double t2 = t - 0.075;
                double e2 = Math.min(1.0, t2 / 0.008) * Math.exp(-t2 * 19.0);
                v += 0.42 * e2 * Math.sin(2 * Math.PI * 698.5 * t2);
            }
            buf[i] = (short) Math.max(-32767, Math.min(32767, (int) (v * 24000)));
        }
        return buf;
    }

    private short[] synthLowWarn() {
        // 不认识：圆润低沉下降双音“嗡-咚”（261.6Hz -> 196Hz）
        int n = (int) (SFX_RATE * 0.28);
        short[] buf = new short[n];
        for (int i = 0; i < n; i++) {
            double t = i / (double) SFX_RATE;
            double v = 0.0;
            if (t < 0.11) {
                double e = Math.min(1.0, t / 0.010) * Math.exp(-t * 20.0);
                v += 0.48 * e * Math.sin(2 * Math.PI * 261.6 * t);
            }
            if (t >= 0.085) {
                double t2 = t - 0.085;
                double e2 = Math.min(1.0, t2 / 0.010) * Math.exp(-t2 * 14.0);
                double f = 196.0 * (1.0 - 0.08 * Math.min(1.0, t2 / 0.18));
                v += 0.52 * e2 * (Math.sin(2 * Math.PI * f * t2) + 0.22 * Math.sin(4 * Math.PI * f * t2));
            }
            buf[i] = (short) Math.max(-32767, Math.min(32767, (int) (v * 24000)));
        }
        return buf;
    }

    private short[] synthFlipTick() {
        // 轻巧翻牌/切科“哒”
        int n = (int) (SFX_RATE * 0.055);
        short[] buf = new short[n];
        for (int i = 0; i < n; i++) {
            double t = i / (double) SFX_RATE;
            double e = Math.exp(-t * 65.0);
            double f = 540.0 + 240.0 * (t / 0.055);
            buf[i] = (short) (0.28 * e * Math.sin(2 * Math.PI * f * t) * 24000);
        }
        return buf;
    }

    private void playNativePcm(final short[] pcm) {
        if (pcm == null || pcm.length == 0) return;
        sfxExecutor.execute(new Runnable() {
            @Override
            public void run() {
                AudioTrack track = null;
                try {
                    int byteLen = pcm.length * 2;
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                        track = new AudioTrack(
                                new AudioAttributes.Builder()
                                        .setUsage(AudioAttributes.USAGE_MEDIA)
                                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                                        .build(),
                                new AudioFormat.Builder()
                                        .setSampleRate(SFX_RATE)
                                        .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                                        .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                                        .build(),
                                byteLen,
                                AudioTrack.MODE_STATIC,
                                AudioManager.AUDIO_SESSION_ID_GENERATE
                        );
                    } else {
                        //noinspection deprecation
                        track = new AudioTrack(
                                AudioManager.STREAM_MUSIC,
                                SFX_RATE,
                                AudioFormat.CHANNEL_OUT_MONO,
                                AudioFormat.ENCODING_PCM_16BIT,
                                byteLen,
                                AudioTrack.MODE_STATIC
                        );
                    }
                    track.write(pcm, 0, pcm.length);
                    synchronized (sfxLock) {
                        if (activeTrack != null) {
                            try { activeTrack.stop(); } catch (Exception ignored) {}
                            try { activeTrack.release(); } catch (Exception ignored) {}
                        }
                        activeTrack = track;
                    }
                    track.play();
                    long sleepMs = (pcm.length * 1000L) / SFX_RATE + 25L;
                    Thread.sleep(sleepMs);
                } catch (Exception ignored) {
                } finally {
                    if (track != null) {
                        synchronized (sfxLock) {
                            if (activeTrack == track) {
                                activeTrack = null;
                                try { track.stop(); } catch (Exception ignored) {}
                                try { track.release(); } catch (Exception ignored) {}
                            }
                        }
                    }
                }
            }
        });
    }

    private void cancelNativeVolumeHold() {
        mainHandler.removeCallbacks(choiceHoldBacktrackRunnable);
        mainHandler.removeCallbacks(volDownCommitRunnable);
        mainHandler.removeCallbacks(volUpCommitRunnable);
        volDownTapCount = 0;
        volUpTapCount = 0;
        choiceHoldActiveKey = 0;
        choiceHoldTriggered = false;
        if (rawHoldActiveKey != 0) {
            rawHoldActiveKey = 0;
            if (webView != null) {
                webView.evaluateJavascript("window.__onVolRawCancel && window.__onVolRawCancel();", null);
            }
        }
    }

    @Override
    protected void onPause() {
        cancelNativeVolumeHold();
        super.onPause();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (!hasFocus) cancelNativeVolumeHold();
    }

    @Override
    protected void onDestroy() {
        cancelNativeVolumeHold();
        sfxExecutor.shutdownNow();
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (Exception ignored) {
            }
        }
        if (webView != null) {
            webView.destroy();
        }
        super.onDestroy();
    }

    private SecretKey profileKey(boolean create) throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        String alias = "dingdeck.ai.profile.v1";
        if (store.containsAlias(alias)) return (SecretKey)store.getKey(alias, null);
        if (!create || Build.VERSION.SDK_INT < 23) return null;
        KeyGenerator generator = KeyGenerator.getInstance("AES", "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .build());
        return generator.generateKey();
    }

    public class AndroidBridge {
        @JavascriptInterface
        public boolean saveAIProfile(String json) {
            android.content.SharedPreferences prefs = getSharedPreferences("local_ai", MODE_PRIVATE);
            if (json == null || json.isEmpty()) return prefs.edit().clear().commit();
            if (Build.VERSION.SDK_INT < 23) return false;
            try {
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.ENCRYPT_MODE, profileKey(true));
                byte[] data = cipher.doFinal(json.getBytes(StandardCharsets.UTF_8));
                return prefs.edit().putString("iv", Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP))
                        .putString("data", Base64.encodeToString(data, Base64.NO_WRAP)).commit();
            } catch (Exception e) { return false; }
        }

        @JavascriptInterface
        public String loadAIProfile() {
            if (Build.VERSION.SDK_INT < 23) return "";
            android.content.SharedPreferences prefs = getSharedPreferences("local_ai", MODE_PRIVATE);
            if (!prefs.contains("data")) return "";
            try {
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                byte[] iv = Base64.decode(prefs.getString("iv", ""), Base64.NO_WRAP);
                cipher.init(Cipher.DECRYPT_MODE, profileKey(false), new GCMParameterSpec(128, iv));
                return new String(cipher.doFinal(Base64.decode(prefs.getString("data", ""), Base64.NO_WRAP)), StandardCharsets.UTF_8);
            } catch (Exception e) { return ""; }
        }

        @JavascriptInterface
        public String readData(String subjectId) {
            if (subjectId == null) return "";
            String safe = subjectId.replaceAll("[^a-zA-Z0-9_]", "");
            try (InputStream is = getAssets().open("data/" + safe + ".json");
                 ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
                byte[] buf = new byte[8192];
                int n;
                while ((n = is.read(buf)) > 0) {
                    bos.write(buf, 0, n);
                }
                return new String(bos.toByteArray(), StandardCharsets.UTF_8);
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public String loadProgress() {
            File f = new File(getFilesDir(), "user_progress.json");
            if (!f.exists()) return "{}";
            try (FileInputStream fis = new FileInputStream(f);
                 ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
                byte[] buf = new byte[4096];
                int n;
                while ((n = fis.read(buf)) > 0) {
                    bos.write(buf, 0, n);
                }
                return new String(bos.toByteArray(), StandardCharsets.UTF_8);
            } catch (Exception e) {
                return "{}";
            }
        }

        @JavascriptInterface
        public boolean saveProgress(String json) {
            if (json == null) return false;
            File tmp = new File(getFilesDir(), "user_progress.json.tmp");
            File dst = new File(getFilesDir(), "user_progress.json");
            try (FileOutputStream fos = new FileOutputStream(tmp)) {
                fos.write(json.getBytes(StandardCharsets.UTF_8));
                fos.flush();
            } catch (Exception e) {
                return false;
            }
            if (dst.exists()) {
                //noinspection ResultOfMethodCallIgnored
                dst.delete();
            }
            return tmp.renameTo(dst);
        }

        @JavascriptInterface
        public void playSfx(final String kind) {
            if ("ok".equals(kind)) playNativePcm(pcmOk);
            else if ("mid".equals(kind)) playNativePcm(pcmMid);
            else if ("no".equals(kind)) playNativePcm(pcmNo);
            else playNativePcm(pcmFlip);
        }

        @JavascriptInterface
        public void setVolumeKeyEnabled(boolean enabled) {
            volumeKeyEnabled = enabled;
            if (!enabled) {
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() { cancelNativeVolumeHold(); }
                });
            }
        }

        @JavascriptInterface
        public void setVolOpMode(final String mode) {
            final boolean isHold = "hold".equals(mode);
            if (volRawHoldMode != isHold) {
                volRawHoldMode = isHold;
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() { cancelNativeVolumeHold(); }
                });
            }
        }

        @JavascriptInterface
        public void setStylusDoubleTapEnabled(boolean enabled) {
            stylusDoubleTapEnabled = enabled;
        }

        @JavascriptInterface
        public String getStylusDebugInfo() {
            return lastStylusDebugInfo == null ? "" : lastStylusDebugInfo;
        }

        @JavascriptInterface
        public void setChoiceVolMode(int mode) {
            choiceVolMode = (mode >= 0 && mode <= 3) ? mode : 0;
        }

        @JavascriptInterface
        public void setChoiceInstantVol(boolean instant) {
            choiceVolMode = instant ? 2 : 0;
        }

        @JavascriptInterface
        public int getMediaVolume() {
            try {
                AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                if (am == null) return 70;
                int max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
                int cur = am.getStreamVolume(AudioManager.STREAM_MUSIC);
                if (max <= 0) return 70;
                return Math.round(cur * 100f / max);
            } catch (Exception ignored) {
                return 70;
            }
        }

        @JavascriptInterface
        public int setMediaVolume(int pct) {
            try {
                AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                if (am == null) return pct;
                int clamped = Math.max(0, Math.min(100, pct));
                int max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
                if (max <= 0) return clamped;
                int target = Math.round(clamped * max / 100f);
                am.setStreamVolume(AudioManager.STREAM_MUSIC, target, 0);
                return Math.round(target * 100f / max);
            } catch (Exception ignored) {
                return pct;
            }
        }

        @JavascriptInterface
        public void vibrate(final int ms) {
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v == null || !v.hasVibrator()) return;
                int dur = Math.max(8, Math.min(ms, 80));
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    v.vibrate(VibrationEffect.createOneShot(dur, VibrationEffect.DEFAULT_AMPLITUDE));
                } else {
                    //noinspection deprecation
                    v.vibrate(dur);
                }
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public void vibratePattern(final String kind) {
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v == null || !v.hasVibrator()) return;
                v.cancel();
                long[] timings;
                int[] amps;
                if ("ok".equals(kind)) {
                    // 秒懂 / 答对：短促轻快上扬双轻弹「哒-哒！」(欢快爽感)
                    timings = new long[]{0, 18, 34, 24};
                    amps = new int[]{0, 130, 0, 225};
                } else if ("mid".equals(kind)) {
                    // 模糊：略微迟滞下沉双顿「嗡…嗡」(微沮丧犹豫感)
                    timings = new long[]{0, 55, 65, 72};
                    amps = new int[]{0, 160, 0, 108};
                } else if ("no".equals(kind)) {
                    // 不认识 / 答错：沉重三段下坠长叹「咚—呜…嗯…」(明显沮丧感)
                    timings = new long[]{0, 95, 55, 110, 55, 145};
                    amps = new int[]{0, 235, 0, 155, 0, 78};
                } else if ("hold1".equals(kind)) {
                    // 长按进入第 1 阶（模糊 / 选项第2档 / 翻词）：清脆单棘轮轻触「哒」
                    timings = new long[]{0, 14};
                    amps = new int[]{0, 130};
                } else if ("hold2".equals(kind)) {
                    // 长按进入第 2 阶（不认识 / 5选项 E）：双棘轮清晰轻触「哒-哒」
                    timings = new long[]{0, 14, 30, 20};
                    amps = new int[]{0, 135, 0, 198};
                } else {
                    // 翻牌 / 切科 / 撤回：极轻短点微触感
                    timings = new long[]{0, 12};
                    amps = new int[]{0, 75};
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    if (v.hasAmplitudeControl()) {
                        v.vibrate(VibrationEffect.createWaveform(timings, amps, -1));
                    } else {
                        v.vibrate(VibrationEffect.createWaveform(timings, -1));
                    }
                } else {
                    //noinspection deprecation
                    v.vibrate(timings, -1);
                }
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public void openAIKeys(final String provider) {
            if (provider == null) return;
            final String target;
            switch (provider) {
                case "deepseek": target = "https://platform.deepseek.com/api_keys"; break;
                case "qwen": target = "https://bailian.console.aliyun.com/"; break;
                case "kimi": target = "https://platform.kimi.com/console/api-keys"; break;
                case "glm": target = "https://open.bigmodel.cn/usercenter/apikeys"; break;
                case "doubao": target = "https://console.volcengine.com/ark/region:cn-beijing/apiKey"; break;
                case "openai": target = "https://platform.openai.com/api-keys"; break;
                case "claude": target = "https://platform.claude.com/settings/keys"; break;
                case "gemini": target = "https://aistudio.google.com/apikey"; break;
                case "grok": target = "https://console.x.ai/"; break;
                case "mistral": target = "https://console.mistral.ai/api-keys/"; break;
                case "groq": target = "https://console.groq.com/keys"; break;
                case "silicon": target = "https://cloud.siliconflow.cn/account/ak"; break;
                case "openrouter": target = "https://openrouter.ai/settings/keys"; break;
                default: return;
            }
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(target)));
                    } catch (android.content.ActivityNotFoundException e) {
                        Toast.makeText(MainActivity.this, "请在浏览器打开 " + target, Toast.LENGTH_LONG).show();
                    }
                }
            });
        }

        @JavascriptInterface
        public boolean copyText(final String text) {
            if (text == null) return false;
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                        if (cm != null) {
                            cm.setPrimaryClip(ClipData.newPlainText("DingDeck", text));
                        }
                    } catch (Exception ignored) {
                    }
                }
            });
            return true;
        }

        @JavascriptInterface
        public String pasteText() {
            try {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null && cm.hasPrimaryClip() && cm.getPrimaryClip() != null && cm.getPrimaryClip().getItemCount() > 0) {
                    CharSequence cs = cm.getPrimaryClip().getItemAt(0).coerceToText(MainActivity.this);
                    return cs != null ? cs.toString() : "";
                }
            } catch (Exception ignored) {
            }
            return "";
        }

        @JavascriptInterface
        public String getVisualPackStatus() {
            File dir = new File(getFilesDir(), "word_scenes");
            int cnt = 0;
            long bytes = 0L;
            if (dir.exists() && dir.isDirectory()) {
                File[] list = dir.listFiles();
                if (list != null) {
                    for (File f : list) {
                        if (f.isFile()) {
                            String n = f.getName().toLowerCase(Locale.ROOT);
                            if (n.endsWith(".webp") || n.endsWith(".jpg") || n.endsWith(".jpeg") || n.endsWith(".png")) {
                                cnt++;
                                bytes += f.length();
                            }
                        }
                    }
                }
            }
            return "{\"installed\":" + (cnt > 0 ? "true" : "false") + ",\"count\":" + cnt + ",\"sizeBytes\":" + bytes + "}";
        }

        @JavascriptInterface
        public String readLocalVisualManifest() {
            File dir = new File(getFilesDir(), "word_scenes");
            File mf = new File(dir, "word_art_manifest.json");
            if (mf.exists() && mf.isFile()) {
                try (FileInputStream fis = new FileInputStream(mf);
                     ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
                    byte[] buf = new byte[4096];
                    int n;
                    while ((n = fis.read(buf)) > 0) bos.write(buf, 0, n);
                    return new String(bos.toByteArray(), StandardCharsets.UTF_8);
                } catch (Exception ignored) {}
            }
            // Auto-build JSON manifest from extracted images
            if (dir.exists() && dir.isDirectory()) {
                File[] list = dir.listFiles();
                if (list != null && list.length > 0) {
                    StringBuilder sb = new StringBuilder("{");
                    boolean first = true;
                    for (File f : list) {
                        String n = f.getName();
                        String low = n.toLowerCase(Locale.ROOT);
                        if (low.endsWith(".webp") || low.endsWith(".jpg") || low.endsWith(".jpeg") || low.endsWith(".png")) {
                            int dot = low.lastIndexOf('.');
                            String stem = dot > 0 ? low.substring(0, dot) : low;
                            if (!first) sb.append(',');
                            first = false;
                            sb.append('"').append(stem.replace("\"", "")).append("\":\"").append(n.replace("\"", "")).append('"');
                        }
                    }
                    sb.append('}');
                    return sb.toString();
                }
            }
            return "{}";
        }

        @JavascriptInterface
        public boolean clearVisualPack() {
            File dir = new File(getFilesDir(), "word_scenes");
            if (dir.exists() && dir.isDirectory()) {
                File[] list = dir.listFiles();
                if (list != null) {
                    for (File f : list) {
                        //noinspection ResultOfMethodCallIgnored
                        f.delete();
                    }
                }
            }
            return true;
        }

        @JavascriptInterface
        public void downloadVisualPackAsync(final String zipUrl) {
            sfxExecutor.execute(new Runnable() {
                @Override
                public void run() {
                    File tmpZip = new File(getCacheDir(), "dd_visual_pack.zip");
                    HttpURLConnection conn = null;
                    try {
                        emitPackProgress(2, 0, 0, "downloading", "");
                        URL u = new URL(zipUrl);
                        conn = (HttpURLConnection) u.openConnection();
                        conn.setInstanceFollowRedirects(true);
                        conn.setConnectTimeout(15000);
                        conn.setReadTimeout(30000);
                        conn.setRequestProperty("User-Agent", "DingDeck-Android/2.2.1");
                        int code = conn.getResponseCode();
                        if (code >= 300 && code < 400) {
                            String loc = conn.getHeaderField("Location");
                            conn.disconnect();
                            if (loc != null) {
                                conn = (HttpURLConnection) new URL(loc).openConnection();
                                conn.setConnectTimeout(15000);
                                conn.setReadTimeout(30000);
                                code = conn.getResponseCode();
                            }
                        }
                        if (code != 200) {
                            emitPackDone(false, 0, "资源包暂未发布或地址不可达 (HTTP " + code + ")");
                            return;
                        }
                        long total = conn.getContentLength();
                        long downloaded = 0L;
                        int lastPct = 0;
                        try (InputStream is = new BufferedInputStream(conn.getInputStream());
                             FileOutputStream fos = new FileOutputStream(tmpZip)) {
                            byte[] buf = new byte[16384];
                            int n;
                            while ((n = is.read(buf)) > 0) {
                                fos.write(buf, 0, n);
                                downloaded += n;
                                int pct = total > 0 ? (int) Math.min(90, (downloaded * 90) / total) : 45;
                                if (pct - lastPct >= 3) {
                                    lastPct = pct;
                                    emitPackProgress(pct, downloaded, total, "downloading", "");
                                }
                            }
                        }
                        emitPackProgress(93, downloaded, total, "extracting", "");
                        File outDir = new File(getFilesDir(), "word_scenes");
                        if (!outDir.exists()) outDir.mkdirs();
                        int extracted = 0;
                        try (ZipInputStream zis = new ZipInputStream(new BufferedInputStream(new FileInputStream(tmpZip)))) {
                            ZipEntry entry;
                            byte[] buf = new byte[16384];
                            while ((entry = zis.getNextEntry()) != null) {
                                if (entry.isDirectory()) continue;
                                String base = new File(entry.getName()).getName();
                                if (base == null || base.isEmpty()) continue;
                                String low = base.toLowerCase(Locale.ROOT);
                                if (low.equals("word_art_manifest.json") || low.endsWith(".webp") || low.endsWith(".jpg") || low.endsWith(".jpeg") || low.endsWith(".png")) {
                                    File dst = new File(outDir, base);
                                    try (FileOutputStream fos = new FileOutputStream(dst)) {
                                        int n;
                                        while ((n = zis.read(buf)) > 0) fos.write(buf, 0, n);
                                    }
                                    if (!low.equals("word_art_manifest.json")) extracted++;
                                }
                            }
                        }
                        emitPackDone(true, extracted, "");
                    } catch (Exception e) {
                        emitPackDone(false, 0, e.getMessage() != null ? e.getMessage() : "下载失败");
                    } finally {
                        if (conn != null) conn.disconnect();
                        if (tmpZip.exists()) {
                            //noinspection ResultOfMethodCallIgnored
                            tmpZip.delete();
                        }
                    }
                }
            });
        }

        private void emitPackProgress(final int pct, final long dl, final long total, final String phase, final String err) {
            final String safeErr = (err == null ? "" : err).replace("\\", "\\\\").replace("'", "\\'").replace("\n", " ");
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (webView != null) {
                        webView.evaluateJavascript(
                                "window.__onVisualPackProgress && window.__onVisualPackProgress(" + pct + "," + dl + "," + total + ",'" + phase + "','" + safeErr + "');",
                                null
                        );
                    }
                }
            });
        }

        private void emitPackDone(final boolean ok, final int count, final String err) {
            final String safeErr = (err == null ? "" : err).replace("\\", "\\\\").replace("'", "\\'").replace("\n", " ");
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (webView != null) {
                        webView.evaluateJavascript(
                                "window.__onVisualPackDone && window.__onVisualPackDone(" + (ok ? "true" : "false") + "," + count + ",'" + safeErr + "');",
                                null
                        );
                    }
                }
            });
        }

        @JavascriptInterface
        public void discoverLanHostAsync() {
            sfxExecutor.execute(new Runnable() {
                @Override
                public void run() {
                    String foundJson = "";
                    DatagramSocket sock = null;
                    try {
                        sock = new DatagramSocket();
                        sock.setBroadcast(true);
                        sock.setSoTimeout(1500);
                        byte[] probe = "DINGDECK_DISCOVER".getBytes(StandardCharsets.UTF_8);
                        DatagramPacket pkt = new DatagramPacket(
                                probe, probe.length, InetAddress.getByName("255.255.255.255"), 18769
                        );
                        sock.send(pkt);
                        byte[] buf = new byte[1024];
                        DatagramPacket resp = new DatagramPacket(buf, buf.length);
                        sock.receive(resp);
                        foundJson = new String(resp.getData(), 0, resp.getLength(), StandardCharsets.UTF_8);
                    } catch (Exception ignored) {
                    } finally {
                        if (sock != null) {
                            try { sock.close(); } catch (Exception ignored) {}
                        }
                    }
                    final String safeJson = foundJson
                            .replace("\\", "\\\\")
                            .replace("'", "\\'")
                            .replace("\n", "")
                            .replace("\r", "");
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            if (webView != null) {
                                webView.evaluateJavascript(
                                        "window.__onLanDiscovered && window.__onLanDiscovered('" + safeJson + "');",
                                        null
                                );
                            }
                        }
                    });
                }
            });
        }

        private final ExecutorService translateExecutor = Executors.newCachedThreadPool();

        @JavascriptInterface
        public void freeTranslateAsync(final int reqId, final String text, final String mode, final String fromLang, final String toLang) {
            translateExecutor.execute(new Runnable() {
                @Override
                public void run() {
                    final String res = freeTranslate(text, mode, fromLang, toLang);
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            if (webView != null) {
                                webView.evaluateJavascript(
                                        "window.__onAndroidFreeTranslate && window.__onAndroidFreeTranslate(" + reqId + "," + JSONObject.quote(res) + ");",
                                        null
                                );
                            }
                        }
                    });
                }
            });
        }

        @JavascriptInterface
        public String freeTranslate(final String text, final String mode, final String fromLang, final String toLang) {
            if (text == null || text.trim().isEmpty()) return "{\"ok\":false}";
            final String q = text.trim().length() > 600 ? text.trim().substring(0, 600) : text.trim();
            final String sl = (fromLang == null || fromLang.isEmpty()) ? "en" : fromLang;
            final String tl = (toLang == null || toLang.isEmpty()) ? "zh-CN" : toLang;
            // 1) Word mode: Youdao fast suggest (great reliability in China & global, ~80ms)
            if ("word".equals(mode) && q.indexOf(' ') < 0) {
                try {
                    String u = "https://dict.youdao.com/suggest?num=1&ver=3.0&doctype=json&cache=false&le=en&q=" + URLEncoder.encode(q, "UTF-8");
                    String body = httpGetText(u, 2200, 2600);
                    if (body != null && body.startsWith("{")) {
                        JSONObject root = new JSONObject(body);
                        JSONObject data = root.optJSONObject("data");
                        JSONArray entries = data != null ? data.optJSONArray("entries") : null;
                        if (entries != null && entries.length() > 0) {
                            JSONObject first = entries.getJSONObject(0);
                            String exp = first.optString("explain", "").trim();
                            if (!exp.isEmpty()) {
                                JSONObject out = new JSONObject();
                                out.put("ok", true);
                                out.put("engine", "有道词典免Key接口");
                                out.put("translation", exp);
                                return out.toString();
                            }
                        }
                    }
                } catch (Exception ignored) {}
            }
            // 2) MyMemory public endpoint (fast & reachable directly in Mainland China without VPN)
            try {
                String u = "https://api.mymemory.translated.net/get?q=" + URLEncoder.encode(q.length() > 460 ? q.substring(0, 460) : q, "UTF-8")
                        + "&langpair=" + URLEncoder.encode(sl + "|" + tl, "UTF-8");
                String body = httpGetText(u, 2400, 3000);
                if (body != null && body.startsWith("{")) {
                    JSONObject root = new JSONObject(body);
                    JSONObject rd = root.optJSONObject("responseData");
                    String tr = rd != null ? rd.optString("translatedText", "").trim() : "";
                    if (!tr.isEmpty() && !tr.toUpperCase(Locale.ROOT).startsWith("MYMEMORY WARNING") && !tr.equalsIgnoreCase(q)) {
                        JSONObject out = new JSONObject();
                        out.put("ok", true);
                        out.put("engine", "MyMemory 免费接口");
                        out.put("translation", tr);
                        return out.toString();
                    }
                }
            } catch (Exception ignored) {}
            // 3) Google GTX public translate endpoint (short connect timeout so blocked networks never hang)
            try {
                String u = "https://translate.googleapis.com/translate_a/single?client=gtx&sl="
                        + URLEncoder.encode(sl, "UTF-8") + "&tl=" + URLEncoder.encode(tl, "UTF-8")
                        + "&dt=t&q=" + URLEncoder.encode(q, "UTF-8");
                String body = httpGetText(u, 1800, 2400);
                if (body != null && body.startsWith("[")) {
                    JSONArray arr = new JSONArray(body);
                    JSONArray segs = arr.optJSONArray(0);
                    if (segs != null && segs.length() > 0) {
                        StringBuilder sb = new StringBuilder();
                        for (int i = 0; i < segs.length(); i++) {
                            JSONArray seg = segs.optJSONArray(i);
                            if (seg != null && seg.length() > 0 && !seg.isNull(0)) sb.append(seg.optString(0, ""));
                        }
                        String tr = sb.toString().trim();
                        if (!tr.isEmpty()) {
                            JSONObject out = new JSONObject();
                            out.put("ok", true);
                            out.put("engine", "Google 免费翻译");
                            out.put("translation", tr);
                            return out.toString();
                        }
                    }
                }
            } catch (Exception ignored) {}
            return "{\"ok\":false}";
        }

        private String httpGetText(String urlStr, int connectTimeoutMs, int readTimeoutMs) throws Exception {
            HttpURLConnection conn = null;
            try {
                conn = (HttpURLConnection) new URL(urlStr).openConnection();
                conn.setRequestMethod("GET");
                conn.setConnectTimeout(connectTimeoutMs);
                conn.setReadTimeout(readTimeoutMs);
                conn.setRequestProperty("User-Agent", "Mozilla/5.0 DingDeck");
                if (conn.getResponseCode() != 200) return null;
                try (InputStream is = new BufferedInputStream(conn.getInputStream());
                     ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
                    byte[] buf = new byte[4096];
                    int n;
                    while ((n = is.read(buf)) > 0) bos.write(buf, 0, n);
                    return new String(bos.toByteArray(), StandardCharsets.UTF_8);
                }
            } finally {
                if (conn != null) conn.disconnect();
            }
        }

        @JavascriptInterface
        public boolean saveTextFile(final String filename, final String content) {
            if (filename == null || content == null) return false;
            try {
                String safe = filename.replaceAll("[\\\\/:*?\"<>|]", "_");
                File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                if (dir == null) dir = getFilesDir();
                if (!dir.exists()) dir.mkdirs();
                File dst = new File(dir, safe);
                try (FileOutputStream fos = new FileOutputStream(dst)) {
                    fos.write(content.getBytes(StandardCharsets.UTF_8));
                }
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void setReadingSelectActive(final boolean active) {
            suppressSelectionActionMode = active;
        }

        @JavascriptInterface
        public void speak(final String text, final String accent) {
            if (!ttsReady || tts == null || text == null || text.trim().isEmpty()) return;
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        Locale loc = "en-GB".equalsIgnoreCase(accent) ? Locale.UK : Locale.US;
                        int res = tts.setLanguage(loc);
                        if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                            tts.setLanguage(Locale.ENGLISH);
                        }
                        tts.setSpeechRate(0.95f);
                        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "word_" + System.currentTimeMillis());
                    } catch (Exception ignored) {
                    }
                }
            });
        }
    }
}
