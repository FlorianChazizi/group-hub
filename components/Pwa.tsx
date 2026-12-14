"use client";

import { useEffect, useState } from "react";
import { removePushSub, savePushSub, sendTestPush } from "@/app/actions";
import { toast } from "./toast";

/* ---------- service worker: registered once, from the layout ---------- */
export function ServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    }
  }, []);
  return null;
}

/* ---------- "Install the app" card ---------- */
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const DISMISS_KEY = "gh-install-dismissed";

export function InstallCard({ alwaysShow = false }: { alwaysShow?: boolean }) {
  const [ready, setReady] = useState(false);
  const [standalone, setStandalone] = useState(true);
  const [isIOS, setIsIOS] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [promptEvent, setPromptEvent] = useState<InstallEvent | null>(null);

  useEffect(() => {
    // Browser-only checks, done after mount so server and client HTML match.
    /* eslint-disable react-hooks/set-state-in-effect */
    setStandalone(
      window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true,
    );
    setIsIOS(/iPad|iPhone|iPod/.test(navigator.userAgent));
    setDismissed(localStorage.getItem(DISMISS_KEY) === "1");
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */

    // Android/Chrome: the browser hands us an install prompt we can trigger from a button
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (!ready || standalone || (dismissed && !alwaysShow)) return null;

  async function install() {
    if (!promptEvent) return;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === "accepted") toast("Installed! Find Group Hub on your home screen");
    setPromptEvent(null);
  }

  return (
    <div className="card install">
      <div className="card-row">
        <span className="install-icon">📲</span>
        <div className="app-body">
          <strong>Add Group Hub to your home screen</strong>
          <span className="muted small">
            {isIOS
              ? "Tap Share ⎋, then “Add to Home Screen” ➕. Needed for reminders on iPhone."
              : promptEvent
                ? "Opens full-screen like a real app, one tap from your home screen."
                : "In your browser menu ⋮, tap “Install app” or “Add to Home screen”."}
          </span>
        </div>
      </div>
      <div className="app-actions">
        {promptEvent && (
          <button type="button" className="btn small" onClick={install}>
            Install
          </button>
        )}
        {!alwaysShow && (
          <button
            type="button"
            className="btn small secondary"
            onClick={() => {
              localStorage.setItem(DISMISS_KEY, "1");
              setDismissed(true);
            }}
          >
            Not now
          </button>
        )}
      </div>
    </div>
  );
}

/* ---------- daily reminder (push notifications) ---------- */
function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export function ReminderToggle() {
  const [status, setStatus] = useState<"loading" | "unsupported" | "off" | "on" | "blocked">("loading");
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  useEffect(() => {
    if (!key || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      setStatus("unsupported"); // eslint-disable-line react-hooks/set-state-in-effect
      return;
    }
    if (Notification.permission === "denied") {
      setStatus("blocked");
      return;
    }
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setStatus(sub ? "on" : "off"))
      .catch(() => setStatus("unsupported"));
  }, [key]);

  async function turnOn() {
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(key!),
      });
      await savePushSub(JSON.parse(JSON.stringify(sub)));
      setStatus("on");
      toast("Daily reminder on");
    } catch {
      setStatus(Notification.permission === "denied" ? "blocked" : "off");
      toast("Couldn't turn on notifications", { kind: "error" });
    }
  }

  async function turnOff() {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await removePushSub(sub.endpoint);
      await sub.unsubscribe();
    }
    setStatus("off");
    toast("Daily reminder off");
  }

  async function test() {
    const sent = await sendTestPush();
    toast(sent ? "Test notification sent" : "Not sent: is the reminder on for this device?", {
      kind: sent ? "ok" : "error",
    });
  }

  return (
    <div className="card">
      <div className="card-row">
        <span className="install-icon">🔔</span>
        <div className="app-body">
          <strong>Daily reminder</strong>
          <span className="muted small">
            {status === "unsupported" &&
              "Not available in this browser. On iPhone, add the app to your home screen first."}
            {status === "blocked" && "Notifications are blocked. Allow them in your browser's site settings."}
            {status === "off" && "Get one nudge in the evening if apps are still waiting for your test."}
            {status === "on" && "On for this device. You'll get one nudge if apps are still waiting."}
            {status === "loading" && "Checking…"}
          </span>
        </div>
      </div>
      {(status === "off" || status === "on") && (
        <div className="app-actions">
          {status === "off" ? (
            <button type="button" className="btn small" onClick={turnOn}>
              Turn on
            </button>
          ) : (
            <>
              <button type="button" className="btn small secondary" onClick={test}>
                Send a test
              </button>
              <button type="button" className="btn small secondary" onClick={turnOff}>
                Turn off
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
