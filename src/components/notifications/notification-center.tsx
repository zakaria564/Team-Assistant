
"use client";

import React, { useState, useEffect } from "react";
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
  Filter
} from "lucide-react";
import { 
  DropdownMenu, 
  DropdownMenuTrigger, 
  DropdownMenuContent, 
  DropdownMenuHeader,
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
  writeBatch,
  getDocs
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
  const [filter, setFilter] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, "notifications"),
      where("userId", "==", user.uid),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setNotifications(data);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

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

  const deleteNotification = async (id: string) => {
    try {
      await deleteDoc(doc(db, "notifications", id));
    } catch (e) { console.error(e); }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'success': return <CheckCircle2 className="h-4 w-4 text-primary" />;
      case 'error': return <XCircle className="h-4 w-4 text-destructive" />;
      case 'warning': return <AlertTriangle className="h-4 w-4 text-orange-500" />;
      default: return <Info className="h-4 w-4 text-blue-500" />;
    }
  };

  const filteredNotifications = filter 
    ? notifications.filter(n => n.type === filter)
    : notifications;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative rounded-full hover:bg-primary/10 hover:text-primary transition-all">
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute top-2 right-2 h-4 min-w-[16px] px-1 bg-destructive text-white rounded-full border-2 border-card flex items-center justify-center text-[8px] font-black animate-in zoom-in">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-[380px] p-0 rounded-2xl shadow-2xl border-none overflow-hidden glass-card" align="end">
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-sm font-black uppercase tracking-tighter italic">Centre de Notifications</span>
            <Badge className="bg-primary text-slate-900 font-black text-[9px] h-5">{notifications.length}</Badge>
          </div>
          <div className="flex gap-1">
            <Button variant="ghost" size="icon" className="h-8 w-8 text-white/50 hover:text-primary hover:bg-white/10" onClick={markAllAsRead} title="Tout marquer comme lu">
              <CheckCheck className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-white/50 hover:text-destructive hover:bg-white/10" title="Nettoyer l'historique">
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="p-2 border-b bg-muted/30 flex items-center gap-2 overflow-x-auto scrollbar-none">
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
          {filteredNotifications.length > 0 ? (
            <div className="flex flex-col">
              {filteredNotifications.map((n) => (
                <div 
                  key={n.id} 
                  className={cn(
                    "p-4 border-b last:border-0 flex gap-4 hover:bg-muted/50 transition-colors group relative",
                    !n.read && "bg-primary/5 border-l-4 border-l-primary"
                  )}
                  onClick={() => markAsRead(n.id)}
                >
                  <div className="mt-1 shrink-0">
                    {getIcon(n.type)}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className={cn("text-xs font-black uppercase tracking-tight truncate", !n.read ? "text-slate-900" : "text-slate-500")}>
                        {n.title}
                      </p>
                      <span className="text-[8px] font-bold text-slate-400 whitespace-nowrap flex items-center gap-1">
                        <Clock className="h-2 w-2" />
                        {n.createdAt ? formatDistanceToNow(n.createdAt.toDate(), { addSuffix: true, locale: fr }) : 'A l\'instant'}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      {n.message}
                    </p>
                    {n.link && (
                      <Link 
                        href={n.link} 
                        className="text-[9px] font-black text-primary uppercase flex items-center gap-1 hover:underline pt-1"
                      >
                        Consulter <ExternalLink className="h-2.5 w-2.5" />
                      </Link>
                    )}
                  </div>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity absolute top-2 right-2"
                    onClick={(e) => { e.stopPropagation(); deleteNotification(n.id); }}
                  >
                    <Trash2 className="h-3 w-3 text-slate-300 hover:text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-[300px] text-center p-8 opacity-20">
              <Bell className="h-12 w-12 mb-4" />
              <p className="text-xs font-black uppercase tracking-widest italic">Aucune notification</p>
            </div>
          )}
        </ScrollArea>

        {notifications.length > 0 && (
          <div className="p-2 border-t bg-muted/20">
            <Button variant="ghost" className="w-full text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground hover:text-primary">
              Voir tout l'historique
            </Button>
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
