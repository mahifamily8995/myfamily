"use client";

import { useEffect, useState } from "react";
import { BellOff, BellRing, Download, Share, Smartphone, SquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import { removePushSubscriptionAction, savePushSubscriptionAction, sendTestPushAction } from "./actions";

type Status = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function isIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** Short description of the browser context, to help diagnose a "blocked" state. */
function diagnostics() {
  if (typeof navigator === "undefined") return "";
  const ua = navigator.userAgent;
  const browser = /SamsungBrowser/i.test(ua)
    ? "Samsung Internet"
    : /EdgA|Edg\//i.test(ua)
      ? "Edge"
      : /CriOS|Chrome/i.test(ua)
        ? "Chrome"
        : /Firefox|FxiOS/i.test(ua)
          ? "Firefox"
          : /Safari/i.test(ua)
            ? "Safari"
            : "Other browser";
  const where = isStandalone() ? "installed app" : "browser tab";
  const perm = typeof Notification !== "undefined" ? Notification.permission : "n/a";
  return `${browser} · ${where} · permission: ${perm}`;
}

/** Rejects with a friendly message if a step takes too long (never spins forever). */
function withTimeout<T>(p: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(message)), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

/** Registers /sw.js (if needed) and waits until it is active. */
async function getActiveRegistration(): Promise<ServiceWorkerRegistration> {
  const reg = (await navigator.serviceWorker.getRegistration("/")) ?? (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
  if (reg.active) return reg;
  const worker = reg.installing ?? reg.waiting;
  if (worker) {
    await new Promise<void>((resolve) => {
      if (worker.state === "activated") return resolve();
      worker.addEventListener("statechange", () => worker.state === "activated" && resolve());
    });
  }
  return reg;
}

async function detect(): Promise<Status> {
  await Promise.resolve();
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (isIOS() && !isStandalone()) return "ios-install";
  if (!supported || !VAPID) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub ? "on" : "off";
}

/**
 * "Get alerts on this phone" card: turns push notifications on/off for this
 * device, sends a test, and helps install the app (Android prompt / iPhone guide).
 */
export function PushSetup({ compact = false }: { compact?: boolean }) {
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const pending = busy;
  const [installEvt, setInstallEvt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    let alive = true;
    detect().then((s) => alive && setStatus(s));
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    // Re-check when the user comes back from the phone's settings.
    const onVisible = () => {
      if (document.visibilityState === "visible") detect().then((s) => alive && setStatus(s));
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      window.removeEventListener("beforeinstallprompt", onPrompt);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // NOTE: deliberately NOT using useTransition here. The permission prompt can
  // stay open indefinitely, and a pending transition would hold back every
  // page navigation (menus would stop responding) until it finished.
  async function run(step: () => Promise<void>) {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      await step();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const enable = () =>
    run(async () => {
      setHint("Tap “Allow” when your browser asks about notifications (on a computer, look near the address bar).");
      const perm = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      setHint(null);
      if (perm !== "granted") {
        setStatus(perm === "denied" ? "denied" : "off");
        if (perm !== "denied") setError("Notifications were not allowed. Tap the button again and choose “Allow”.");
        return;
      }
      const reg = await withTimeout(getActiveRegistration(), 15000, "The app's background service didn't start. Reload the page and try again.");
      const existing = await reg.pushManager.getSubscription();
      const sub =
        existing ??
        (await withTimeout(
          reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID) }),
          20000,
          "Couldn't reach the notification service. Check your internet connection and try again.",
        ));
      const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
      const res = await withTimeout(
        savePushSubscriptionAction({ endpoint: json.endpoint, keys: json.keys, userAgent: navigator.userAgent }),
        15000,
        "Couldn't save this device. Please try again.",
      );
      if (!res.ok) throw new Error(res.error);
      setStatus("on");
      setMessage("Notifications are on for this device. Tap “Send me a test” to check.");
    });

  const disable = () =>
    run(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await removePushSubscriptionAction(sub.endpoint);
        await sub.unsubscribe();
      }
      setStatus("off");
    });

  const test = () =>
    run(async () => {
      const res = await withTimeout(sendTestPushAction(), 20000, "The test took too long. Please try again.");
      if (res.ok) setMessage("Test sent — it should pop up in a few seconds.");
      else setError(res.error);
    });

  if (status === "loading") return null;
  if (compact && (status === "on" || status === "unsupported" || status === "denied")) return null;

  return (
    <div
      className={cn(
        "rounded-2xl border p-4",
        status === "on" ? "border-emerald-200 bg-emerald-50/60" : "border-gold-300 bg-gold-50/70",
      )}
    >
      <div className="flex items-start gap-3">
        <span className="bg-brand-gradient flex h-10 w-10 shrink-0 items-center justify-center rounded-full ring-2 ring-gold-400/60">
          {status === "on" ? <BellRing className="h-5 w-5 text-gold-300" /> : <Smartphone className="h-5 w-5 text-gold-300" />}
        </span>
        <div className="min-w-0 flex-1 text-sm">
          {status === "ios-install" && (
            <>
              <p className="font-semibold text-brand-900">Get VALVIYAZH alerts on your iPhone</p>
              <p className="mt-1 text-slate-600">Apple only allows notifications after the app is on your Home Screen:</p>
              <ol className="mt-2 space-y-1.5 text-slate-700">
                <li className="flex items-center gap-2">
                  <span className="font-semibold text-gold-700">1.</span> Open this page in <strong>Safari</strong> and tap
                  <Share className="inline h-4 w-4 text-sky-600" aria-label="Share" /> <strong>Share</strong>
                </li>
                <li className="flex items-center gap-2">
                  <span className="font-semibold text-gold-700">2.</span> Choose
                  <SquarePlus className="inline h-4 w-4" aria-hidden /> <strong>Add to Home Screen</strong>
                </li>
                <li className="flex items-center gap-2">
                  <span className="font-semibold text-gold-700">3.</span> Open VALVIYAZH from the Home Screen and come back here
                </li>
              </ol>
              <p className="mt-2 text-xs text-slate-500">Needs iOS 16.4 or later.</p>
            </>
          )}
          {status === "unsupported" && (
            <>
              <p className="font-semibold text-brand-900">Notifications aren&apos;t available here</p>
              <p className="mt-1 text-slate-600">
                {VAPID
                  ? "This browser doesn't support push notifications. Try Chrome on Android, or the installed app on iPhone."
                  : "Push keys are not configured yet (see SETUP.md)."}
              </p>
            </>
          )}
          {status === "denied" && (
            <>
              <p className="font-semibold text-brand-900">Notifications are blocked for this site</p>
              <p className="mt-1 text-slate-600">
                A website can&apos;t unblock itself — please allow it once in your settings:
              </p>
              {isIOS() ? (
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-slate-700">
                  <li>
                    Open <strong>Settings</strong> → <strong>Notifications</strong> → <strong>VALVIYAZH</strong>
                  </li>
                  <li>
                    Turn on <strong>Allow Notifications</strong>
                  </li>
                </ol>
              ) : (
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-slate-700">
                  <li>
                    Long-press the <strong>VALVIYAZH</strong> icon → <strong>App info</strong> → <strong>Notifications</strong>{" "}
                    → turn <strong>on</strong>
                  </li>
                  <li>
                    <strong>Chrome:</strong> ⋮ → Settings → Site settings → Notifications → <strong>valviyazh.vercel.app</strong>{" "}
                    → <strong>Allow</strong>
                  </li>
                  <li>
                    <strong>Samsung Internet:</strong> ≡ → Settings → Sites and downloads → Notifications →{" "}
                    <strong>valviyazh.vercel.app</strong> → <strong>Allow</strong>
                  </li>
                </ol>
              )}
              <p className="mt-2 text-xs text-slate-500">
                Still blocked? Check the browser&apos;s master switch (Site settings → Notifications → “Sites can ask”),
                or use “Clear &amp; reset” for this site, or uninstall and reinstall the app. Then tap “Check again”.
              </p>
              <p className="mt-1 text-[11px] text-slate-400">Device check: {diagnostics()}</p>
            </>
          )}
          {status === "off" && (
            <>
              <p className="font-semibold text-brand-900">Get alerts on this device</p>
              <p className="mt-1 text-slate-600">
                EMI due dates, reminders, birthdays and school dates will pop up automatically — even when the app is
                closed.
              </p>
            </>
          )}
          {status === "on" && (
            <>
              <p className="font-semibold text-emerald-900">Alerts are on for this device</p>
              <p className="mt-1 text-slate-600">Turn them on separately on each phone or computer you use.</p>
            </>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            {status === "off" && (
              <Button size="sm" onClick={enable} loading={pending}>
                <BellRing className="h-4 w-4" /> Turn on notifications
              </Button>
            )}
            {status === "denied" && (
              <Button
                size="sm"
                variant="brand"
                loading={pending}
                onClick={() =>
                  run(async () => {
                    const s = await detect();
                    setStatus(s);
                    if (s === "denied") setError("Still blocked. Please check both settings above, then try again.");
                    else if (s === "off") setMessage("Unblocked! Now tap “Turn on notifications”.");
                  })
                }
              >
                Check again
              </Button>
            )}
            {status === "on" && (
              <>
                <Button size="sm" variant="brand" onClick={test} loading={pending}>
                  Send me a test
                </Button>
                <Button size="sm" variant="outline" onClick={disable} loading={pending}>
                  <BellOff className="h-4 w-4" /> Turn off
                </Button>
              </>
            )}
            {installEvt && (
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  await installEvt.prompt();
                  await installEvt.userChoice;
                  setInstallEvt(null);
                }}
              >
                <Download className="h-4 w-4" /> Install app
              </Button>
            )}
          </div>
          {busy && hint && <p className="mt-2 text-sm font-medium text-gold-800">{hint}</p>}
          {message && <p className="mt-2 text-sm text-emerald-700">{message}</p>}
          <div className="mt-2">
            <FormError message={error} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Registers the service worker once per page load (needed for push + install). */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }
  }, []);
  return null;
}
