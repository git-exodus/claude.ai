package com.strickapp.hundepulli;

import android.app.Activity;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;

/** Shows the pattern page (assets/index.html) in a full-screen WebView. */
public class MainActivity extends Activity {
    private WebView web;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        // Keep the screen on while knitting with the counter open.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);   // ticks, counter and measurements live in localStorage
        s.setSupportZoom(false);
        web.setBackgroundColor(0xFFF6F1E9);
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    /** Back button: the page goes back to the pattern tab first, then the app closes. */
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.__back&&window.__back()?1:0", value -> {
            if (!"1".equals(value)) finish();
        });
    }

    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
}
