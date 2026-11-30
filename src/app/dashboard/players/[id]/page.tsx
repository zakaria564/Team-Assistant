"use client";

import React, { useState, useEffect, useMemo, use } from "react";
import { useRouter } from "next/navigation";
import { doc, collection, query, where, onSnapshot } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { 
    Loader2, 
    ArrowLeft, 
    Shield, 
    Star, 
    Shirt, 
    ClipboardList, 
    Phone, 
    Mail, 
    Fingerprint, 
    Cake, 
    Flag, 
    Home, 
    User, 
    VenetianMask, 
    FileText, 
    Download, 
    HeartPulse, 
    ShieldAlert, 
    Activity, 
    ExternalLink, 
    MapPin, 
    Globe, 
    Calendar as CalendarIcon, 
    Ruler, 
    Weight,
    Wallet,
    CreditCard,
    TrendingUp,
    PlusCircle,
    MoreHorizontal,
    History,
    MessageSquare
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuthState } from "react-firebase-hooks/auth";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { format } from "date-fns";

const DetailItem = ({ icon: Icon, label, value, href, variant = "default" }: { icon: any, label: string, value?: string | number, href?: string, variant?: "default" | "medical" }) => (
  <div className={cn(
    "flex items-start gap-4 p-5 rounded-3xl border border-white/5 transition-all group",
    variant === "medical" ? "bg-red-500/5 hover:bg-red-500/10" : "bg-white/5 hover:bg-white/10"
  )}>
    <div className={cn(
        "p-3 rounded-2xl shrink-0",
        variant === "medical" ? "bg-red-500/20 text-red-500" : "bg-[#B8F34A]/10 text-[#B8F34A]"
    )}>
        <Icon className="h-5 w-5" />
    </div>
    <div className="min-w-0 flex-1">
      <p className="text-[10px] font-black uppercase text-slate-500 tracking-[0.2em] mb-1">{label}</p>
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="text-sm font-bold text-white hover:text-primary flex items-center gap-2 truncate">
          {value || "---"} <ExternalLink className="h-3 w-3" />
        </a>
      ) : (
        <p className="text-sm font-bold text-white truncate uppercase tracking-tight">{value || "---"}</p>
      )}
    </div>
  </div>
);

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default function PlayerDetailPage({ params, searchParams }: PageProps) {
  const { id: playerId } = use(params);
  const sParams = use(searchParams);
  
  const router = useRouter();
  const [user, loadingUser] = useAuthState(auth);
  const [player, setPlayer] = useState<any>(null);
  const [guardian, setGuardian] = useState<any>(null);
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!playerId || loadingUser) return;
    if (!user) {
        setLoading(false);
        return;
    }
    
    let unsubGuardian: (() => void) | null = null;

    // Fetch Player Info
    const unsubPlayer = onSnapshot(doc(db, "players", playerId), (snap) => {
      if (snap.exists()) {
          const playerData = { id: snap.id, ...snap.data() };
          setPlayer(playerData);
          
          // Fetch Guardian Info if linked
          if (playerData.guardianId) {
              if (unsubGuardian) unsubGuardian();
              unsubGuardian = onSnapshot(doc(db, "guardians", playerData.guardianId), (gSnap) => {
                  if (gSnap.exists()) setGuardian({ id: gSnap.id, ...gSnap.data() });
              });
          }
          setLoading(false);
      } else {
          router.push('/dashboard/players');
          setLoading(false);
      }
    }, (error) => {
        console.error("Firestore Error:", error);
        setLoading(false);
    });

    // Fetch Player Finances
    const qPayments = query(collection(db, "payments"), where("playerId", "==", playerId), where("userId", "==", user.uid));
    const unsubPayments = onSnapshot(qPayments, (snap) => {
        const data = snap.docs.map(d => {
            const p = d.data();
            const paid = p.transactions?.reduce((sum: number, t: any) => sum + (parseFloat(t.amount?.toString() || "0")), 0) || 0;
            return { id: d.id, ...p, amountPaid: paid, amountRemaining: Math.max(0, (p.totalAmount || 0) - paid) };
        });
        setPayments(data.sort((a, b) => (a.type === 'registration' ? -1 : 1)));
    });

    return () => { 
        unsubPlayer(); 
        unsubPayments(); 
        if (unsubGuardian) unsubGuardian();
    };
  }, [playerId, router, loadingUser, user]);

  const financialStats = useMemo(() => {
      const totalExpected = payments.reduce((sum, p) => sum + (p.totalAmount || 0), 0);
      const totalPaid = payments.reduce((sum, p) => sum + (p.amountPaid || 0), 0);
      const remaining = Math.max(0, totalExpected - totalPaid);
      return { totalExpected, totalPaid, remaining };
  }, [payments]);

  if (loading || loadingUser) return (
    <div className="flex flex-col items-center justify-center py-40">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="mt-4 text-[10px] font-black uppercase tracking-[0.3em] text-slate-500 animate-pulse">Chargement du dossier Athlète...</p>
    </div>
  );
  
  if (!user && !loadingUser) {
      router.push('/login');
      return null;
  }

  if (!player) return null;

  return (
    <div className="space-y-10 animate-in fade-in duration-500 max-w-6xl mx-auto">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-2xl bg-white/5 border border-white/5 h-12 w-12 hover:bg-white/10">
            <ArrowLeft className="h-6 w-6 text-white" />
          </Button>
          <div>
            <h1 className="text-4xl font-black uppercase tracking-tighter italic text-white leading-none">Profil Athlète</h1>
            <div className="flex items-center gap-3 mt-2 text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
                <div className="h-2 w-2 rounded-full bg-primary" />
                Dossier : {player.professionalId || player.id.substring(0, 8)}
            </div>
          </div>
        </div>
        <div className="flex gap-3">
            <Button variant="outline" className="bg-white/5 border-white/5 rounded-2xl h-14 px-8 font-black uppercase tracking-widest text-[10px] text-white hover:bg-white/10" onClick={() => router.push(`/dashboard/players/${player.id}/details`)}>
                <Download className="mr-3 h-5 w-5 text-primary" /> EXPORTER FICHE
            </Button>
            <Button className="bg-primary hover:bg-[#A7E635] text-[#0B1220] rounded-2xl h-14 px-10 font-black uppercase tracking-widest text-[10px] shadow-2xl shadow-primary/20" onClick={() => router.push(`/dashboard/players/${player.id}/edit`)}>
                MODIFIER DOSSIER
            </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-10">
        <div className="lg:col-span-1 space-y-6">
            <Card className="border-none shadow-2xl overflow-hidden rounded-[48px] bg-[#111C2E]">
                <CardContent className="pt-12 flex flex-col items-center gap-8">
                    <div className="relative">
                        <div className="h-56 w-56 border-8 border-[#17263A] rounded-[56px] overflow-hidden bg-[#0B1220] shadow-2xl">
                            {player.photoUrl ? (
                                <img src={player.photoUrl} className="h-full w-full object-cover" alt={player.name} />
                            ) : (
                                <div className="h-full w-full flex items-center justify-center text-6xl font-black text-slate-800">{player.name.charAt(0)}</div>
                            )}
                        </div>
                        <div className="absolute -bottom-4 -right-4 bg-primary text-[#0B1220] h-16 w-16 rounded-3xl flex items-center justify-center font-black text-3xl italic shadow-2xl border-4 border-[#111C2E]">
                            #{player.number || '--'}
                        </div>
                    </div>
                    <div className="text-center space-y-3 pb-10">
                        <h2 className="text-3xl font-black uppercase tracking-tighter italic text-white leading-none">{player.firstName} {player.name}</h2>
                        <Badge className="bg-primary/10 text-primary border-none text-[10px] font-black tracking-[0.3em] uppercase py-1.5 px-6">
                            STATUT: {player.status}
                        </Badge>
                    </div>
                </CardContent>
            </Card>
        </div>

        <div className="lg:col-span-3">
            <Tabs defaultValue="sportif" className="w-full">
                <TabsList className="grid w-full grid-cols-5 h-16 bg-[#111C2E] p-2 rounded-[32px] mb-10 border border-white/5 overflow-x-auto">
                    <TabsTrigger value="sportif" className="rounded-2xl font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-primary data-[state=active]:text-[#0B1220]">Sportif</TabsTrigger>
                    <TabsTrigger value="finances" className="rounded-2xl font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-[#B8F34A] data-[state=active]:text-[#0B1220]">Finances</TabsTrigger>
                    <TabsTrigger value="medical" className="rounded-2xl font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-red-500 data-[state=active]:text-white">Médical</TabsTrigger>
                    <TabsTrigger value="civil" className="rounded-2xl font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-white data-[state=active]:text-[#0B1220]">Identité</TabsTrigger>
                    <TabsTrigger value="legal" className="rounded-2xl font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-white data-[state=active]:text-[#0B1220]">Tuteur</TabsTrigger>
                </TabsList>

                <TabsContent value="sportif" className="space-y-6 outline-none">
                    <div className="grid sm:grid-cols-2 gap-6">
                        <DetailItem icon={Shield} label="Catégorie Assignée" value={player.category} />
                        <DetailItem icon={Star} label="Poste Principal" value={player.positionMain} />
                        <DetailItem icon={Shirt} label="Poste Secondaire" value={player.positionSecondary || '--'} />
                        <DetailItem icon={FileText} label="Numéro de Licence" value={player.licenseNumber} />
                        <DetailItem icon={CalendarIcon} label="Date d'inscription" value={player.registrationDate} />
                        <DetailItem icon={Activity} label="Pied Préféré" value={player.preferredFoot} />
                    </div>
                    {player.previousClubs && (
                        <Card className="bg-white/5 border-white/10 rounded-[32px] overflow-hidden mt-6">
                            <CardHeader className="bg-white/5 pb-4">
                                <CardTitle className="text-[10px] font-black uppercase tracking-widest text-primary flex items-center gap-3">
                                    <History className="h-4 w-4" /> Clubs Précédents / Historique
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="pt-6">
                                <p className="text-sm font-bold text-slate-300 leading-relaxed whitespace-pre-wrap">
                                    {player.previousClubs}
                                </p>
                            </CardContent>
                        </Card>
                    )}
                </TabsContent>

                <TabsContent value="finances" className="space-y-8 outline-none">
                    {/* Bilan financier déplacé ici */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="bg-[#111C2E] p-8 rounded-[40px] border border-white/5 space-y-6 shadow-xl">
                            <div className="flex items-center gap-3">
                                <div className="h-8 w-8 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-500">
                                    <TrendingUp className="h-4 w-4" />
                                </div>
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">BILAN FINANCIER GLOBAL</span>
                            </div>
                            <div className="space-y-4">
                                <div className="flex justify-between items-end">
                                    <span className="text-[9px] font-bold text-slate-500 uppercase">Total Versé</span>
                                    <span className="text-xl font-black text-white italic">{financialStats.totalPaid} DH</span>
                                </div>
                                <div className="flex justify-between items-end">
                                    <span className="text-[9px] font-bold text-slate-500 uppercase">Reste à payer</span>
                                    <span className={cn("text-xl font-black italic", financialStats.remaining > 0 ? "text-red-500" : "text-emerald-500")}>
                                        {financialStats.remaining} DH
                                    </span>
                                </div>
                            </div>
                            {financialStats.remaining > 0 && (
                                <Button asChild className="w-full bg-red-600 hover:bg-red-700 h-12 rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-lg shadow-red-500/20">
                                    <Link href={`/dashboard/payments/add?playerId=${player.id}`}>RÉGLER LE SOLDE MAINTENANT</Link>
                                </Button>
                            )}
                        </div>

                        <div className="bg-[#111C2E] p-8 rounded-[40px] border border-white/5 flex flex-col justify-center gap-2 shadow-xl border-dashed">
                             <p className="text-[9px] font-black text-slate-500 uppercase tracking-[0.2em] text-center">ANALYSE DE COMPTE</p>
                             <div className="flex items-center justify-center gap-2">
                                <ShieldCheck className="h-4 w-4 text-primary" />
                                <span className="text-xs font-bold text-white uppercase italic">Compte {financialStats.remaining > 0 ? 'Débiteur' : 'En règle'}</span>
                             </div>
                        </div>
                    </div>

                    <div className="bg-[#111C2E] rounded-[32px] border border-white/5 overflow-hidden shadow-2xl">
                        <div className="p-8 border-b border-white/5 flex items-center justify-between">
                            <div>
                                <h3 className="text-xl font-black text-white uppercase italic tracking-tighter">Grand Livre Auxiliaire</h3>
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">Historique des engagements et règlements</p>
                            </div>
                            <Button asChild className="bg-primary/10 text-primary hover:bg-primary/20 h-10 px-6 rounded-xl font-black uppercase text-[10px]">
                                <Link href={`/dashboard/payments/add?playerId=${player.id}`}><PlusCircle className="h-4 w-4 mr-2" /> Nouvel encaissement</Link>
                            </Button>
                        </div>
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader className="bg-[#17263A] border-none">
                                    <TableRow className="border-none hover:bg-[#17263A]">
                                        <TableHead className="pl-8 text-slate-400">TYPE / DÉSIGNATION</TableHead>
                                        <TableHead className="text-slate-400">DATE</TableHead>
                                        <TableHead className="text-right text-slate-400">MONTANT DÛ</TableHead>
                                        <TableHead className="text-right text-slate-400">RESTANT</TableHead>
                                        <TableHead className="text-center text-slate-400">STATUT</TableHead>
                                        <TableHead className="pr-8 text-right text-slate-400">ACTIONS</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {payments.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={6} className="h-32 text-center text-slate-500 font-bold italic">Aucune donnée financière enregistrée.</TableCell>
                                        </TableRow>
                                    ) : (
                                        payments.map((p) => (
                                            <TableRow key={p.id} className="border-white/5 hover:bg-white/5 h-20">
                                                <TableCell className="pl-8">
                                                    <div className="flex items-center gap-3">
                                                        <div className={cn(
                                                            "h-8 w-8 rounded-lg flex items-center justify-center",
                                                            p.type === 'registration' ? "bg-primary/10 text-primary" : "bg-accent/10 text-accent"
                                                        )}>
                                                            {p.type === 'registration' ? <CreditCard className="h-4 w-4" /> : <Wallet className="h-4 w-4" />}
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <span className="text-[10px] font-black text-white uppercase">{p.description}</span>
                                                            <span className="text-[8px] font-bold text-slate-500 uppercase tracking-widest">{p.type === 'registration' ? 'INSCRIPTION' : 'COTISATION'}</span>
                                                        </div>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="text-slate-400 text-xs font-mono">
                                                    {p.createdAt?.toDate ? format(p.createdAt.toDate(), "dd/MM/yyyy") : '---'}
                                                </TableCell>
                                                <TableCell className="text-right text-white font-black text-xs">{p.totalAmount.toFixed(2)} DH</TableCell>
                                                <TableCell className="text-right">
                                                    <span className={cn("text-xs font-black", p.amountRemaining > 0 ? "text-red-500" : "text-emerald-500")}>
                                                        {p.amountRemaining.toFixed(2)} DH
                                                    </span>
                                                </TableCell>
                                                <TableCell className="text-center">
                                                    <Badge className={cn("text-[8px] font-black uppercase px-2", getBadgeClass(p.status))}>{p.status}</Badge>
                                                </TableCell>
                                                <TableCell className="pr-8 text-right">
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-white/10"><MoreHorizontal className="h-4 w-4 text-slate-400" /></Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end" className="bg-[#111C2E] border-white/10 rounded-xl">
                                                            <DropdownMenuItem asChild className="focus:bg-primary/10 focus:text-primary cursor-pointer">
                                                                <Link href={`/dashboard/payments/${p.id}`}>Voir détails</Link>
                                                            </DropdownMenuItem>
                                                            {p.status !== 'Payé' && (
                                                                <DropdownMenuItem asChild className="focus:bg-primary/10 focus:text-primary cursor-pointer font-black">
                                                                    <Link href={`/dashboard/payments/${p.id}/edit`}>Encaisser versement</Link>
                                                                </DropdownMenuItem>
                                                            )}
                                                            <DropdownMenuItem asChild className="focus:bg-primary/10 focus:text-primary cursor-pointer">
                                                                <Link href={`/dashboard/payments/${p.id}/receipt`}>Générer reçu PDF</Link>
                                                            </DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </div>
                </TabsContent>

                <TabsContent value="medical" className="space-y-8 outline-none">
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                        <DetailItem icon={HeartPulse} label="Groupe Sanguin" value={player.bloodGroup} variant="medical" />
                        <DetailItem icon={Ruler} label="Taille" value={player.heightCm ? `${player.heightCm} cm` : '--'} variant="medical" />
                        <DetailItem icon={Weight} label="Poids" value={player.weightKg ? `${player.weightKg} kg` : '--'} variant="medical" />
                        <DetailItem icon={Phone} label="Tél. Urgence" value={player.emergencyPhone} variant="medical" href={player.emergencyPhone ? `tel:${player.emergencyPhone}` : undefined} />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-6">
                         <DetailItem icon={User} label="Contact d'Urgence" value={player.emergencyContact} variant="medical" />
                    </div>
                    <Card className="bg-red-500/5 border-red-500/10 rounded-[32px] overflow-hidden">
                        <CardHeader className="bg-red-500/10 pb-4">
                            <CardTitle className="text-xs font-black uppercase tracking-widest text-red-500 flex items-center gap-3">
                                <ShieldAlert className="h-5 w-5" /> Observations Médicales & Allergies
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-6 space-y-6">
                            <div className="space-y-2">
                                <p className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Allergies connues</p>
                                <p className="text-sm font-bold text-white bg-white/5 p-4 rounded-2xl border border-white/5">
                                    {player.allergies || "Aucune allergie signalée."}
                                </p>
                            </div>
                            <div className="space-y-2">
                                <p className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Détails de l'historique</p>
                                <div className="text-sm font-medium text-slate-400 leading-relaxed bg-white/5 p-6 rounded-[24px] border border-white/5">
                                    {player.medicalNotes || "Aucune note complémentaire."}
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="civil" className="space-y-6 outline-none">
                    <div className="grid sm:grid-cols-2 gap-6">
                        <DetailItem icon={VenetianMask} label="Genre" value={player.gender} />
                        <DetailItem icon={Cake} label="Date de naissance" value={player.birthDate} />
                        <DetailItem icon={Globe} label="Nationalité" value={player.nationality} />
                        <DetailItem icon={Home} label="Lieu de naissance" value={player.birthPlace} />
                        <DetailItem icon={Fingerprint} label="N° CIN / ID" value={player.cin} />
                        <DetailItem icon={Phone} label="Téléphone Mobile" value={player.phone} />
                        <div className="sm:col-span-2">
                             <DetailItem 
                                icon={MapPin} 
                                label="Adresse de résidence" 
                                value={`${player.address || ''}, ${player.city || ''}`} 
                                href={player.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${player.address} ${player.city}`)}` : undefined}
                             />
                        </div>
                    </div>
                </TabsContent>

                <TabsContent value="legal" className="space-y-6 outline-none">
                    <div className="grid sm:grid-cols-2 gap-6">
                        <DetailItem 
                            icon={User} 
                            label="Nom du Responsable" 
                            value={guardian ? `${guardian.firstName} ${guardian.lastName}` : "---"} 
                        />
                        <DetailItem 
                            icon={VenetianMask} 
                            label="Lien de parenté" 
                            value={player.tutorRelation || "---"} 
                        />
                        <DetailItem 
                            icon={Phone} 
                            label="Téléphone Tuteur" 
                            value={guardian?.phone || "---"} 
                            href={guardian?.phone ? `tel:${guardian.phone}` : undefined} 
                        />
                        <DetailItem 
                            icon={MessageSquare} 
                            label="WhatsApp" 
                            value={guardian?.whatsapp || "---"} 
                        />
                        <DetailItem 
                            icon={Mail} 
                            label="Email Tuteur" 
                            value={guardian?.email || "---"} 
                            href={guardian?.email ? `mailto:${guardian.email}` : undefined} 
                        />
                        <DetailItem 
                            icon={Fingerprint} 
                            label="CIN du Tuteur" 
                            value={guardian?.cin || "---"} 
                        />
                        <div className="sm:col-span-2">
                             <DetailItem icon={Home} label="Adresse Tuteur" value={guardian?.address || "---"} />
                        </div>
                    </div>
                </TabsContent>
            </Tabs>
        </div>
      </div>
    </div>
  );
}

const getBadgeClass = (status?: string) => {
     switch (status) {
        case 'Payé': return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
        case 'Partiel': return 'bg-orange-500/10 text-orange-500 border-orange-500/20';
        case 'En attente': return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
        case 'En retard': return 'bg-red-500/10 text-red-500 border-red-500/20';
        default: return '';
    }
};