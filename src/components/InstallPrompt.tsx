import { useEffect, useState } from "react";
import { Download, X, Share, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

type BIPEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "install-prompt-dismissed-at";
const DISMISS_HOURS = 24;

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  // iOS Safari
  (window.navigator as any).standalone === true;

const isIOS = () =>
  /iPhone|iPad|iPod/i.test(navigator.userAgent) && !(window as any).MSStream;

export const InstallPrompt = () => {
  const [deferred, setDeferred] = useState<BIPEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [iosHelp, setIosHelp] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;

    const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || 0);
    const dismissedRecently =
      dismissedAt && Date.now() - dismissedAt < DISMISS_HOURS * 3600 * 1000;
    if (dismissedRecently) return;

    const onBIP = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BIPEvent);
      setVisible(true);
    };
    window.addEventListener("beforeinstallprompt", onBIP);

    // iOS has no beforeinstallprompt — show our manual banner
    if (isIOS()) setVisible(true);

    const onInstalled = () => setVisible(false);
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBIP);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setVisible(false);
    setIosHelp(false);
  };

  const install = async () => {
    if (deferred) {
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      if (outcome === "accepted") setVisible(false);
      else dismiss();
      setDeferred(null);
    } else if (isIOS()) {
      setIosHelp(true);
    }
  };

  if (!visible) return null;

  return (
    <div
      className="fixed left-1/2 -translate-x-1/2 z-[100] w-[calc(100%-1.5rem)] max-w-md"
      style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 5.5rem)" }}
    >
      <div className="rounded-2xl border border-cyan-400/30 bg-neutral-950/95 backdrop-blur-xl shadow-[0_10px_40px_-5px_rgba(6,182,212,0.4)] p-4">
        <div className="flex items-start gap-3">
          <img
            src="/app-icon-192.png"
            alt="App icon"
            width={48}
            height={48}
            loading="lazy"
            className="h-12 w-12 rounded-xl flex-shrink-0"
          />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-white">Install for9nit</p>
            <p className="text-xs text-neutral-400 mt-0.5">
              {iosHelp
                ? "Tap Share, then 'Add to Home Screen'."
                : "Get the full app experience on your device."}
            </p>

            {iosHelp && (
              <div className="mt-2 flex items-center gap-2 text-[11px] text-neutral-300">
                <Share className="h-3.5 w-3.5 text-cyan-400" />
                <span>→</span>
                <Plus className="h-3.5 w-3.5 text-cyan-400" />
                <span>Add to Home Screen</span>
              </div>
            )}
          </div>
          <button
            onClick={dismiss}
            aria-label="Dismiss"
            className="text-neutral-500 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {!iosHelp && (
          <div className="mt-3 flex gap-2">
            <Button
              onClick={install}
              size="sm"
              className="flex-1 bg-cyan-500 hover:bg-cyan-400 text-black font-semibold"
            >
              <Download className="h-4 w-4 mr-1" />
              Install
            </Button>
            <Button
              onClick={dismiss}
              size="sm"
              variant="ghost"
              className="text-neutral-400 hover:text-white"
            >
              Not now
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default InstallPrompt;
