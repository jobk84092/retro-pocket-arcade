package com.keiretsuventures.retropocketarcade;

import com.getcapacitor.BridgeActivity;
import android.os.Bundle;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(CoffeeSupportPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
