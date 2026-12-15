"use client";

import React, { useState, useEffect, useMemo, use } from "react";
import { useRouter } from "next/navigation";
import { 
    doc, 
    onSnapshot, 
    collection, 
    query, 
    where, 
    getDocs,
    writeBatch,
    serverTimestamp
} from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { 
    Loader2, 
    ArrowLeft, 
    Home, 
    User, 
    Phone, 
    Mail, 
    Fingerprint, 
    MapPin, 
    Users, 
    CreditCard, 
    Wallet, 
    ChevronRight,
    PlusCircle,
    Trash2,
    Edit,
    ExternalLink,
    MessageSquare
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useAuthState } from "react-firebase-hooks/auth";
import Link from "next/link";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

const DetailItem = ({ icon: Icon, label, value, href }: { icon: any, label: string, value?: string, href?: string }) => (
    <div className="flex items-start gap-3 p-4 bg-muted/20 rounded-2xl border border-border transition-all hover:bg-muted/30 group">
      <Icon className={cn("h-4 w-4 md:h-5 md:w-5 mt-0.5 shrink-0", href ? "text-primary" : "text-muted-foreground")} />
      <div className="min-w-0 flex-1">
        <p className="text-[7px] md:text-[8px] font-black uppercase text-muted-foreground tracking-widest mb-0.5 md:mb-1">{label}</p>
        {href ? (
          <a href={href} target={href.startsWith('http') ? "_blank" : undefined} rel="noopener noreferrer" className="text-xs md:text-sm font-bold text-foreground hover:text-primary flex items-center gap-1.5 transition-colors break-all">
            {value || "---"} <ExternalLink className="h-2.5 w-2.5 opacity-50 group-hover:opacity-100" />
          </a>
        ) : (
          <p className="text-xs md:text-sm font-bold text-foreground truncate uppercase">{value || "---"}</p>
        )}
      </div>
    </div>
);

export default function FamilyDetailPage(props: PageProps) {
    const params = use(props.params);
    const searchParams = use(props.searchParams);
    const familyId = params.id;
    
    const [user, loadingUser] = useAuthState(auth);
    const router = useRouter();
    const [guardian, setGuardian] = useState<any>(null);
    const [children, setChildren] = useState<any[]>([]);
    const [payments, setPayments] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!familyId || loadingUser) return;
        if (!user) {
            setLoading(false);
            return;
        }
        
        const unsubGuardian = onSnapshot(doc(db, "guardians", familyId), (snap) => {
            if (snap.exists()) {
                setGuardian({ id: snap.id, ...snap.data() });
            } else {
                router.push('/dashboard/families');
            }
            setLoading(false);
        }, (error) => {
            console.error(error);
            setLoading(false);
        });

        const qChildren = query(collection(db, "players"), where("guardianId", "==", familyId));
        const unsubChildren = onSnapshot(qChildren, (snap) => {
            setChildren(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        });

        return () => { 
            unsubGuardian(); 
            unsubChildren(); 
        };
    }, [familyId, user, loadingUser, router]);

    useEffect(() => {
        if (children.length === 0 || !user) return;
        const childIds = children.map(c => c.id);
        
        const qPayments = query(collection(db, "payments"), where("playerId", "in", childIds));
        const unsubPayments = onSnapshot(qPayments, (snap) => {
            const data = snap.docs.map(d => {
                const p = d.data();
                const paid = (p.transactions || []).reduce((sum: number, t: any) => sum + (parseFloat(t.amount?.toString() || "0")), 0);
                return { id: d.id, ...p, amountPaid: paid, amountRemaining: Math.max(0, (p.totalAmount || 0) - paid) };
            });
            setPayments(data);
        });

        return () => unsubPayments();
    }, [children, user]);

    if (loading || loadingUser) return (
        <div className="flex flex-col items-center justify-center py-40">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
            <p className="mt-4 text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground animate-pulse">Accès au dossier familial...</p>
        </div>
    );

    if (!user && !loadingUser) { router.push('/login'); return null; }
    if (!guardian) return null;

    return (
        <div className="space-y-4 md:space-y-10 animate-in fade-in duration-500 max-w-7xl mx-auto pb-10">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3 md:gap-6">
                    <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-xl md:rounded-2xl bg-card border border-border h-9 w-9 md:h-12 md:w-12 hover:bg-muted text-foreground shrink-0 shadow-sm">
                        <ArrowLeft className="h-4 w-4 md:h-6 md:w-6" />
                    </Button>
                    <div className="min-w-0">
                        <h1 className="text-xl md:text-4xl font-black uppercase tracking-tight italic text-foreground leading-none truncate pr-2">Dossier Familial</h1>
                        <div className="flex items-center gap-2 mt-1 md:mt-2 text-[8px] md:text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                            <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                            <span>Réf : {guardian.id.substring(0, 8).toUpperCase()}</span>
                        </div>
                    </div>
                </div>
                <Button asChild className="w-full md:w-auto bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl md:rounded-2xl h-10 md:h-14 px-6 md:px-8 font-black uppercase tracking-widest text-[8px] md:text-[10px] shadow-xl">
                    <Link href={`/dashboard/players/add?guardianId=${guardian.id}`} className="flex items-center justify-center gap-2 md:gap-3">
                        <PlusCircle className="h-4 w-4 md:h-5 md:w-5" /> AJOUTER ENFANT
                    </Link>
                </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 md:gap-10">
                <div className="lg:col-span-1 space-y-4 md:space-y-6">
                    <Card className="border-none shadow-2xl bg-card rounded-3xl md:rounded-[48px] overflow-hidden">
                        <CardContent className="pt-8 md:pt-12 flex flex-col items-center gap-4 md:gap-8">
                            <div className="h-28 w-28 md:h-40 md:w-40 border-4 md:border-8 border-secondary rounded-[32px] md:rounded-[48px] overflow-hidden bg-background shadow-xl flex items-center justify-center">
                                <User className="h-10 w-10 md:h-16 md:w-16 text-muted-foreground" />
                            </div>
                            <div className="text-center space-y-2 md:space-y-3 pb-8 md:pb-10">
                                <h2 className="text-xl md:text-3xl font-black uppercase tracking-tight italic text-foreground leading-tight px-4 truncate max-w-full">
                                    {guardian.firstName} {guardian.lastName}
                                </h2>
                                <Badge className="bg-primary/10 text-primary border-none text-[7px] md:text-[10px] font-black tracking-widest uppercase py-1 px-4 md:px-6">
                                    TUTEUR RÉFÉRENT
                                </Badge>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="lg:col-span-3 space-y-4 md:space-y-10">
                    <Tabs defaultValue="children" className="w-full">
                        <div className="overflow-x-auto scrollbar-none mb-4 md:mb-10">
                            <TabsList className="grid w-max min-w-full grid-cols-3 h-11 md:h-16 bg-card p-1 rounded-xl md:rounded-[32px] border border-border shadow-xl">
                                <TabsTrigger value="children" className="rounded-lg md:rounded-2xl font-black uppercase text-[8px] md:text-[10px] tracking-widest px-4 md:px-8 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                                    Enfants ({children.length})
                                </TabsTrigger>
                                <TabsTrigger value="finances" className="rounded-lg md:rounded-2xl font-black uppercase text-[8px] md:text-[10px] tracking-widest px-4 md:px-8 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                                    Comptabilité
                                </TabsTrigger>
                                <TabsTrigger value="info" className="rounded-lg md:rounded-2xl font-black uppercase text-[8px] md:text-[10px] tracking-widest px-4 md:px-8 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                                    Coordonnées
                                </TabsTrigger>
                            </TabsList>
                        </div>

                        <TabsContent value="children" className="space-y-3 md:space-y-6 outline-none">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-6">
                                {children.map((child) => (
                                    <Link key={child.id} href={`/dashboard/players/${child.id}`}>
                                        <div className="bg-card p-4 md:p-6 rounded-2xl md:rounded-[32px] border border-border hover:border-primary/30 transition-all group flex items-center gap-4 md:gap-6 shadow-lg">
                                            <div className="relative shrink-0">
                                                <Avatar className="h-14 w-14 md:h-20 md:w-20 border-2 md:border-4 border-border shadow-2xl">
                                                    <AvatarImage src={child.photoUrl} className="object-cover" />
                                                    <AvatarFallback className="bg-primary/10 text-primary font-black text-lg md:text-xl italic">{child.name.charAt(0)}</AvatarFallback>
                                                </Avatar>
                                                <div className="absolute -top-1 -right-1 bg-primary text-primary-foreground border border-background text-[7px] md:text-[9px] font-black h-5 w-5 md:h-6 md:w-6 rounded-full flex items-center justify-center">
                                                    #{child.number || '--'}
                                                </div>
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <h4 className="text-sm md:text-lg font-black uppercase tracking-tight italic text-foreground group-hover:text-primary transition-colors truncate pr-2">
                                                    {child.firstName} {child.name}
                                                </h4>
                                                <div className="flex items-center gap-1.5 md:gap-2 mt-1">
                                                    <Badge variant="outline" className="text-[6px] md:text-[8px] font-black uppercase tracking-widest text-muted-foreground border-border px-1.5 h-4 md:h-5">
                                                        {child.category}
                                                    </Badge>
                                                    <Badge className={cn(
                                                        "text-[6px] md:text-[8px] font-black uppercase px-1.5 h-4 md:h-5 border-none",
                                                        child.status === 'Actif' ? "bg-emerald-500/10 text-emerald-500" : "bg-red-500/10 text-red-500"
                                                    )}>
                                                        {child.status}
                                                    </Badge>
                                                </div>
                                            </div>
                                            <div className="h-8 w-8 md:h-10 md:w-10 rounded-lg md:rounded-xl bg-muted/30 flex items-center justify-center text-muted-foreground shrink-0">
                                                <ChevronRight className="h-4 w-4 md:h-5 md:w-5" />
                                            </div>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        </TabsContent>

                        <TabsContent value="finances" className="space-y-3 md:space-y-6 outline-none">
                            {children.map(child => {
                                const childPayments = payments.filter(p => p.playerId === child.id);
                                const childRemaining = childPayments.reduce((sum, p) => sum + p.amountRemaining, 0);
                                return (
                                    <div key={child.id} className="bg-card rounded-2xl md:rounded-[32px] border border-border overflow-hidden shadow-xl">
                                        <div className="p-4 md:p-6 bg-muted/30 flex items-center justify-between gap-4">
                                            <div className="flex items-center gap-3 md:gap-4 min-w-0">
                                                <Avatar className="h-8 w-8 md:h-10 md:w-10 border border-border shrink-0">
                                                    <AvatarImage src={child.photoUrl} className="object-cover" />
                                                    <AvatarFallback className="bg-primary/20 text-primary font-black text-[10px] italic">{child.name.charAt(0)}</AvatarFallback>
                                                </Avatar>
                                                <span className="font-black uppercase italic text-foreground text-xs md:text-sm truncate pr-2">{child.firstName} {child.name}</span>
                                            </div>
                                            <div className="flex items-center gap-2 md:gap-4 shrink-0">
                                                <span className={cn("text-[10px] md:text-sm font-black italic", childRemaining > 0 ? "text-red-500" : "text-emerald-500")}>Reste : {childRemaining} DH</span>
                                                <Button variant="ghost" size="icon" asChild className="h-7 w-7 md:h-8 md:w-8 hover:bg-muted"><Link href={`/dashboard/players/${child.id}?tab=finances`}><ExternalLink className="h-3.5 w-3.5 md:h-4 md:w-4" /></Link></Button>
                                            </div>
                                        </div>
                                        <div className="p-1 md:p-2 space-y-1">
                                            {childPayments.map(p => (
                                                <div key={p.id} className="flex items-center justify-between p-3 md:p-4 rounded-xl md:rounded-2xl hover:bg-muted/30 transition-colors border border-transparent hover:border-border gap-4">
                                                    <div className="flex items-center gap-3 md:gap-4 min-w-0">
                                                        <div className={cn("h-7 w-7 md:h-8 md:w-8 rounded-lg md:rounded-xl flex items-center justify-center shrink-0", p.type === 'registration' ? "bg-primary/10 text-primary" : "bg-accent/10 text-accent")}>{p.type === 'registration' ? <CreditCard className="h-3.5 w-3.5 md:h-4 md:w-4" /> : <Wallet className="h-3.5 w-3.5 md:h-4 md:w-4" />}</div>
                                                        <div className="flex flex-col min-w-0">
                                                            <span className="text-[8px] md:text-[10px] font-black text-foreground uppercase truncate pr-2">{p.description}</span>
                                                            <span className="text-[6px] md:text-[8px] font-bold text-muted-foreground uppercase tracking-widest">{p.type === 'registration' ? 'INSCRIPTION' : 'COTISATION'}</span>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2 md:gap-8 shrink-0">
                                                        <div className="text-right hidden sm:block">
                                                            <p className="text-[7px] md:text-[8px] font-bold text-muted-foreground uppercase">Dû</p>
                                                            <p className="text-[10px] md:text-xs font-black text-foreground">{p.totalAmount} DH</p>
                                                        </div>
                                                        <div className="text-right">
                                                            <p className="text-[7px] md:text-[9px] font-bold text-muted-foreground uppercase">Reste</p>
                                                            <p className={cn("text-[10px] md:text-xs font-black italic", p.amountRemaining > 0 ? "text-red-500" : "text-emerald-500")}>{p.amountRemaining} DH</p>
                                                        </div>
                                                        <Badge className={cn("text-[6px] md:text-[7px] font-black uppercase px-1.5 md:px-2 h-4 border-none", p.status === 'Payé' ? "bg-emerald-500/20 text-emerald-500" : "bg-red-500/10 text-red-500")}>{p.status}</Badge>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </TabsContent>

                        <TabsContent value="info" className="space-y-4 md:space-y-6 outline-none">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                                <div className="bg-card p-6 md:p-8 rounded-3xl md:rounded-[40px] border border-border space-y-4 md:space-y-8 shadow-xl">
                                    <h3 className="text-xs md:text-sm font-black text-primary uppercase tracking-widest italic flex items-center gap-3"><User className="h-4 w-4 md:h-5 md:w-5" /> État Civil Tuteur</h3>
                                    <div className="space-y-4 md:space-y-6">
                                        <DetailItem 
                                            icon={Fingerprint} 
                                            label="N° CIN" 
                                            value={guardian.cin} 
                                        />
                                        <DetailItem 
                                            icon={MapPin} 
                                            label="Adresse" 
                                            value={guardian.address || 'Non spécifiée'} 
                                            href={guardian.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(guardian.address)}` : undefined}
                                        />
                                    </div>
                                </div>
                                <div className="bg-card p-6 md:p-8 rounded-3xl md:rounded-[40px] border border-border space-y-4 md:space-y-8 shadow-xl">
                                    <h3 className="text-xs md:text-sm font-black text-primary uppercase tracking-widest italic flex items-center gap-3"><Phone className="h-4 w-4 md:h-5 md:w-5" /> Communication</h3>
                                    <div className="space-y-4 md:space-y-6">
                                        <DetailItem 
                                            icon={Phone} 
                                            label="Téléphone" 
                                            value={guardian.phone} 
                                            href={guardian.phone ? `tel:${guardian.phone}` : undefined}
                                        />
                                        <DetailItem 
                                            icon={MessageSquare} 
                                            label="WhatsApp" 
                                            value={guardian.whatsapp || '---'} 
                                            href={guardian.whatsapp ? `https://wa.me/${guardian.whatsapp.replace(/\s+/g, '')}` : undefined}
                                        />
                                        <DetailItem 
                                            icon={Mail} 
                                            label="Email" 
                                            value={guardian.email || 'N/A'} 
                                            href={guardian.email ? `mailto:${guardian.email}` : undefined}
                                        />
                                    </div>
                                </div>
                            </div>
                        </TabsContent>
                    </Tabs>
                </div>
            </div>
        </div>
    );
}