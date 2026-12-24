package com.linhlinh.rayphoto;

import android.os.Bundle;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override public void onCreate(Bundle savedInstanceState) {
    SplashScreen.installSplashScreen(this);
    registerPlugin(BuongToiMediaPlugin.class);
    super.onCreate(savedInstanceState);
  }
}
