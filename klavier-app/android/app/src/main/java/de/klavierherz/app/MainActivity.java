package de.klavierherz.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;

/**
 * Hosts the app page (assets/index.html) in a full-screen WebView. Native parts:
 *  - the file chooser behind the page's "Stück laden" button (a WebView ignores
 *    <input type="file"> unless the app opens the picker itself);
 *  - "Öffnen mit" / "Teilen" from other apps: the file is read here and handed to the
 *    page as base64 via window.__importShared(name, data);
 *  - the back button: closes the page's hand dialog first, otherwise leaves the app.
 */
public class MainActivity extends Activity {
    private static final int PICK_FILE = 1;
    /** Larger files are refused: a piano score is far smaller, and base64 in one JS call must stay sane. */
    private static final int MAX_BYTES = 8 * 1024 * 1024;
    private WebView web;
    private ValueCallback<Uri[]> pendingPick;
    private boolean pageReady;
    private Intent pendingShare;       // a shared file that arrived before the page finished loading

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);           // imported songs are kept in localStorage
        s.setSupportZoom(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        web.setBackgroundColor(0xFF1E1B2E);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                pageReady = true;
                if (pendingShare != null) { Intent i = pendingShare; pendingShare = null; handleShare(i); }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (pendingPick != null) pendingPick.onReceiveValue(null);
                pendingPick = callback;
                // MIDI and MusicXML files come with many different MIME types (audio/midi, audio/x-midi,
                // application/xml, application/octet-stream ...), so accept every file; the page checks the content.
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                try {
                    startActivityForResult(Intent.createChooser(i, "Stück laden"), PICK_FILE);
                } catch (ActivityNotFoundException e) {
                    pendingPick = null;
                    return false;
                }
                return true;
            }
        });
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
        handleShare(getIntent());
    }

    /** The app is already open (singleTask) and another app hands over a file. */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleShare(intent);
    }

    /** Reads the file of an "Öffnen mit" (VIEW) or "Teilen" (SEND) intent and passes it to the page. */
    private void handleShare(Intent intent) {
        if (intent == null) return;
        Uri uri = null;
        if (Intent.ACTION_VIEW.equals(intent.getAction())) uri = intent.getData();
        else if (Intent.ACTION_SEND.equals(intent.getAction())) uri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
        if (uri == null) return;
        if (!pageReady) { pendingShare = intent; return; }
        intent.setAction(null);            // handle once (not again after a rotation or restart of the activity)
        try {
            byte[] data = readAll(uri);
            if (data == null) { toast("Die Datei ist zu groß."); return; }
            String js = "window.__importShared(" + JSONObject.quote(displayName(uri)) + ",'"
                    + Base64.encodeToString(data, Base64.NO_WRAP) + "')";
            web.evaluateJavascript(js, null);
        } catch (Exception e) {
            toast("Die Datei konnte nicht gelesen werden.");
        }
    }

    /** All bytes of the file, or null if it is larger than MAX_BYTES. */
    private byte[] readAll(Uri uri) throws Exception {
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            if (in == null) throw new Exception("no stream");
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
                if (out.size() > MAX_BYTES) return null;
            }
            return out.toByteArray();
        }
    }

    /** The file name as the other app shows it; it becomes the song's name. */
    private String displayName(Uri uri) {
        try (Cursor c = getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst() && !c.isNull(0)) return c.getString(0);
        } catch (Exception ignored) { }
        String last = uri.getLastPathSegment();
        return last != null ? last.substring(last.lastIndexOf('/') + 1) : "Stück";
    }

    private void toast(String text) { Toast.makeText(this, text, Toast.LENGTH_LONG).show(); }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request == PICK_FILE && pendingPick != null) {
            Uri uri = (result == RESULT_OK && data != null) ? data.getData() : null;
            pendingPick.onReceiveValue(uri != null ? new Uri[]{uri} : null);
            pendingPick = null;
            return;
        }
        super.onActivityResult(request, result, data);
    }

    /** Back button: the page closes its hand dialog if open (returns true); otherwise leave the app. */
    @Override
    public void onBackPressed() {
        if (!pageReady) { super.onBackPressed(); return; }
        web.evaluateJavascript("window.__back?window.__back():false", value -> {
            if (!"true".equals(value)) finish();
        });
    }

    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
}
