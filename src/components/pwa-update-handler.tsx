
"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { RefreshCcw, Sparkles, X } from "lucide-react";
import { toast } from "@/hooks/use-toast";

export function PWAUpdateHandler() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      // Écouter les changements de contrôleur (nouvelle version activée)
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        window.location.reload();
      });

      // Vérifier périodiquement les mises à jour
      const checkUpdate = async () => {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          setRegistration(reg);
          reg.update();
          
          if (reg.waiting) {
            setNeedRefresh(true);
          }

          reg.addEventListener("updatefound", () => {
            const newWorker = reg.installing;
            if (newWorker) {
              newWorker.addEventListener("statechange", () => {
                if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
                  setNeedRefresh(true);
                }
              });
            }
          });
        }
      };

      checkUpdate();
      const interval = setInterval(checkUpdate, 60 * 1000); // Vérifier toutes les minutes
      return () => clearInterval(interval);
    }
  }, []);

  const updateApp = () => {
    if (registration?.waiting) {
      registration.waiting.postMessage("SKIP_WAITING");
      setNeedRefresh(false);
    } else {
        window.location.reload();
    }
  };

  if (!needRefresh) return null;

  return (
    <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[200] w-[90vw] max-w-md animate-in slide-in-from-top-10 duration-700">
      <div className="bg-[#0B1220] border-2 border-primary/50 text-white p-4 rounded-[24px] shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 bg-primary/20 rounded-xl flex items-center justify-center">
            <Sparkles className="h-5 w-5 text-primary animate-pulse" />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-primary">Mise à jour disponible</p>
            <p className="text-xs font-bold text-slate-300">Nouvelles fonctionnalités prêtes.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            onClick={updateApp}
            className="bg-primary text-black hover:bg-[#A7E635] rounded-xl font-black uppercase text-[9px] h-9 px-4"
          >
            <RefreshCcw className="mr-2 h-3 w-3" /> Actualiser
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => setNeedRefresh(false)}
            className="h-8 w-8 rounded-lg hover:bg-white/10"
          >
            <X className="h-4 w-4 text-slate-500" />
          </Button>
        </div>
      </div>
    </div>
  );
}
