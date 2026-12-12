
"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Download, X } from "lucide-react";

export function PWAInstallButton() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showButton, setShowButton] = useState(false);

  useEffect(() => {
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowButton(true);
    });

    window.addEventListener("appinstalled", () => {
      setShowButton(false);
      setDeferredPrompt(null);
    });
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setDeferredPrompt(null);
      setShowButton(false);
    }
  };

  if (!showButton) return null;

  return (
    <div className="fixed bottom-6 left-6 right-6 z-[100] lg:left-auto lg:right-10 lg:bottom-10 animate-in slide-in-from-bottom-10 duration-700">
      <div className="bg-primary text-primary-foreground p-4 rounded-[24px] shadow-2xl flex items-center justify-between gap-4 border-2 border-white/20">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 bg-white/20 rounded-xl flex items-center justify-center">
            <Download className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest opacity-70">Application Mobile</p>
            <p className="text-sm font-black uppercase tracking-tight">Installer Team Manager Pro</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            onClick={handleInstallClick}
            className="bg-white text-primary hover:bg-white/90 rounded-xl font-black uppercase text-[10px] h-10 px-6"
          >
            Installer
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => setShowButton(false)}
            className="h-10 w-10 rounded-xl hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
