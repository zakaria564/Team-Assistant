
"use client";

import React, { useState, useEffect, useMemo, use, useRef } from "react";
import { useRouter } from "next/navigation";
import { doc, collection, query, where, onSnapshot, addDoc, serverTimestamp, deleteDoc, getDocs } from "firebase/firestore";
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
    Wallet,
    CreditCard,
    TrendingUp,
    PlusCircle,
    MoreHorizontal,
    Upload,
    Trash2,
    Eye,
    CheckCircle2,
    MessageSquare,
    CheckSquare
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
import { fr } from "date-fns/locale";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Progress } from "@/components/ui/progress";

type PageProps = {
  params: Promise<{ id: string }>;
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

const STATUSES_META: Record<string, any> = {
    'P': { label: 'Présent', color: 'bg-emerald-500/10 text-emerald-500' },
    'A': { label: 'Absent', color: 'bg-red-500/10 text-red-500' },
    'AJ': { label: 'Justifié', color: 'bg-blue-500/10 text-blue-500' },
    'R': { label: 'Retard', color: 'bg-orange-500/10 text-orange-500' }
};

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

export default function PlayerDetailPage({ params }: PageProps) {
  const { id: playerId } = use(params);
  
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
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedDocCategory, setSelectedDocCategory] = useState("Identité");

  useEffect(() => {
    if (!playerId || loadingUser) return;
    if (!user) {
        setLoading(false);
        router.push('/login');
        return;
    }
    
    const unsubPlayer = onSnapshot(doc(db, "players", playerId), (snap) => {
      if (snap.exists()) {
          setPlayer({ id: snap.id, ...snap.data() });
          setLoading(false);
      } else {
          router.push('/dashboard/players');
          setLoading(false);
      }
    }, (err) => {
        console.error(err);
        setLoading(false);
    });

    const qPayments = query(collection(db, "payments"), where("playerId", "==", playerId), where("userId", "==", user.uid));
    const unsubPayments = onSnapshot(qPayments, (snap) => {
        const data = snap.docs.map(d => {
            const p = d.data();
            const paid = p.transactions?.reduce((sum: number, t: any) => sum + (parseFloat(t.amount?.toString() || "0")), 0) || 0;
            return { id: d.id, ...p, amountPaid: paid, amountRemaining: Math.max(0, (p.totalAmount || 0) - paid) };
        });
        setPayments(data.sort((a, b) => (a.type === 'registration' ? -1 : 1)));
    });

    const qDocs = query(collection(db, "playerDocuments"), where("playerId", "==", playerId), where("userId", "==", user.uid));
    const unsubDocs = onSnapshot(qDocs, (snap) => {
        setPlayerDocs(snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a: any, b: any) => b.createdAt?.seconds - a.createdAt?.seconds));
    });

    const qAtt = query(collection(db, "attendanceRecords"), where("playerId", "==", playerId), where("userId", "==", user.uid));
    const unsubAtt = onSnapshot(qAtt, (snap) => {
        setAttendanceRecords(snap.docs.map(d => ({ id: d.id, ...d.data(), date: d.data().date?.toDate() })).sort((a, b) => b.date - a.date));
    });

    return () => { 
        unsubPlayer(); 
        unsubPayments(); 
        unsubDocs();
        unsubAtt();
    };
  }, [playerId, router, loadingUser, user]);

  useEffect(() => {
      if (!player?.guardianId || !user) return;
      const unsubGuardian = onSnapshot(doc(db, "guardians", player.guardianId), (gSnap) => {
          if (gSnap.exists()) setGuardian({ id: gSnap.id, ...gSnap.data() });
          else setGuardian(null);
      });
      return () => unsubGuardian();
  }, [player?.guardianId, user]);

  const financialStats = useMemo(() => {
      const totalExpected = payments.reduce((sum, p) => sum + (p.totalAmount || 0), 0);
      const totalPaid = payments.reduce((sum, p) => sum + (p.amountPaid || 0), 0);
      const remaining = Math.max(0, totalExpected - totalPaid);
      return { totalExpected, totalPaid, remaining };
  }, [payments]);

  const attendanceStats = useMemo(() => {
      if (attendanceRecords.length === 0) return { present: 0, absent: 0, justified: 0, late: 0, rate: 0 };
      const present = attendanceRecords.filter(r => r.status === 'P').length;
      const late = attendanceRecords.filter(r => r.status === 'R').length;
      const absent = attendanceRecords.filter(r => r.status === 'A').length;
      const justified = attendanceRecords.filter(r => r.status === 'AJ').length;
      const total = attendanceRecords.length;
      const rate = Math.round(((present + late) / total) * 100);
      return { present, absent, justified, late, rate };
  }, [attendanceRecords]);

  if (loading || loadingUser) return (
    <div className="flex flex-col items-center justify-center py-40">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
    </div>
  );
  
  if (!player) return null;

  return (
    <div className="space-y-10 animate-in fade-in duration-500 max-w-6xl mx-auto">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-2xl bg-white/5 border border-white/5 h-12 w-12 hover:bg-white/10 text-white">
            <ArrowLeft className="h-6 w-6" />
          </Button>
          <div>
            <h1 className="text-4xl font-black uppercase tracking-tighter italic text-white leading-none">{player.firstName} {player.name}</h1>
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
                        {/* Numéro de maillot optimisé pour lisibilité maximale */}
                        <div className="absolute -bottom-4 -right-4 bg-primary text-[#0B1220] h-20 w-20 rounded-[32px] flex items-center justify-center font-black text-4xl italic shadow-2xl border-4 border-[#111C2E] z-20 scale-110 md:scale-100">
                            #{player.number || '--'}
                        </div>
                    </div>
                    <div className="text-center space-y-3 pb-10">
                        <h2 className="text-3xl font-black uppercase tracking-tighter italic text-white leading-none">{player.firstName} {player.name}</h2>
                        <Badge className="bg-primary/10 text-primary border-none text-[10px] font-black tracking-[0.3em] uppercase py-1.5 px-6">
                            {player.category}
                        </Badge>
                    </div>
                </CardContent>
            </Card>

            <Card className="border-none shadow-2xl bg-[#111C2E] rounded-[40px] p-8 space-y-6">
                <div className="flex items-center gap-3">
                    <TrendingUp className="h-5 w-5 text-primary" />
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Assiduité</span>
                </div>
                <div className="flex items-end gap-2">
                    <span className="text-5xl font-black italic text-white">{attendanceStats.rate}%</span>
                    <span className="text-[10px] font-bold text-primary uppercase mb-2">Taux</span>
                </div>
                <div className="grid grid-cols-2 gap-4 border-t border-white/5 pt-6">
                    <div>
                        <p className="text-[8px] font-black text-slate-500 uppercase">Présences</p>
                        <p className="text-white font-bold">{attendanceStats.present + attendanceStats.late}</p>
                    </div>
                    <div>
                        <p className="text-[8px] font-black text-slate-500 uppercase">Absences</p>
                        <p className="text-red-500 font-bold">{attendanceStats.absent}</p>
                    </div>
                </div>
            </Card>
        </div>

        <div className="lg:col-span-3">
            <Tabs defaultValue="sportif" className="w-full">
                <TabsList className="grid w-full grid-cols-7 h-16 bg-[#111C2E] p-2 rounded-[32px] mb-10 border border-white/5 overflow-x-auto">
                    <TabsTrigger value="sportif" className="rounded-2xl font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-primary data-[state=active]:text-[#0B1220]">Sportif</TabsTrigger>
                    <TabsTrigger value="attendance" className="rounded-2xl font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-white data-[state=active]:text-[#0B1220]">Présences</TabsTrigger>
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

                <TabsContent value="attendance" className="space-y-6 outline-none">
                    <div className="bg-[#111C2E] rounded-[40px] border border-white/5 overflow-hidden shadow-2xl">
                        <div className="p-8 border-b border-white/5 flex items-center justify-between">
                            <h3 className="text-xl font-black text-white uppercase italic tracking-tighter">Journal de Présence</h3>
                            <Badge className="bg-primary/10 text-primary border-none font-black text-[9px] px-3">{attendanceRecords.length} Séances</Badge>
                        </div>
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader className="bg-[#17263A] border-none">
                                    <TableRow className="border-none">
                                        <TableHead className="pl-8 text-slate-400">DATE</TableHead>
                                        <TableHead className="text-slate-400">SÉANCE</TableHead>
                                        <TableHead className="text-center text-slate-400">STATUT</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {attendanceRecords.length === 0 ? (
                                        <TableRow><TableCell colSpan={3} className="h-32 text-center text-slate-500 font-bold italic">Aucun enregistrement d'appel.</TableCell></TableRow>
                                    ) : (
                                        attendanceRecords.map((r) => (
                                            <TableRow key={r.id} className="border-white/5 hover:bg-white/5 h-16">
                                                <TableCell className="pl-8 text-white font-bold text-xs">
                                                    {r.date ? format(r.date, "EEEE dd MMMM yyyy", { locale: fr }) : '---'}
                                                </TableCell>
                                                <TableCell className="text-slate-400 text-[10px] font-black uppercase tracking-widest">
                                                    {r.category}
                                                </TableCell>
                                                <TableCell className="text-center">
                                                    <Badge className={cn("text-[9px] font-black uppercase px-4 py-1", STATUSES_META[r.status]?.color || "bg-slate-500/10 text-slate-500")}>
                                                        {STATUSES_META[r.status]?.label || 'Inconnu'}
                                                    </Badge>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </div>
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
                    </div>
                </TabsContent>

                <TabsContent value="civil" className="space-y-6 outline-none">
                    <div className="grid sm:grid-cols-2 gap-6">
                        <DetailItem icon={User} label="Nom et Prénom" value={`${player.firstName} ${player.name}`} />
                        <DetailItem icon={Cake} label="Date de naissance" value={player.birthDate} />
                        <DetailItem icon={MapPin} label="Lieu de naissance" value={player.birthPlace} />
                        <DetailItem icon={Flag} label="Nationalité" value={player.nationality} />
                        <DetailItem icon={Fingerprint} label="CIN / ID" value={player.cin} />
                        <DetailItem icon={Globe} label="Ville" value={player.city} />
                        <DetailItem icon={Home} label="Adresse Résidentielle" value={player.address} />
                        <DetailItem icon={Mail} label="Email Personnel" value={player.email} />
                        <DetailItem icon={Phone} label="Téléphone Personnel" value={player.phone} />
                    </div>
                </TabsContent>

                <TabsContent value="medical" className="space-y-6 outline-none">
                    <div className="grid sm:grid-cols-3 gap-6">
                        <DetailItem icon={HeartPulse} label="Groupe Sanguin" value={player.bloodGroup} variant="medical" />
                        <DetailItem icon={Ruler} label="Taille (cm)" value={player.heightCm} variant="medical" />
                        <DetailItem icon={Weight} label="Poids (kg)" value={player.weightKg} variant="medical" />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-6">
                        <DetailItem icon={ShieldAlert} label="Allergies" value={player.allergies || 'Aucune'} variant="medical" />
                        <DetailItem icon={Stethoscope} label="Notes Médicales" value={player.medicalNotes || 'RAS'} variant="medical" />
                        <DetailItem icon={User} label="Contact d'Urgence" value={player.emergencyContact} variant="medical" />
                        <DetailItem icon={Phone} label="Tél. Urgence" value={player.emergencyPhone} variant="medical" />
                    </div>
                </TabsContent>

                <TabsContent value="legal" className="space-y-6 outline-none">
                    {guardian ? (
                        <div className="grid sm:grid-cols-2 gap-6">
                            <DetailItem icon={User} label="Nom du Tuteur" value={`${guardian.firstName} ${guardian.lastName}`} />
                            <DetailItem icon={VenetianMask} label="Lien de parenté" value={player.tutorRelation} />
                            <DetailItem icon={Phone} label="Téléphone Tuteur" value={guardian.phone} />
                            <DetailItem icon={MessageSquare} label="WhatsApp" value={guardian.whatsapp || 'Non renseigné'} />
                            <DetailItem icon={Fingerprint} label="CIN Tuteur" value={guardian.cin} />
                            <DetailItem icon={Mail} label="Email Tuteur" value={guardian.email || 'Non renseigné'} />
                            <div className="sm:col-span-2">
                                <DetailItem icon={MapPin} label="Adresse Tuteur" value={guardian.address || 'Non renseigné'} />
                            </div>
                        </div>
                    ) : (
                        <div className="py-20 text-center bg-white/5 rounded-[40px] border-2 border-dashed border-white/5">
                            <p className="text-slate-500 font-bold italic">Aucune information tuteur liée.</p>
                        </div>
                    )}
                </TabsContent>
            </Tabs>
        </div>
      </div>
    </div>
  );
}
