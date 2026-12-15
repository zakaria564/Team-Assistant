"use client";

import React, { useState, useEffect, useMemo, use, useRef } from "react";
import { useRouter } from "next/navigation";
import { doc, collection, query, where, onSnapshot, addDoc, serverTimestamp, deleteDoc } from "firebase/firestore";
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
    ShieldCheck,
    Activity, 
    ExternalLink, 
    MapPin, 
    Globe, 
    Calendar as CalendarIcon, 
    Ruler, 
    Weight,
    PlusCircle,
    Upload,
    Trash2,
    Eye,
    CheckCircle2,
    MessageSquare,
    ShieldAlert,
    Stethoscope,
    History,
    Edit,
    CreditCard,
    Wallet,
    LogIn,
    LogOut
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuthState } from "react-firebase-hooks/auth";
import { cn, formatAppDate, formatAppDateTime } from "@/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

const STATUSES_META: Record<string, any> = {
    'P': { label: 'Présent', color: 'bg-emerald-500/10 text-emerald-500' },
    'A': { label: 'Absent', color: 'bg-red-500/10 text-red-500' },
    'AJ': { label: 'Justifié', color: 'bg-blue-500/10 text-blue-500' },
    'R': { label: 'Retard', color: 'bg-orange-500/10 text-orange-500' },
    'NR': { label: 'N/R', color: 'bg-slate-500/10 text-slate-500' }
};

const DOCUMENT_CATEGORIES = [
    "Identité (CIN/Passeport)",
    "Certificat Médical",
    "Attestation d'Assurance",
    "Photo d'identité",
    "Contrat / Engagement",
    "Autorisation Parentale",
    "Autre"
];

const compressImage = (dataUrl: string, maxSize: number = 800): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image(); img.src = dataUrl;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width; let height = img.height;
      if (width > height) { if (width > maxSize) { height *= maxSize / width; width = maxSize; } }
      else { if (height > maxSize) { width *= maxSize / height; height = maxSize; } }
      canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext('2d'); ctx?.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
  });
};

const DetailItem = ({ icon: Icon, label, value, href, variant = "default" }: { icon: any, label: string, value?: string | number, href?: string, variant?: "default" | "medical" | "info" }) => (
  <div className={cn(
    "flex items-start gap-3 md:gap-4 p-3 md:p-5 rounded-xl md:rounded-3xl border border-border transition-all group",
    variant === "medical" ? "bg-red-500/5 hover:bg-red-500/10" : 
    variant === "info" ? "bg-primary/5 hover:bg-primary/10" : "bg-card hover:bg-muted/30"
  )}>
    <div className={cn("p-2 md:p-3 rounded-lg md:rounded-2xl shrink-0", variant === "medical" ? "bg-red-500/20 text-red-500" : "bg-primary/10 text-primary")}>
        <Icon className="h-3.5 w-3.5 md:h-5 md:w-5" />
    </div>
    <div className="min-w-0 flex-1">
      <p className="text-[7px] md:text-[10px] font-black uppercase text-slate-500 tracking-widest mb-0.5">{label}</p>
      {href ? (
        <a href={href} target={href.startsWith('http') ? "_blank" : undefined} rel="noopener noreferrer" className="text-[11px] md:text-sm font-bold text-foreground hover:text-primary flex items-center gap-1.5 truncate transition-colors">
            {value || "---"} <ExternalLink className="h-2.5 w-2.5 opacity-50 group-hover:opacity-100" />
        </a>
      ) : (
        <p className="text-[11px] md:text-sm font-bold text-foreground truncate uppercase tracking-tight pr-2">{value || "---"}</p>
      )}
    </div>
  </div>
);

export default function PlayerDetailPage(props: PageProps) {
  const params = use(props.params);
  const searchParams = use(props.searchParams);
  const playerId = params.id;
  
  const router = useRouter();
  const [user, loadingUser] = useAuthState(auth);
  const { toast } = useToast();
  const [player, setPlayer] = useState<any>(null);
  const [guardian, setGuardian] = useState<any>(null);
  const [payments, setPayments] = useState<any[]>([]);
  const [playerDocs, setPlayerDocs] = useState<any[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedDocCategory, setSelectedDocCategory] = useState("Identité (CIN/Passeport)");

  useEffect(() => {
    if (!playerId || loadingUser) return;
    if (!user) { setLoading(false); router.push('/login'); return; }
    
    const unsubPlayer = onSnapshot(doc(db, "players", playerId), (snap) => {
      if (snap.exists()) { setPlayer({ id: snap.id, ...snap.data() }); setLoading(false); }
      else { router.push('/dashboard/players'); setLoading(false); }
    }, () => setLoading(false));

    const qPayments = query(collection(db, "payments"), where("playerId", "==", playerId), where("userId", "==", user.uid));
    onSnapshot(qPayments, (snap) => {
        const data = snap.docs.map(d => {
            const p = d.data();
            const paid = p.transactions?.reduce((sum: number, t: any) => sum + (parseFloat(t.amount?.toString() || "0")), 0) || 0;
            return { id: d.id, ...p, amountPaid: paid, amountRemaining: Math.max(0, (p.totalAmount || 0) - paid) };
        });
        setPayments(data.sort((a, b) => (a.type === 'registration' ? -1 : 1)));
    });

    const qDocs = query(collection(db, "playerDocuments"), where("playerId", "==", playerId), where("userId", "==", user.uid));
    onSnapshot(qDocs, (snap) => { 
        setPlayerDocs(snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a: any, b: any) => b.createdAt?.seconds - a.createdAt?.seconds)); 
    });

    const qAtt = query(collection(db, "attendanceRecords"), where("playerId", "==", playerId), where("userId", "==", user.uid));
    onSnapshot(qAtt, (snap) => { 
        setAttendanceRecords(snap.docs.map(d => ({ id: d.id, ...d.data(), date: d.data().date })).sort((a: any, b: any) => b.date?.seconds - a.date?.seconds)); 
    });
  }, [playerId, router, loadingUser, user]);

  useEffect(() => {
      if (!player?.guardianId || !user) return;
      onSnapshot(doc(db, "guardians", player.guardianId), (gSnap) => { 
          if (gSnap.exists()) setGuardian({ id: gSnap.id, ...gSnap.data() }); 
          else setGuardian(null); 
      });
  }, [player?.guardianId, user]);

  const financialStats = useMemo(() => {
      const totalExpected = payments.reduce((sum, p) => sum + (p.totalAmount || 0), 0);
      const totalPaid = payments.reduce((sum, p) => sum + (p.amountPaid || 0), 0);
      return { totalExpected, totalPaid, remaining: Math.max(0, totalExpected - totalPaid) };
  }, [payments]);

  const attendanceStats = useMemo(() => {
      if (attendanceRecords.length === 0) return { present: 0, absent: 0, late: 0, rate: 0 };
      const present = attendanceRecords.filter(r => r.status === 'P').length;
      const late = attendanceRecords.filter(r => r.status === 'R').length;
      const rate = Math.round(((present + late) / attendanceRecords.length) * 100);
      return { present, late, absent: attendanceRecords.length - (present + late), rate };
  }, [attendanceRecords]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]; if (!file || !user || !player) return;
      setUploading(true);
      const reader = new FileReader();
      reader.onload = async (event) => {
          try {
              const base64Data = event.target?.result as string;
              let finalUrl = base64Data;
              if (file.type.startsWith('image/')) finalUrl = await compressImage(base64Data);
              await addDoc(collection(db, "playerDocuments"), {
                  playerId: player.id, userId: user.uid, name: file.name, category: selectedDocCategory,
                  url: finalUrl, type: file.type, createdAt: serverTimestamp()
              });
              toast({ title: "Document ajouté" });
          } catch (error) { toast({ variant: "destructive", title: "Erreur" }); }
          finally { setUploading(false); }
      };
      reader.readAsDataURL(file);
  };

  if (loading || loadingUser) return <div className="flex flex-col items-center justify-center py-40"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;
  if (!player) return null;

  return (
    <div className="space-y-4 md:space-y-10 animate-in fade-in duration-500 pb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 md:gap-6 min-w-0">
          <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-xl md:rounded-2xl bg-card border border-border h-9 w-9 md:h-12 md:w-12 text-foreground shrink-0 shadow-sm">
            <ArrowLeft className="h-4 w-4 md:h-6 md:w-6" />
          </Button>
          <div className="min-w-0">
            <h1 className="text-xl md:text-4xl font-black uppercase tracking-tight italic text-foreground leading-none truncate pr-2">{player.firstName} {player.name}</h1>
            <div className="flex items-center gap-2 mt-1">
                <span className="text-[7px] md:text-[10px] font-black uppercase tracking-widest text-primary bg-primary/10 px-2 py-0.5 rounded-full">ID : {player.professionalId || "---"}</span>
                <span className="text-[7px] md:text-[10px] font-black uppercase tracking-widest text-slate-500 bg-secondary px-2 py-0.5 rounded-full">INS : {player.lastRegistrationRef || "---"}</span>
            </div>
          </div>
        </div>
        <div className="flex gap-2 w-full md:w-auto">
            <Button variant="outline" className="flex-1 md:flex-none bg-card border-border rounded-xl h-10 md:h-14 px-3 md:px-8 font-black uppercase text-[8px] md:text-[10px] text-foreground" onClick={() => router.push(`/dashboard/players/${player.id}/details`)}>
                <Download className="mr-2 h-4 w-4 text-primary" /> PDF
            </Button>
            <Button className="flex-1 md:flex-none bg-primary text-primary-foreground rounded-xl h-10 md:h-14 px-4 md:px-10 font-black uppercase text-[8px] md:text-[10px] shadow-xl" onClick={() => router.push(`/dashboard/players/${player.id}/edit`)}>
                <Edit className="mr-2 h-4 w-4" /> MODIFIER
            </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 md:gap-10">
        <div className="lg:col-span-1 space-y-4 md:space-y-6">
            <Card className="border-none shadow-2xl rounded-3xl bg-card overflow-hidden">
                <CardContent className="pt-6 md:pt-12 flex flex-col items-center gap-4 md:gap-8">
                    <div className="relative">
                        <div className="h-32 w-32 md:h-56 md:w-56 border-4 md:border-8 border-secondary rounded-[32px] md:rounded-[56px] overflow-hidden bg-background">
                            {player.photoUrl ? (<img src={player.photoUrl} className="h-full w-full object-cover" alt={player.name} />) : (<div className="h-full w-full flex items-center justify-center text-4xl font-black text-slate-300">{player.name.charAt(0)}</div>)}
                        </div>
                        <div className="absolute -bottom-2 -right-2 md:-bottom-4 md:-right-4 bg-primary text-primary-foreground h-10 w-10 md:h-20 md:w-20 rounded-full flex items-center justify-center font-black text-lg md:text-4xl italic border-4 border-card">#{player.number || '--'}</div>
                    </div>
                    <div className="text-center pb-6 md:pb-10 min-w-0 w-full px-4">
                        <h2 className="text-xl md:text-3xl font-black uppercase text-foreground leading-none mb-2 truncate pr-2">{player.firstName} {player.name}</h2>
                        <Badge className="bg-primary/10 text-primary border-none text-[8px] md:text-[10px] font-black uppercase px-4 h-6">{player.category}</Badge>
                        <div className="mt-4"><Badge className="bg-emerald-500/10 text-emerald-500 border-none font-black text-[8px] uppercase">{player.status || 'Actif'}</Badge></div>
                    </div>
                </CardContent>
            </Card>

            <Card className="border-none shadow-2xl bg-card rounded-3xl p-5 md:p-8 space-y-4">
                <div className="flex items-center gap-2"><Activity className="h-4 w-4 text-primary" /><span className="text-[9px] md:text-[11px] font-black text-muted-foreground uppercase tracking-widest">Assiduité</span></div>
                <div className="flex items-end gap-2"><span className="text-3xl md:text-5xl font-black italic text-foreground">{attendanceStats.rate}%</span></div>
            </Card>
        </div>

        <div className="lg:col-span-3">
            <Tabs defaultValue="sportif" className="w-full">
                <div className="overflow-x-auto scrollbar-none mb-4 md:mb-10">
                    <TabsList className="bg-card border border-border h-11 md:h-16 p-1 rounded-xl md:rounded-[32px] w-max min-w-full">
                        <TabsTrigger value="sportif" className="rounded-lg md:rounded-2xl font-black uppercase text-[8px] md:text-[10px] px-4 md:px-6 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Sportif</TabsTrigger>
                        <TabsTrigger value="attendance" className="rounded-lg md:rounded-2xl font-black uppercase text-[8px] md:text-[10px] px-4 md:px-6 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Présences</TabsTrigger>
                        <TabsTrigger value="finances" className="rounded-lg md:rounded-2xl font-black uppercase text-[8px] md:text-[10px] px-4 md:px-6 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Finances</TabsTrigger>
                        <TabsTrigger value="dossier" className="rounded-lg md:rounded-2xl font-black uppercase text-[8px] md:text-[10px] px-4 md:px-6 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Documents</TabsTrigger>
                        <TabsTrigger value="medical" className="rounded-lg md:rounded-2xl font-black uppercase text-[8px] md:text-[10px] px-4 md:px-6 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Médical</TabsTrigger>
                        <TabsTrigger value="civil" className="rounded-lg md:rounded-2xl font-black uppercase text-[8px] md:text-[10px] px-4 md:px-6 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Identité</TabsTrigger>
                        <TabsTrigger value="legal" className="rounded-lg md:rounded-2xl font-black uppercase text-[8px] md:text-[10px] px-4 md:px-6 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Tuteur</TabsTrigger>
                    </TabsList>
                </div>

                <TabsContent value="sportif" className="space-y-3 md:space-y-6 outline-none">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-6">
                        <DetailItem icon={Shield} label="Catégorie" value={player.category} />
                        <DetailItem icon={Star} label="Poste Principal" value={player.positionMain} />
                        <DetailItem icon={Shirt} label="Poste Secondaire" value={player.positionSecondary || '--'} />
                        <DetailItem icon={FileText} label="N° Licence" value={player.licenseNumber} />
                        <DetailItem icon={LogIn} label="Date d'entrée" value={formatAppDate(player.registrationDate)} />
                        <DetailItem icon={LogOut} label="Date de sortie" value={player.exitDate ? formatAppDate(player.exitDate) : 'En poste'} variant={player.exitDate ? 'default' : 'info'} />
                        <DetailItem icon={Activity} label="Pied Préféré" value={player.preferredFoot} />
                        <DetailItem icon={ShieldCheck} label="Réf. Dossier" value={player.lastRegistrationRef} variant="info" />
                        <DetailItem icon={Fingerprint} label="ID Unique" value={player.professionalId} variant="info" />
                        <div className="sm:col-span-2"><DetailItem icon={History} label="Clubs Précédents" value={player.previousClubs || 'Néant'} /></div>
                    </div>
                </TabsContent>

                <TabsContent value="attendance" className="outline-none">
                    <div className="bg-card rounded-3xl overflow-hidden shadow-2xl border border-border">
                        <div className="p-5 md:p-8 border-b border-border flex items-center justify-between"><h3 className="text-sm md:text-xl font-black text-foreground uppercase italic pr-2">Historique</h3><Badge className="bg-primary/10 text-primary border-none text-[8px] h-5">{attendanceRecords.length} Séances</Badge></div>
                        <div className="overflow-x-auto"><Table className="min-w-[400px] border-none shadow-none bg-transparent">
                            <TableHeader className="bg-muted/30"><TableRow className="border-none hover:bg-transparent"><TableHead className="pl-6 text-muted-foreground font-black">DATE & HEURE</TableHead><TableHead className="text-muted-foreground font-black">SÉANCE</TableHead><TableHead className="text-right pr-6 text-muted-foreground font-black">STATUT</TableHead></TableRow></TableHeader>
                            <TableBody>{attendanceRecords.map((r) => (
                                <TableRow key={r.id} className="border-border/50 h-14"><TableCell className="pl-6 text-foreground font-bold text-xs">{formatAppDateTime(r.date)}</TableCell><TableCell className="text-muted-foreground text-[10px] font-black uppercase">{r.category}</TableCell><TableCell className="text-right pr-6"><Badge className={cn("text-[8px] uppercase px-3 py-1", STATUSES_META[r.status]?.color)}>{STATUSES_META[r.status]?.label}</Badge></TableCell></TableRow>
                            ))}</TableBody>
                        </Table></div>
                    </div>
                </TabsContent>

                <TabsContent value="finances" className="space-y-4 outline-none">
                    <div className="p-5 md:p-8 bg-card rounded-3xl border border-border flex justify-between items-end shadow-xl">
                        <div><p className="text-[9px] font-black text-muted-foreground uppercase mb-1 tracking-widest">Reste à payer</p><p className={cn("text-2xl md:text-4xl font-black italic", financialStats.remaining > 0 ? "text-red-500" : "text-emerald-500")}>{financialStats.remaining} DH</p></div>
                        <div className="text-right"><p className="text-[9px] font-black text-muted-foreground uppercase mb-1 tracking-widest">Total Versé</p><p className="text-xl md:text-2xl font-black text-foreground italic">{financialStats.totalPaid} DH</p></div>
                    </div>
                    <div className="bg-card rounded-3xl overflow-hidden shadow-2xl border border-border">
                        <div className="overflow-x-auto"><Table className="min-w-[400px] border-none shadow-none bg-transparent">
                            <TableHeader className="bg-muted/30"><TableRow className="border-none hover:bg-transparent"><TableHead className="pl-6 text-muted-foreground font-black uppercase text-[10px]">DESCRIPTION</TableHead><TableHead className="text-right text-muted-foreground font-black uppercase text-[10px]">TOTAL</TableHead><TableHead className="text-right pr-6 text-muted-foreground font-black uppercase text-[10px]">STATUT</TableHead></TableRow></TableHeader>
                            <TableBody>{payments.map((p) => (
                                <TableRow key={p.id} className="border-border/50 h-14"><TableCell className="pl-6 text-foreground font-bold text-xs uppercase">{p.description}</TableCell><TableCell className="text-right text-foreground font-black text-xs">{p.totalAmount} DH</TableCell><TableCell className="text-right pr-6"><Badge className={cn("text-[8px] uppercase px-3 py-1", p.status === 'Payé' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500')}>{p.status}</Badge></TableCell></TableRow>
                            ))}</TableBody>
                        </Table></div>
                    </div>
                </TabsContent>

                <TabsContent value="dossier" className="space-y-4 outline-none">
                    <div className="bg-card p-5 md:p-8 rounded-3xl border border-border space-y-4 shadow-xl">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-2"><label className="text-[9px] font-black uppercase text-muted-foreground tracking-widest">Catégorie</label><Select value={selectedDocCategory} onValueChange={setSelectedDocCategory}><SelectTrigger className="bg-background h-10 text-foreground text-xs border-border"><SelectValue /></SelectTrigger><SelectContent>{DOCUMENT_CATEGORIES.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}</SelectContent></Select></div>
                            <div className="flex items-end"><input type="file" ref={fileInputRef} className="hidden" accept="image/*,application/pdf" onChange={handleFileUpload} /><Button onClick={() => fileInputRef.current?.click()} disabled={uploading} className="w-full h-10 bg-primary text-primary-foreground rounded-xl font-black text-[9px] uppercase shadow-lg">{uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <><PlusCircle className="mr-2 h-4 w-4" /> IMPORTER</>}</Button></div>
                        </div>
                    </div>
                    <div className="space-y-2">{playerDocs.map((docItem) => (
                        <div key={docItem.id} className="p-3 md:p-5 bg-card rounded-2xl border border-border flex items-center justify-between group">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0"><FileText className="h-4 w-4" /></div>
                                <div className="min-w-0"><p className="text-xs font-black text-foreground uppercase truncate max-w-[150px] pr-2">{docItem.name}</p><p className="text-[7px] text-muted-foreground uppercase font-bold">{docItem.category}</p></div>
                            </div>
                            <div className="flex items-center gap-1">
                                <Dialog><DialogTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-primary"><Eye className="h-4 w-4" /></Button></DialogTrigger><DialogContent className="max-w-3xl"><DialogHeader><DialogTitle className="text-foreground uppercase italic pr-2">{docItem.name}</DialogTitle></DialogHeader><div className="mt-4 rounded-xl overflow-hidden border border-border flex justify-center bg-background">{docItem.type?.startsWith('image/') ? (<img src={docItem.url} alt={docItem.name} className="max-w-full h-auto max-h-[70vh] object-contain" />) : (<div className="p-10 text-center"><FileText className="h-16 w-16 mx-auto text-primary" /><p className="text-foreground font-bold text-sm mt-4">Fichier PDF</p><Button asChild className="mt-4" size="sm"><a href={docItem.url} target="_blank">Ouvrir</a></Button></div>)}</div></DialogContent></Dialog>
                                <Button variant="ghost" size="icon" onClick={async () => { try { await deleteDoc(doc(db, "playerDocuments", docItem.id)); toast({ title: "Supprimé" }); } catch (e) { toast({ variant: "destructive", title: "Erreur" }); } }} className="h-8 w-8 text-red-500 hover:bg-red-500/10"><Trash2 className="h-4 w-4" /></Button>
                            </div>
                        </div>
                    ))}</div>
                </TabsContent>

                <TabsContent value="medical" className="space-y-3 md:space-y-6 outline-none">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 md:gap-6">
                        <DetailItem icon={HeartPulse} label="Groupe" value={player.bloodGroup} variant="medical" />
                        <DetailItem icon={Ruler} label="Taille (cm)" value={player.heightCm} variant="medical" />
                        <DetailItem icon={Weight} label="Poids (kg)" value={player.weightKg} variant="medical" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-6">
                        <DetailItem icon={ShieldAlert} label="Allergies" value={player.allergies || 'Aucune'} variant="medical" />
                        <DetailItem icon={Stethoscope} label="Notes Médicales" value={player.medicalNotes || 'RAS'} variant="medical" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-6">
                        <DetailItem icon={User} label="Contact Urgence" value={player.emergencyContact} />
                        <DetailItem icon={Phone} label="Tél Urgence" value={player.emergencyPhone} href={player.emergencyPhone ? `tel:${player.emergencyPhone}` : undefined} variant="medical" />
                    </div>
                </TabsContent>

                <TabsContent value="civil" className="space-y-3 md:space-y-6 outline-none">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-6">
                        <DetailItem icon={User} label="Nom et Prénom" value={`${player.firstName} ${player.name}`} />
                        <DetailItem icon={Cake} label="Date de naissance" value={formatAppDate(player.birthDate)} />
                        <DetailItem icon={MapPin} label="Lieu de naissance" value={player.birthPlace} href={player.birthPlace ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(player.birthPlace)}` : undefined} />
                        <DetailItem icon={Flag} label="Nationalité" value={player.nationality} />
                        <DetailItem icon={Fingerprint} label="N° CIN / ID" value={player.cin} />
                        <DetailItem icon={Globe} label="Ville" value={player.city} />
                        <DetailItem icon={Mail} label="Email Personnel" value={player.email} href={player.email ? `mailto:${player.email}` : undefined} />
                        <DetailItem icon={Phone} label="Tél Personnel" value={player.phone} href={player.phone ? `tel:${player.phone}` : undefined} />
                        <div className="sm:col-span-2"><DetailItem icon={Home} label="Adresse Résidentielle" value={player.address} href={player.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(player.address)}` : undefined} /></div>
                    </div>
                </TabsContent>

                <TabsContent value="legal" className="outline-none">
                    {guardian ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-6">
                            <DetailItem icon={User} label="Nom du Tuteur" value={`${guardian.firstName || ''} ${guardian.lastName || ''}`} />
                            <DetailItem icon={VenetianMask} label="Lien" value={player.tutorRelation || 'Père/Mère'} />
                            <DetailItem icon={Phone} label="Téléphone" value={guardian.phone || '---'} href={guardian.phone ? `tel:${guardian.phone}` : undefined} />
                            <DetailItem icon={MessageSquare} label="WhatsApp" value={guardian.whatsapp || '---'} href={guardian.whatsapp ? `https://wa.me/${guardian.whatsapp.replace(/\s+/g, '')}` : undefined} />
                            <DetailItem icon={Mail} label="Email" value={guardian.email || '---'} href={guardian.email ? `mailto:${guardian.email}` : undefined} />
                            <DetailItem icon={Fingerprint} label="CIN Tuteur" value={guardian.cin || '---'} />
                            <div className="sm:col-span-2"><DetailItem icon={Home} label="Adresse Tuteur" value={guardian.address || '---'} href={guardian.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(guardian.address)}` : undefined} /></div>
                        </div>
                    ) : (
                        <div className="py-10 text-center bg-card rounded-3xl border-2 border-dashed border-border opacity-40"><p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Aucun tuteur lié</p></div>
                    )}
                </TabsContent>
            </Tabs>
        </div>
      </div>
    </div>
  );
}