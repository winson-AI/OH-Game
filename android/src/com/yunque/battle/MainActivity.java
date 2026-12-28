package com.yunque.battle;

import android.app.Activity;
import android.content.pm.ActivityInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;

import java.io.IOException;
import java.util.Collections;

/** Local, single-origin host for the same web client as the browser game. */
public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    // Probe the WebView's actual driver, including ANGLE on emulators. Only a
    // boolean crosses the bridge. Release this tiny context before the match.
    private static final String SOFTWARE_GL =
        "(() => {" +
        "  const canvas = document.createElement('canvas');" +
        "  canvas.width = canvas.height = 1;" +
        "  const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');" +
        "  if (!gl) return false;" +
        "  try {" +
        "    const info = gl.getExtension('WEBGL_debug_renderer_info');" +
        "    const name = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);" +
        "    return /SwiftShader|llvmpipe|softpipe|software rasterizer/i.test(name);" +
        "  } finally { gl.getExtension('WEBGL_lose_context')?.loseContext(); }" +
        "})()";
    private WebView game;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        game = new WebView(this);
        game.setBackgroundColor(0xff06131d);
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setUseWideViewPort(true);
        settings.setSupportZoom(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        game.setWebViewClient(new Assets());
        if (getResources().getConfiguration().smallestScreenWidthDp < 600) {
            game.addJavascriptInterface(new Orientation(), "yunqScreen");
        }
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        game.setOnApplyWindowInsetsListener((view, insets) -> {
            DisplayCutout cutout = insets.getDisplayCutout();
            if (cutout == null) view.setPadding(0, 0, 0, 0);
            else view.setPadding(cutout.getSafeInsetLeft(), cutout.getSafeInsetTop(),
                                 cutout.getSafeInsetRight(), cutout.getSafeInsetBottom());
            return insets;
        });
        setContentView(game);
        game.loadUrl(ORIGIN + "index.html");
    }

    // Only bundled assets may load. No server, file:// access or network permission.
    private final class Assets extends WebViewClient {
        @Override public void onPageFinished(WebView view, String url) {
            if (view != game || !(ORIGIN + "index.html").equals(url)) return;
            // SwiftShader can repeat tiles across menus and the battle HUD,
            // even when the 3D scene itself is already drawn by WebAssembly.
            view.evaluateJavascript(SOFTWARE_GL, software -> {
                if (view == game && "true".equals(software)) {
                    view.setLayerType(View.LAYER_TYPE_SOFTWARE, null);
                }
            });
        }

        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return true;
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            String path = uri.getPath();
            if (path != null && uri.toString().startsWith(ORIGIN) && request.getMethod().equals("GET")
                    && path.matches("/(index\\.html|crest\\.svg|(art|assets)/[A-Za-z0-9_.-]+)")) {
                String mime;
                switch (path.substring(path.lastIndexOf('.') + 1)) {
                    case "html": mime = "text/html"; break;
                    case "css": mime = "text/css"; break;
                    case "js": mime = "text/javascript"; break;
                    case "svg": mime = "image/svg+xml"; break;
                    case "webp": mime = "image/webp"; break;
                    case "woff2": mime = "font/woff2"; break;
                    case "glb": mime = "model/gltf-binary"; break;
                    default: return missing();
                }
                try {
                    return new WebResourceResponse(mime, mime.startsWith("text/") ? "UTF-8" : null,
                        getAssets().open(path.substring(1)));
                } catch (IOException ignored) {
                    return missing();
                }
            }
            return missing();
        }

        private WebResourceResponse missing() {
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                Collections.emptyMap(), null);
        }
    }

    private final class Orientation {
        @JavascriptInterface public void rotate(String mode) {
            final int requested;
            if ("landscape".equals(mode)) requested = ActivityInfo.SCREEN_ORIENTATION_USER_LANDSCAPE;
            else if ("portrait".equals(mode)) requested = ActivityInfo.SCREEN_ORIENTATION_USER_PORTRAIT;
            else if ("system".equals(mode)) requested = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
            else return;
            runOnUiThread(() -> {
                if (game == null) return;
                setRequestedOrientation(requested);
                game.evaluateJavascript("dispatchEvent(new CustomEvent('yunq-orientation',{detail:'" + mode + "'}))", null);
            });
        }
    }

    private void back() {
        game.evaluateJavascript("dispatchEvent(new Event('yunq-back',{cancelable:true}))", unhandled -> {
            if ("true".equals(unhandled)) moveTaskToBack(true);
        });
    }

    @Override public void onBackPressed() {
        back(); // API 28–32
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (!focused) return;
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                controller.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }

    @Override protected void onPause() {
        game.evaluateJavascript("dispatchEvent(new Event('blur'))", null);
        game.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        game.onResume();
    }

    @Override protected void onDestroy() {
        setContentView(new View(this));
        game.destroy();
        game = null;
        super.onDestroy();
    }
}
