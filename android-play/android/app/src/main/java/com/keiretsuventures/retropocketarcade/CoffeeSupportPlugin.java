package com.keiretsuventures.retropocketarcade;

import com.android.billingclient.api.*;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import android.os.Handler;
import android.os.Looper;

/** Optional, repeatable support. No game reads payment state or grants an entitlement. */
@CapacitorPlugin(name = "CoffeeSupport")
public class CoffeeSupportPlugin extends Plugin implements PurchasesUpdatedListener {
    static final String PRODUCT = "coffee_support";
    private BillingClient client;
    private final List<Runnable> waiting = new ArrayList<>();
    private final List<PluginCall> waitingCalls = new ArrayList<>();
    private final Set<String> consuming = new HashSet<>();
    private final Handler main = new Handler(Looper.getMainLooper());
    private boolean connecting;
    private boolean checkoutOpen;
    private boolean unresolvedPurchase;
    private final Runnable connectionTimeout = () -> failConnection("Google Play is taking too long. Please try again.");

    private void ready(PluginCall call, Runnable action) {
        main.post(() -> {
            if (client == null) {
                client = BillingClient.newBuilder(getContext())
                    .setListener(this)
                    .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                    .enableAutoServiceReconnection()
                    .build();
            }
            if (client.isReady()) { action.run(); return; }
            waiting.add(action);
            waitingCalls.add(call);
            if (connecting) return;
            connecting = true;
            main.postDelayed(connectionTimeout, 15000);
            client.startConnection(new BillingClientStateListener() {
                @Override public void onBillingSetupFinished(BillingResult result) {
                    main.post(() -> {
                        if (!connecting) return;
                        if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                            failConnection("Coffee support needs Google Play and an internet connection. All games remain free.");
                            return;
                        }
                        connecting = false;
                        main.removeCallbacks(connectionTimeout);
                        List<Runnable> actions = new ArrayList<>(waiting);
                        waiting.clear(); waitingCalls.clear();
                        for (Runnable next : actions) next.run();
                    });
                }
                @Override public void onBillingServiceDisconnected() { }
            });
        });
    }

    private void failConnection(String message) {
        main.removeCallbacks(connectionTimeout);
        connecting = false;
        for (PluginCall call : waitingCalls) call.reject(message);
        waiting.clear(); waitingCalls.clear();
        if (client != null) client.endConnection();
        client = null;
    }

    private interface ProductCallback { void accept(ProductDetails product); }

    private void product(PluginCall call, ProductCallback callback) {
        QueryProductDetailsParams.Product requested = QueryProductDetailsParams.Product.newBuilder()
            .setProductId(PRODUCT).setProductType(BillingClient.ProductType.INAPP).build();
        client.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder()
            .setProductList(Collections.singletonList(requested)).build(), (result, details) -> main.post(() -> {
                if (result.getResponseCode() != BillingClient.BillingResponseCode.OK || details.getProductDetailsList().isEmpty()) {
                    checkoutOpen = false;
                    call.reject("Coffee support is unavailable right now. You can keep playing for free.");
                    return;
                }
                ProductDetails found = details.getProductDetailsList().get(0);
                if (found.getOneTimePurchaseOfferDetails() == null) {
                    checkoutOpen = false;
                    call.reject("Coffee support is not available in your region yet.");
                    return;
                }
                callback.accept(found);
            }));
    }

    @PluginMethod public void getCoffee(PluginCall call) {
        ready(call, () -> product(call, details -> {
            JSObject result = new JSObject();
            result.put("price", details.getOneTimePurchaseOfferDetails().getFormattedPrice());
            call.resolve(result);
            recoverPurchases();
        }));
    }

    @PluginMethod public void buyCoffee(PluginCall call) {
        ready(call, () -> {
            if (checkoutOpen || unresolvedPurchase) {
                call.reject("A payment is already open or processing. Please wait before trying again.");
                return;
            }
            checkoutOpen = true;
            // Query fresh offer details: never launch checkout using a cached price.
            product(call, details -> {
                BillingFlowParams.ProductDetailsParams.Builder item = BillingFlowParams.ProductDetailsParams.newBuilder()
                    .setProductDetails(details);
                String offer = details.getOneTimePurchaseOfferDetails().getOfferToken();
                if (offer != null && !offer.isEmpty()) item.setOfferToken(offer);
                BillingResult launched = client.launchBillingFlow(getActivity(), BillingFlowParams.newBuilder()
                    .setProductDetailsParamsList(Collections.singletonList(item.build())).build());
                if (launched.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    checkoutOpen = false;
                    if (launched.getResponseCode() == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) recoverPurchases();
                    call.reject("Google Play could not open checkout. No new payment has been confirmed.");
                    return;
                }
                call.resolve();
            });
        });
    }

    @Override public void onPurchasesUpdated(BillingResult result, List<Purchase> purchases) {
        main.post(() -> {
            checkoutOpen = false;
            if (result.getResponseCode() == BillingClient.BillingResponseCode.OK && purchases != null) {
                for (Purchase purchase : purchases) process(purchase);
            } else if (result.getResponseCode() == BillingClient.BillingResponseCode.USER_CANCELED) {
                status("cancelled");
            } else if (result.getResponseCode() == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
                recoverPurchases();
            } else {
                status("error");
            }
        });
    }

    private void process(Purchase purchase) {
        if (!purchase.getProducts().contains(PRODUCT)) return;
        if (purchase.getPurchaseState() == Purchase.PurchaseState.PENDING) {
            unresolvedPurchase = true;
            status("pending");
            return;
        }
        if (purchase.getPurchaseState() != Purchase.PurchaseState.PURCHASED) return;
        unresolvedPurchase = true;
        String token = purchase.getPurchaseToken();
        if (!consuming.add(token)) return;
        // Consumption acknowledges the contribution and permits another voluntary coffee later.
        client.consumeAsync(ConsumeParams.newBuilder().setPurchaseToken(token).build(), (result, ignored) -> main.post(() -> {
            consuming.remove(token);
            if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                unresolvedPurchase = false;
                status("purchased");
            } else {
                status("processing"); // Retry from Play's owned purchases on next foreground.
            }
        }));
    }

    private void recoverPurchases() {
        if (client == null || !client.isReady()) return;
        client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(),
            (result, purchases) -> main.post(() -> {
                if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) return;
                unresolvedPurchase = false;
                for (Purchase purchase : purchases) process(purchase);
            }));
    }

    private void status(String state) {
        JSObject event = new JSObject();
        event.put("state", state);
        notifyListeners("coffeeStatus", event, true);
    }

    @Override protected void handleOnResume() {
        if (client != null && client.isReady()) recoverPurchases();
    }

    @Override protected void handleOnDestroy() {
        main.removeCallbacksAndMessages(null);
        if (client != null) client.endConnection();
    }
}
