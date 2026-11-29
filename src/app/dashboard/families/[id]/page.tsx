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
    ExternalLink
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

export default function FamilyDetailPage({ params, searchParams }: PageProps) {
    const { id: familyId } = use(params);
    const sParams = use(searchParams);
    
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
        
        // Guardian Info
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

        // Children (Players)
        const qChildren = query(collection(db, "players"), where("guardianId", "==", familyId));
        const unsubChildren = onSnapshot(qChildren, (snap) => {
            setChildren(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        });

        return () => { 
            unsubGuardian(); 
            unsubChildren(); 
        };
    }, [familyId, user, loadingUser, router]);

    // Financial Summary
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

    const financialStats = useMemo(() => {
        const totalDue = payments.reduce((sum, p) => sum + (p.totalAmount || 0), 0);
        const totalPaid = payments.reduce((sum, p) => sum + (p.amountPaid || 0), 0);
        const remaining = Math.max(0, totalDue - totalPaid);
        return { totalDue, totalPaid, remaining };
    }, [payments]);

    if (loading || loadingUser) return (
        <div className="flex flex-col items-center justify-center py-40">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <p className="mt-4 text-[10px] font-black uppercase tracking-[0.3em] text-slate-500 animate-pulse">Accès au dossier familial...</p>
        </div>
    );

    if (!user && !loadingUser) {
        router.push('/login');
        return null;
    }

    if (!guardian) return null;

    return (
        <div className="space-y-10 animate-in fade-in duration-500 max-w-7xl mx-auto">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-6">
                    <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-2xl bg-white/5 border border-white/5 h-12 w-12 hover:bg-white/10">
                        <ArrowLeft className="h-6 w-6 text-white" />
                    </Button>
                    <div>
                        <h1 className="text-4xl font-black uppercase tracking-tighter italic text-white leading-none">Dossier Familial</h1>
                        <div className="flex items-center gap-3 mt-2 text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
                            <div className="h-2 w-2 rounded-full bg-primary" />
                            Réf Famille : {guardian.id.substring(0, 8).toUpperCase()}
                        </div>
                    </div>
                </div>
                <div className="flex gap-3">
                    <Button className="bg-[#B8F34A] hover:bg-[#A7E635] text-[#0B1220] rounded-2xl h-14 px-8 font-black uppercase tracking-widest text-[10px] shadow-2xl">
                        <Link href={`/dashboard/players/add?guardianId=${guardian.id}`} className="flex items-center gap-3">
                            <PlusCircle className="h-5 w-5" /> AJOUTER UN ENFANT
                        </Link>
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-10">
                {/* Guardian Profile Card */}
                <div className="lg:col-span-1 space-y-6">
                    <Card className="border-none shadow-2xl bg-[#111C2E] rounded-[48px] overflow-hidden">
                        <CardContent className="pt-12 flex flex-col items-center gap-8">
                            <div className="h-40 w-40 border-8 border-[#17263A] rounded-[48px] overflow-hidden bg-[#0B1220] shadow-2xl flex items-center justify-center">
                                <User className="h-16 w-16 text-slate-800" />
                            </div>
                            <div className="text-center space-y-3 pb-10">
                                <h2 className="text-3xl font-black uppercase tracking-tighter italic text-white leading-none">
                                    {guardian.firstName} {guardian.lastName}
                                </h2>
                                <Badge className="bg-primary/10 text-primary border-none text-[10px] font-black tracking-[0.3em] uppercase py-1.5 px-6">
                                    TUTEUR RÉFÉRENT
                                </Badge>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Quick Stats */}
                    <div className="bg-[#111C2E] p-8 rounded-[40px] border border-white/5 space-y-6 shadow-xl">
                        <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-500 border-b border-white/5 pb-4">BILAN FINANCIER FAMILLE</h3>
                        <div className="space-y-4">
                            <div className="flex justify-between items-end">
                                <span className="text-[9px] font-bold text-slate-500 uppercase">Total Versé</span>
                                <span className="text-xl font-black text-white italic">{financialStats.totalPaid} DH</span>
                            </div>
                            <div className="flex justify-between items-end">
                                <span className="text-[9px] font-bold text-slate-500 uppercase">Reste global</span>
                                <span className={cn("text-xl font-black italic", financialStats.remaining > 0 ? "text-red-500" : "text-emerald-500")}>
                                    {financialStats.remaining} DH
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Main Content Area */}
                <div className="lg:col-span-3 space-y-10">
                    <Tabs defaultValue="children" className="w-full">
                        <TabsList className="grid w-full grid-cols-3 h-16 bg-[#111C2E] p-2 rounded-[32px] mb-10 border border-white/5 shadow-xl">
                            <TabsTrigger value="children" className="rounded-2xl font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-primary data-[state=active]:text-[#0B1220]">
                                Enfants ({children.length})
                            </TabsTrigger>
                            <TabsTrigger value="finances" className="rounded-2xl font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-[#B8F34A] data-[state=active]:text-[#0B1220]">
                                Comptabilité
                            </TabsTrigger>
                            <TabsTrigger value="info" className="rounded-2xl font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-white data-[state=active]:text-[#0B1220]">
                                Coordonnées
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="children" className="space-y-6 outline-none">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {children.map((child) => (
                                    <Link key={child.id} href={`/dashboard/players/${child.id}`}>
                                        <div className="bg-[#111C2E] p-6 rounded-[32px] border border-white/5 hover:border-primary/30 transition-all group flex items-center gap-6 shadow-lg">
                                            <div className="relative">
                                                <Avatar className="h-20 w-20 border-4 border-white/5 shadow-2xl">
                                                    <AvatarImage src={child.photoUrl} className="object-cover" />
                                                    <AvatarFallback className="bg-primary/10 text-primary font-black text-xl italic">
                                                        {child.name.charAt(0)}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div className="absolute -top-1 -right-1 bg-[#101B2B] text-white border-2 border-white text-[9px] font-black h-6 w-6 rounded-full flex items-center justify-center">
                                                    #{child.number || '--'}
                                                </div>
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <h4 className="text-lg font-black uppercase tracking-tighter italic text-white group-hover:text-primary transition-colors truncate">
                                                    {child.firstName} {child.name}
                                                </h4>
                                                <div className="flex items-center gap-2 mt-1">
                                                    <Badge variant="outline" className="text-[8px] font-black uppercase tracking-widest text-slate-500 border-white/10">
                                                        {child.category}
                                                    </Badge>
                                                    <Badge className={cn(
                                                        "text-[8px] font-black uppercase h-5",
                                                        child.status === 'Actif' ? "bg-emerald-500/10 text-emerald-500" : "bg-red-500/10 text-red-500"
                                                    )}>
                                                        {child.status}
                                                    </Badge>
                                                </div>
                                            </div>
                                            <div className="h-10 w-10 rounded-2xl bg-white/5 flex items-center justify-center text-slate-500">
                                                <ChevronRight className="h-5 w-5" />
                                            </div>
                                        </div>
                                    </Link>
                                ))}
                                {children.length === 0 && (
                                    <div className="col-span-full py-16 text-center bg-white/5 rounded-[32px] border border-white/5 border-dashed">
                                        <p className="text-slate-500 font-bold italic">Aucun enfant lié à ce tuteur.</p>
                                    </div>
                                )}
                            </div>
                        </TabsContent>

                        <TabsContent value="finances" className="space-y-6 outline-none">
                            {children.map(child => {
                                const childPayments = payments.filter(p => p.playerId === child.id);
                                const childRemaining = childPayments.reduce((sum, p) => sum + p.amountRemaining, 0);
                                
                                return (
                                    <div key={child.id} className="bg-[#111C2E] rounded-[32px] border border-white/5 overflow-hidden shadow-xl">
                                        <div className="p-6 bg-white/5 flex items-center justify-between">
                                            <div className="flex items-center gap-4">
                                                <Avatar className="h-10 w-10 border-2 border-white/10">
                                                    <AvatarImage src={child.photoUrl} className="object-cover" />
                                                    <AvatarFallback className="bg-primary/20 text-primary font-black text-xs italic">
                                                        {child.name.charAt(0)}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <span className="font-black uppercase italic text-white">{child.firstName} {child.name}</span>
                                            </div>
                                            <div className="flex items-center gap-4">
                                                <span className={cn(
                                                    "text-sm font-black italic",
                                                    childRemaining > 0 ? "text-red-500" : "text-emerald-500"
                                                )}>
                                                    Reste : {childRemaining} DH
                                                </span>
                                                <Button variant="ghost" size="icon" asChild className="h-8 w-8 hover:bg-white/10">
                                                    <Link href={`/dashboard/players/${child.id}?tab=finances`}><ExternalLink className="h-4 w-4" /></Link>
                                                </Button>
                                            </div>
                                        </div>
                                        <div className="p-2 space-y-1">
                                            {childPayments.map(p => (
                                                <div key={p.id} className="flex items-center justify-between p-4 rounded-2xl hover:bg-white/5 transition-colors border border-transparent hover:border-white/5">
                                                    <div className="flex items-center gap-4">
                                                        <div className={cn(
                                                            "h-8 w-8 rounded-xl flex items-center justify-center",
                                                            p.type === 'registration' ? "bg-primary/10 text-primary" : "bg-accent/10 text-accent"
                                                        )}>
                                                            {p.type === 'registration' ? <CreditCard className="h-4 w-4" /> : <Wallet className="h-4 w-4" />}
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <span className="text-[10px] font-black text-white uppercase">{p.description}</span>
                                                            <span className="text-[8px] font-bold text-slate-500 uppercase tracking-widest">{p.type === 'registration' ? 'INSCRIPTION' : 'COTISATION'}</span>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-8">
                                                        <div className="text-right">
                                                            <p className="text-[8px] font-bold text-slate-500 uppercase">Dû</p>
                                                            <p className="text-xs font-black text-white">{p.totalAmount} DH</p>
                                                        </div>
                                                        <div className="text-right">
                                                            <p className="text-[8px] font-bold text-slate-500 uppercase">Restant</p>
                                                            <p className={cn("text-xs font-black italic", p.amountRemaining > 0 ? "text-red-500" : "text-emerald-500")}>
                                                                {p.amountRemaining} DH
                                                            </p>
                                                        </div>
                                                        <Badge className={cn(
                                                            "text-[7px] font-black uppercase px-2 h-4",
                                                            p.status === 'Payé' ? "bg-emerald-500/20 text-emerald-500" : "bg-red-500/20 text-red-500"
                                                        )}>
                                                            {p.status}
                                                        </Badge>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </TabsContent>

                        <TabsContent value="info" className="space-y-6 outline-none">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="bg-[#111C2E] p-8 rounded-[40px] border border-white/5 space-y-8 shadow-xl">
                                    <h3 className="text-sm font-black text-primary uppercase tracking-[0.2em] italic flex items-center gap-3">
                                        <User className="h-5 w-5" /> État Civil Tuteur
                                    </h3>
                                    <div className="space-y-6">
                                        <div className="flex items-start gap-4">
                                            <div className="h-10 w-10 rounded-2xl bg-white/5 flex items-center justify-center text-slate-400 shrink-0"><Fingerprint className="h-5 w-5" /></div>
                                            <div>
                                                <p className="text-[8px] font-black uppercase text-slate-500 tracking-widest mb-1">N° Carte d'Identité (CIN)</p>
                                                <p className="text-sm font-bold text-white uppercase">{guardian.cin}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-start gap-4">
                                            <div className="h-10 w-10 rounded-2xl bg-white/5 flex items-center justify-center text-slate-400 shrink-0"><MapPin className="h-5 w-5" /></div>
                                            <div>
                                                <p className="text-[8px] font-black uppercase text-slate-500 tracking-widest mb-1">Adresse Domiciliaire</p>
                                                <p className="text-sm font-bold text-white uppercase leading-tight">{guardian.address || 'Non spécifiée'}</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="bg-[#111C2E] p-8 rounded-[40px] border border-white/5 space-y-8 shadow-xl">
                                    <h3 className="text-sm font-black text-primary uppercase tracking-[0.2em] italic flex items-center gap-3">
                                        <Phone className="h-5 w-5" /> Canaux de Communication
                                    </h3>
                                    <div className="space-y-6">
                                        <div className="flex items-start gap-4">
                                            <div className="h-10 w-10 rounded-2xl bg-white/5 flex items-center justify-center text-slate-400 shrink-0"><Phone className="h-5 w-5" /></div>
                                            <div>
                                                <p className="text-[8px] font-black uppercase text-slate-500 tracking-widest mb-1">Téléphone Principal</p>
                                                <p className="text-sm font-bold text-white font-mono">{guardian.phone}</p>
                                            </div>
                                        </div>
                                        {guardian.whatsapp && (
                                            <div className="flex items-start gap-4">
                                                <div className="h-10 w-10 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-500 shrink-0"><Phone className="h-5 w-5" /></div>
                                                <div>
                                                    <p className="text-[8px] font-black uppercase text-slate-500 tracking-widest mb-1">Numéro WhatsApp</p>
                                                    <p className="text-sm font-bold text-white font-mono">{guardian.whatsapp}</p>
                                                </div>
                                            </div>
                                        )}
                                        <div className="flex items-start gap-4">
                                            <div className="h-10 w-10 rounded-2xl bg-white/5 flex items-center justify-center text-slate-400 shrink-0"><Mail className="h-5 w-5" /></div>
                                            <div>
                                                <p className="text-[8px] font-black uppercase text-slate-500 tracking-widest mb-1">Adresse Email</p>
                                                <p className="text-sm font-bold text-white lowercase truncate max-w-[200px]">{guardian.email || 'N/A'}</p>
                                            </div>
                                        </div>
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