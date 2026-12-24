package com.linhlinh.rayphoto;

import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
  // Two losses this close together are a fault, not a full memory: let Android report it.
  private static final long AGAIN_MS = 60000;
  private static long reopenedAt = -AGAIN_MS;

  @Override public void onCreate(Bundle savedInstanceState) {
    SplashScreen.installSplashScreen(this);
    registerPlugin(BuongToiMediaPlugin.class);
    super.onCreate(savedInstanceState);
    if (getBridge() != null) getBridge().addWebViewListener(new WebViewListener() {
      // Android takes the web page's process away when memory runs out. Unanswered, that closes the whole app.
      @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
        long now = SystemClock.elapsedRealtime();
        if (now - reopenedAt < AGAIN_MS) return false;
        reopenedAt = now;
        Toast.makeText(getApplicationContext(), R.string.reopened, Toast.LENGTH_LONG).show();
        recreate();
        return true;
      }
    });
  }
}
