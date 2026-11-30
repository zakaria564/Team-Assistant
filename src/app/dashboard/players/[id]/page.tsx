
"use client";

import React, { useState, useEffect, useMemo, use, useRef } from "react";
import { useRouter } from "next/navigation";
import { doc, collection, query, where, onSnapshot, addDoc, serverTimestamp, deleteDoc } from "firebase/firestore";
import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from "firebase/storage";
import { db, auth, storage } from "@/lib/firebase";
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
    ShieldCheck,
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
    MessageSquare,
    Upload,
    Trash2,
    Eye,
    CheckCircle2,
    AlertTriangle
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuthState } from "react-firebase-hooks/auth";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Progress } from "@/components/ui/progress";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

const DOCUMENT_CATEGORIES = [
    "Identité",
    "Administratif",
    "Médical",
    "Inscription",
    "Autorisations",
    "Photos",
    "Autres"
];

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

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

export default function PlayerDetailPage({ params, searchParams }: PageProps) {
  const { id: playerId } = use(params);
  const sParams = use(searchParams);
  
  const router = useRouter();
  const [user, loadingUser] = useAuthState(auth);
  const { toast } = useToast();
  
  const [player, setPlayer] = useState<any>(null);
  const [guardian, setGuardian] = useState<any>(null);
  const [payments, setPayments] = useState<any[]>([]);
  const [playerDocs, setPlayerDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Upload States
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedDocCategory, setSelectedDocCategory] = useState("Identité");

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
                  else setGuardian(null);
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

    // Fetch Player Documents (Dossier Numérique)
    const qDocs = query(collection(db, "playerDocuments"), where("playerId", "==", playerId), where("userId", "==", user.uid));
    const unsubDocs = onSnapshot(qDocs, (snap) => {
        setPlayerDocs(snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a: any, b: any) => b.createdAt?.seconds - a.createdAt?.seconds));
    });

    return () => { 
        unsubPlayer(); 
        unsubPayments(); 
        unsubDocs();
        if (unsubGuardian) unsubGuardian();
    };
  }, [playerId, router, loadingUser, user]);

  const financialStats = useMemo(() => {
      const totalExpected = payments.reduce((sum, p) => sum + (p.totalAmount || 0), 0);
      const totalPaid = payments.reduce((sum, p) => sum + (p.amountPaid || 0), 0);
      const remaining = Math.max(0, totalExpected - totalPaid);
      return { totalExpected, totalPaid, remaining };
  }, [payments]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user || !player) return;

    // 1. Validation de taille
    if (file.size > MAX_FILE_SIZE) {
        toast({ variant: "destructive", title: "Fichier trop lourd", description: "La taille maximale autorisée est de 5 Mo." });
        return;
    }

    setUploading(true);
    setUploadProgress(0);
    setUploadError(null);

    const fileName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.]/g, "_")}`;
    const storagePath = `users/${user.uid}/players/${player.id}/documents/${fileName}`;
    const storageRef = ref(storage, storagePath);

    // Watchdog : Si rien ne se passe après 45s, on débloque
    const watchdog = setTimeout(() => {
        if (uploading) {
            setUploading(false);
            setUploadError("Le délai de connexion a expiré.");
            toast({ variant: "destructive", title: "Délai expiré", description: "Le transfert prend trop de temps. Vérifiez votre connexion." });
        }
    }, 45000);

    try {
        const uploadTask = uploadBytesResumable(storageRef, file);

        uploadTask.on('state_changed', 
            (snapshot) => {
                const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                setUploadProgress(Math.round(progress));
            }, 
            (error) => {
                clearTimeout(watchdog);
                console.error("Storage error:", error);
                setUploading(false);
                let msg = "Une erreur est survenue lors du transfert.";
                if (error.code === 'storage/unauthorized') msg = "Accès refusé. Vérifiez vos permissions.";
                if (error.code === 'storage/quota-exceeded') msg = "Quota de stockage épuisé.";
                setUploadError(msg);
                toast({ variant: "destructive", title: "Échec du transfert", description: msg });
            }, 
            async () => {
                clearTimeout(watchdog);
                try {
                    const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
                    
                    await addDoc(collection(db, "playerDocuments"), {
                        userId: user.uid,
                        playerId: player.id,
                        name: file.name,
                        category: selectedDocCategory,
                        url: downloadUrl,
                        storagePath: storagePath,
                        type: file.type,
                        size: file.size,
                        createdAt: serverTimestamp()
                    });

                    toast({ title: "Document enregistré", description: "Le fichier a été ajouté au dossier numérique." });
                } catch (err: any) {
                    console.error("Firestore update error:", err);
                    toast({ variant: "destructive", title: "Erreur base de données", description: "Le fichier est envoyé mais n'a pas pu être référencé." });
                } finally {
                    setUploading(false);
                    setUploadProgress(0);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                }
            }
        );
    } catch (error: any) {
        clearTimeout(watchdog);
        setUploading(false);
        toast({ variant: "destructive", title: "Erreur fatale", description: error.message });
    }
  };

  const handleDeleteDoc = async (docObj: any) => {
      try {
          const storageRef = ref(storage, docObj.storagePath);
          await deleteObject(storageRef);
          await deleteDoc(doc(db, "playerDocuments", docObj.id));
          toast({ title: "Document supprimé" });
      } catch (error) {
          console.error(error);
          toast({ variant: "destructive", title: "Erreur lors de la suppression" });
      }
  };

  if (loading || loadingUser) return (
    <div className="flex flex-col items-center justify-center py-40">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="mt-4 text-[10px] font-black uppercase tracking-[0.3em] text-slate-500 animate-pulse">Ouverture du dossier Athlète...</p>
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
                        <div className="flex flex-col gap-2 items-center">
                            <Badge className="bg-primary/10 text-primary border-none text-[10px] font-black tracking-[0.3em] uppercase py-1.5 px-6">
                                {player.category}
                            </Badge>
                            <Badge variant="outline" className="border-primary/20 text-primary text-[8px] font-black uppercase h-5">
                                {player.gender === 'Féminin' ? 'Joueuse' : 'Joueur'}
                            </Badge>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>

        <div className="lg:col-span-3">
            <Tabs defaultValue="sportif" className="w-full">
                <TabsList className="grid w-full grid-cols-6 h-16 bg-[#111C2E] p-2 rounded-[32px] mb-10 border border-white/5 overflow-x-auto">
                    <TabsTrigger value="sportif" className="rounded-2xl font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-primary data-[state=active]:text-[#0B1220]">Sportif</TabsTrigger>
                    <TabsTrigger value="finances" className="rounded-2xl font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-[#B8F34A] data-[state=active]:text-[#0B1220]">Finances</TabsTrigger>
                    <TabsTrigger value="dossier" className="rounded-2xl font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-white data-[state=active]:text-[#0B1220]">Documents</TabsTrigger>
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
                </TabsContent>

                <TabsContent value="finances" className="space-y-8 outline-none">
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
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {payments.length === 0 ? (
                                        <TableRow><TableCell colSpan={5} className="h-32 text-center text-slate-500 font-bold italic">Aucun paiement enregistré.</TableCell></TableRow>
                                    ) : (
                                        payments.map((p) => (
                                            <TableRow key={p.id} className="border-white/5 hover:bg-white/5 h-20">
                                                <TableCell className="pl-8">
                                                    <div className="flex items-center gap-3">
                                                        <div className={cn("h-8 w-8 rounded-lg flex items-center justify-center", p.type === 'registration' ? "bg-primary/10 text-primary" : "bg-accent/10 text-accent")}>
                                                            {p.type === 'registration' ? <CreditCard className="h-4 w-4" /> : <Wallet className="h-4 w-4" />}
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <span className="text-[10px] font-black text-white uppercase">{p.description}</span>
                                                            <span className="text-[8px] font-bold text-slate-500 uppercase tracking-widest">{p.type === 'registration' ? 'INSCRIPTION' : 'COTISATION'}</span>
                                                        </div>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="text-slate-400 text-xs">{p.createdAt?.toDate ? format(p.createdAt.toDate(), "dd/MM/yyyy") : '---'}</TableCell>
                                                <TableCell className="text-right text-white font-black text-xs">{p.totalAmount.toFixed(2)} DH</TableCell>
                                                <TableCell className="text-right"><span className={cn("text-xs font-black", p.amountRemaining > 0 ? "text-red-500" : "text-emerald-500")}>{p.amountRemaining.toFixed(2)} DH</span></TableCell>
                                                <TableCell className="text-center"><Badge className={cn("text-[8px] font-black uppercase px-2", getBadgeClass(p.status))}>{p.status}</Badge></TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </div>
                </TabsContent>

                <TabsContent value="dossier" className="space-y-8 outline-none">
                    <div className="flex flex-col md:flex-row items-center justify-between gap-6 p-8 bg-[#111C2E] rounded-[40px] border border-white/5 shadow-xl">
                        <div className="flex items-center gap-6">
                            <div className="h-16 w-16 rounded-[24px] bg-white/5 flex items-center justify-center text-primary shadow-2xl">
                                <FileText className="h-8 w-8" />
                            </div>
                            <div>
                                <h3 className="text-2xl font-black uppercase tracking-tighter italic text-white leading-none">Dossier Numérique</h3>
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-2">Gestion sécurisée des documents personnels</p>
                            </div>
                        </div>
                        
                        <div className="flex flex-col gap-4 w-full md:w-auto">
                            <div className="flex items-center gap-4">
                                <Select value={selectedDocCategory} onValueChange={setSelectedDocCategory}>
                                    <SelectTrigger className="h-14 bg-[#0B1220] border-white/10 text-white rounded-2xl font-bold min-w-[200px]">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {DOCUMENT_CATEGORIES.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                                <Button 
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={uploading}
                                    className="bg-primary hover:bg-[#A7E635] text-[#0B1220] rounded-2xl h-14 px-8 font-black uppercase text-[10px] tracking-widest flex items-center gap-3 shadow-2xl relative overflow-hidden"
                                >
                                    {uploading ? (
                                        <>
                                            <Loader2 className="h-5 w-5 animate-spin" />
                                            <span className="animate-pulse">EN COURS ({uploadProgress}%)</span>
                                        </>
                                    ) : (
                                        <>
                                            <Upload className="h-5 w-5" />
                                            IMPORTER DOCUMENT
                                        </>
                                    )}
                                </Button>
                                <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileUpload} />
                            </div>
                            
                            {uploading && (
                                <div className="space-y-2">
                                    <Progress value={uploadProgress} className="h-2 bg-white/5" />
                                    <p className="text-[9px] font-black text-primary uppercase text-center tracking-widest">Ne pas actualiser la page - Transfert sécurisé en cours</p>
                                </div>
                            )}

                            {uploadError && (
                                <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-500">
                                    <AlertTriangle className="h-4 w-4" />
                                    <span className="text-[10px] font-black uppercase">{uploadError}</span>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {playerDocs.length === 0 ? (
                            <div className="col-span-full py-32 text-center bg-white/5 rounded-[48px] border-4 border-dashed border-white/5 opacity-20">
                                <FileText className="h-20 w-20 mx-auto mb-6" />
                                <p className="text-xl font-black uppercase italic tracking-tighter">Aucun document dans le dossier</p>
                            </div>
                        ) : (
                            playerDocs.map((docObj) => (
                                <Card key={docObj.id} className="bg-[#111C2E] border-none shadow-xl rounded-[32px] overflow-hidden group hover:ring-2 hover:ring-primary/30 transition-all">
                                    <div className="aspect-video bg-black/40 relative overflow-hidden flex items-center justify-center p-4">
                                        {docObj.type.startsWith('image/') ? (
                                            <img src={docObj.url} className="w-full h-full object-contain" alt={docObj.name} />
                                        ) : (
                                            <FileText className="h-16 w-16 text-slate-700" />
                                        )}
                                        <div className="absolute inset-0 bg-[#0B1220]/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3 backdrop-blur-sm">
                                            <Dialog>
                                                <DialogTrigger asChild>
                                                    <Button size="icon" className="rounded-xl h-10 w-10 bg-white text-[#0B1220] hover:bg-primary hover:text-white"><Eye className="h-4 w-4" /></Button>
                                                </DialogTrigger>
                                                <DialogContent className="max-w-4xl bg-[#0B1220] border-white/10">
                                                    <DialogHeader><DialogTitle className="text-white">{docObj.name}</DialogTitle></DialogHeader>
                                                    <div className="mt-4 flex justify-center bg-black rounded-3xl overflow-hidden min-h-[400px]">
                                                        {docObj.type.startsWith('image/') ? (
                                                            <img src={docObj.url} className="max-w-full h-auto object-contain" alt={docObj.name} />
                                                        ) : (
                                                            <iframe src={docObj.url} className="w-full h-[70vh] border-none" />
                                                        )}
                                                    </div>
                                                </DialogContent>
                                            </Dialog>
                                            <Button size="icon" asChild className="rounded-xl h-10 w-10 bg-white text-[#0B1220] hover:bg-primary hover:text-white">
                                                <a href={docObj.url} download={docObj.name}><Download className="h-4 w-4" /></a>
                                            </Button>
                                            <Button size="icon" onClick={() => handleDeleteDoc(docObj)} className="rounded-xl h-10 w-10 bg-red-600 text-white hover:bg-red-700"><Trash2 className="h-4 w-4" /></Button>
                                        </div>
                                    </div>
                                    <CardContent className="p-6">
                                        <div className="flex justify-between items-start mb-4">
                                            <Badge className="bg-primary/10 text-primary border-none text-[8px] font-black uppercase tracking-widest px-3 h-5">
                                                {docObj.category}
                                            </Badge>
                                            <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">
                                                {docObj.createdAt?.toDate ? format(docObj.createdAt.toDate(), "dd/MM/yyyy") : '---'}
                                            </span>
                                        </div>
                                        <h4 className="text-sm font-black text-white uppercase italic tracking-tighter truncate">{docObj.name}</h4>
                                        <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mt-1">Format: {docObj.type.split('/')[1].toUpperCase()} • {Math.round(docObj.size / 1024)} KB</p>
                                    </CardContent>
                                </Card>
                            ))
                        )}
                    </div>
                </TabsContent>

                <TabsContent value="medical" className="space-y-8 outline-none">
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                        <DetailItem icon={HeartPulse} label="Groupe Sanguin" value={player.bloodGroup} variant="medical" />
                        <DetailItem icon={Ruler} label="Taille" value={player.heightCm ? `${player.heightCm} cm` : '--'} variant="medical" />
                        <DetailItem icon={Weight} label="Poids" value={player.weightKg ? `${player.weightKg} kg` : '--'} variant="medical" />
                        <DetailItem icon={Phone} label="Tél. Urgence" value={player.emergencyPhone} variant="medical" href={player.emergencyPhone ? `tel:${player.emergencyPhone}` : undefined} />
                    </div>
                </TabsContent>

                <TabsContent value="civil" className="space-y-6 outline-none">
                    <div className="grid sm:grid-cols-2 gap-6">
                        <DetailItem icon={VenetianMask} label="Genre" value={player.gender} />
                        <DetailItem icon={Cake} label="Date de naissance" value={player.birthDate} />
                        <DetailItem icon={Globe} label="Nationalité" value={player.nationality} />
                        <DetailItem icon={Fingerprint} label="N° CIN / ID" value={player.cin} />
                        <DetailItem icon={Phone} label="Téléphone Mobile" value={player.phone} />
                    </div>
                </TabsContent>

                <TabsContent value="legal" className="space-y-6 outline-none">
                    <div className="grid sm:grid-cols-2 gap-6">
                        <DetailItem icon={User} label="Nom du Responsable" value={guardian ? `${guardian.firstName} ${guardian.lastName}` : "---"} />
                        <DetailItem icon={VenetianMask} label="Lien de parenté" value={player.tutorRelation || "---"} />
                        <DetailItem icon={Phone} label="Téléphone Tuteur" value={guardian?.phone || "---"} href={guardian?.phone ? `tel:${guardian.phone}` : undefined} />
                        <DetailItem icon={MessageSquare} label="WhatsApp" value={guardian?.whatsapp || "---"} />
                        <DetailItem icon={Mail} label="Email Tuteur" value={guardian?.email || "---"} href={guardian?.email ? `mailto:${guardian.email}` : undefined} />
                        <DetailItem icon={Fingerprint} label="CIN du Tuteur" value={guardian?.cin || "---"} />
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
