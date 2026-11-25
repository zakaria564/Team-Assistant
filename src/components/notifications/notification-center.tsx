
"use client";

import React, { useState, useEffect, useCallback } from "react";
import { 
  Bell, 
  CheckCheck, 
  Trash2, 
  Info, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle,
  Clock,
  ExternalLink,
  RefreshCcw,
  ShieldAlert,
  Database
} from "lucide-react";
import { 
  DropdownMenu, 
  DropdownMenuTrigger, 
  DropdownMenuContent, 
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { db, auth } from "@/lib/firebase";
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  orderBy, 
  doc, 
  updateDoc, 
  deleteDoc, 
  writeBatch
} from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import { cn } from "@/lib/utils";
import Link from "next/link";

export function NotificationCenter() {
  const [user] = useAuthState(auth);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const fetchNotifications = useCallback(() => {
    if (!user || !mounted) return;

    setLoading(true);
    setError(null);

    const q = query(
      collection(db, "notifications"),
      where("userId", "==", user.uid),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(q, 
      (snap) => {
        const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        setNotifications(data);
        setLoading(false);
        setError(null);
      },
      (err: any) => {
        console.error("Firestore Error (Notifications):", err);
        setLoading(false);
        if (err.code === 'failed-precondition') {
          setError("INDEX_REQUIRED");
        } else {
          setError("Impossible de charger les notifications.");
        }
      }
    );

    return unsubscribe;
  }, [user, mounted]);

  useEffect(() => {
    const unsub = fetchNotifications();
    return () => { if (unsub) unsub(); };
  }, [fetchNotifications]);

  const unreadCount = notifications.filter(n => !n.read).length;

  const markAsRead = async (id: string) => {
    try {
      await updateDoc(doc(db, "notifications", id), { read: true });
    } catch (e) { console.error(e); }
  };

  const markAllAsRead = async () => {
    if (!user) return;
    const batch = writeBatch(db);
    notifications.filter(n => !n.read).forEach(n => {
      batch.update(doc(db, "notifications", n.id), { read: true });
    });
    await batch.commit();
  };

  const deleteAll = async () => {
    if (!user) return;
    const batch = writeBatch(db);
    notifications.forEach(n => {
      batch.delete(doc(db, "notifications", n.id));
    });
    await batch.commit();
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'success': return <CheckCircle2 className="h-4 w-4 text-emerald-500" />;
      case 'error': return <XCircle className="h-4 w-4 text-destructive" />;
      case 'warning': return <AlertTriangle className="h-4 w-4 text-orange-500" />;
      default: return <Info className="h-4 w-4 text-blue-500" />;
    }
  };

  const filteredNotifications = filter 
    ? notifications.filter(n => n.type === filter)
    : notifications;

  if (!mounted) {
    return <div className="h-10 w-10 rounded-full bg-muted/20" />;
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative h-10 w-10 rounded-full hover:bg-slate-100 group transition-all">
          <Bell className="h-5 w-5 text-slate-500 group-hover:text-primary" />
          {unreadCount > 0 && (
            <span className="absolute top-2 right-2 h-4 min-w-[16px] px-1 bg-primary text-primary-foreground rounded-full border-2 border-white dark:border-slate-900 flex items-center justify-center text-[8px] font-black animate-in zoom-in">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-[380px] p-0 rounded-2xl shadow-2xl border-slate-200 overflow-hidden bg-white dark:bg-slate-900" align="end">
        <div className="p-4 bg-[#111C2E] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-sm font-black uppercase tracking-tight italic">Alertes Système</span>
            <Badge className="bg-primary text-primary-foreground font-black text-[9px] h-5 border-none">{notifications.length}</Badge>
          </div>
          <div className="flex gap-1">
            <Button variant="ghost" size="icon" className="h-8 w-8 text-white/50 hover:text-primary hover:bg-white/10" onClick={markAllAsRead} title="Tout lire">
              <CheckCheck className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-white/50 hover:text-red-400 hover:bg-white/10" onClick={deleteAll} title="Nettoyer">
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="p-2 border-b bg-slate-50 dark:bg-slate-950 flex items-center gap-2 overflow-x-auto scrollbar-none">
          <Button 
            variant={filter === null ? "secondary" : "ghost"} 
            size="sm" 
            className="h-7 text-[9px] font-black uppercase rounded-full"
            onClick={() => setFilter(null)}
          >
            Tous
          </Button>
          {['success', 'warning', 'error', 'info'].map(t => (
            <Button 
              key={t}
              variant={filter === t ? "secondary" : "ghost"} 
              size="sm" 
              className="h-7 text-[9px] font-black uppercase rounded-full"
              onClick={() => setFilter(t)}
            >
              {t === 'success' ? 'Succès' : t === 'warning' ? 'Alertes' : t === 'error' ? 'Erreurs' : 'Infos'}
            </Button>
          ))}
        </div>

        <ScrollArea className="h-[400px]">
          {error === "INDEX_REQUIRED" ? (
              <div className="flex flex-col items-center justify-center h-[350px] p-8 text-center gap-6">
                  <Database className="h-12 w-12 text-orange-400 animate-pulse" />
                  <div className="space-y-2">
                      <p className="text-sm font-black uppercase text-slate-900 dark:text-white leading-tight">Indexation Firestore Recommandée</p>
                      <p className="text-[10px] text-slate-500 font-bold leading-relaxed">
                        Pour trier vos alertes par date, Firebase doit construire un index. <br/>
                        <span className="text-primary font-black uppercase">Veuillez cliquer sur le lien bleu dans votre console Firebase</span> ou patienter 5 minutes si vous l'avez déjà fait.
                      </p>
                  </div>
                  <Button variant="default" size="sm" onClick={() => fetchNotifications()} className="h-10 text-[10px] font-black uppercase tracking-widest gap-2 px-8">
                      <RefreshCcw className="h-4 w-4" /> Re-synchroniser
                  </Button>
              </div>
          ) : error ? (
              <div className="flex flex-col items-center justify-center h-[300px] p-8 text-center gap-4">
                  <ShieldAlert className="h-10 w-10 text-destructive" />
                  <p className="text-xs font-black uppercase">{error}</p>
                  <Button variant="outline" size="sm" onClick={() => fetchNotifications()} className="h-8 text-[9px] font-black uppercase tracking-widest gap-2">
                      <RefreshCcw className="h-3 w-3" /> Réessayer
                  </Button>
              </div>
          ) : filteredNotifications.length > 0 ? (
            <div className="flex flex-col">
              {filteredNotifications.map((n) => (
                <div 
                  key={n.id} 
                  className={cn(
                    "p-4 border-b border-slate-100 dark:border-slate-800 last:border-0 flex gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors group relative cursor-pointer",
                    !n.read && "bg-primary/5 border-l-4 border-l-primary"
                  )}
                  onClick={() => markAsRead(n.id)}
                >
                  <div className="mt-1 shrink-0">
                    {getIcon(n.type)}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className={cn("text-xs font-black uppercase tracking-tight truncate", !n.read ? "text-[#111C2E] dark:text-white" : "text-slate-500")}>
                        {n.title}
                      </p>
                      <span className="text-[8px] font-bold text-slate-400 whitespace-nowrap flex items-center gap-1">
                        <Clock className="h-2 w-2" />
                        {n.createdAt ? formatDistanceToNow(n.createdAt.toDate(), { addSuffix: true, locale: fr }) : 'Maintenant'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                      {n.message}
                    </p>
                    {n.link && (
                      <Link 
                        href={n.link} 
                        className="text-[9px] font-black text-primary uppercase flex items-center gap-1 hover:underline pt-1"
                      >
                        Voir le dossier <ExternalLink className="h-2.5 w-2.5" />
                      </Link>
                    )}
                  </div>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity absolute top-2 right-2"
                    onClick={(e) => { 
                      e.stopPropagation(); 
                      deleteDoc(doc(db, "notifications", n.id));
                    }}
                  >
                    <Trash2 className="h-3 w-3 text-slate-300 hover:text-red-500" />
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-[300px] text-center p-8 opacity-20">
              <Bell className="h-12 w-12 mb-4 text-slate-300" />
              <p className="text-xs font-black uppercase tracking-widest italic">Aucune alerte</p>
            </div>
          )}
        </ScrollArea>

        {notifications.length > 0 && !error && (
          <div className="p-2 border-t bg-slate-50 dark:bg-slate-950">
            <Button variant="ghost" className="w-full h-8 text-[9px] font-black uppercase tracking-widest text-slate-400 hover:text-primary">
              Fermer le centre
            </Button>
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
