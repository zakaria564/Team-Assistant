
"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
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
    Eye,
    Stethoscope,
    Banknote,
    Lock,
    ExternalLink,
    MapPin,
    HeartPulse,
    ShieldAlert
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { useAuthState } from "react-firebase-hooks/auth";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const DetailItem = ({ icon: Icon, label, value, href, confidential = false }: { icon: any, label: string, value?: string | number, href?: string, confidential?: boolean }) => (
  <div className="flex items-start gap-4 p-4 rounded-2xl bg-white border border-slate-100 shadow-sm transition-all hover:shadow-md group">
    <div className={cn("p-2 rounded-xl transition-colors shrink-0", confidential ? "bg-red-50 text-red-500" : "bg-slate-50 text-slate-400 group-hover:bg-primary/10 group-hover:text-primary")}>
        <Icon className="h-5 w-5" />
    </div>
    <div className="flex-1 min-w-0">
      <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest leading-none mb-1">{label}</p>
      {confidential ? (
          <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-900 truncate">{value || "---"}</span>
              <Lock className="h-3 w-3 text-red-300" />
          </div>
      ) : href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="text-sm font-black text-slate-900 hover:text-primary transition-colors flex items-center gap-2 break-all">
          {value || "Non renseigné"} <ExternalLink className="h-3 w-3 opacity-0 group-hover:opacity-100" />
        </a>
      ) : (
        <p className="text-sm font-black text-slate-900 truncate uppercase tracking-tight">{value || "Non renseigné"}</p>
      )}
    </div>
  </div>
);

type PageProps = {
  params: Promise<{ id: string }>;
};

export default function PlayerDetailPage(props: PageProps) {
  const params = React.use(props.params);
  const playerId = params.id;
  const router = useRouter();
  const [user, loadingUser] = useAuthState(auth);
  const [player, setPlayer] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!playerId || loadingUser) return;
    const fetchPlayer = async () => {
      setLoading(true);
      try {
        const snap = await getDoc(doc(db, "players", playerId));
        if (snap.exists()) {
          const data = { id: snap.id, ...snap.data() };
          if(data.coachId && data.coachId !== 'none') {
            const cSnap = await getDoc(doc(db, "coaches", data.coachId));
            if(cSnap.exists()) data.coachName = cSnap.data().name;
          }
          setPlayer(data);
        } else router.push('/dashboard/players');
      } catch (e) { console.error(e); } finally { setLoading(false); }
    };
    fetchPlayer();
  }, [playerId, router, loadingUser]);

  if (loading || loadingUser) return <div className="flex flex-col items-center justify-center py-24"><Loader2 className="h-12 w-12 animate-spin text-primary" /></div>;
  if (!player) return null;

  return (
    <div className="space-y-8 max-w-6xl mx-auto px-4 sm:px-0 animate-in fade-in duration-500">
      {/* Action Bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-full bg-white shadow-sm border h-10 w-10">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-black uppercase tracking-tighter italic italic">Fiche Joueur Pro</h1>
            <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest">Saison {player.season}</p>
          </div>
        </div>
        <div className="flex gap-2">
            <Button size="icon" variant="outline" className="h-11 w-11 rounded-xl bg-white hover:bg-slate-50 border-2" onClick={() => router.push(`/dashboard/players/${player.id}/details`)}>
                <Download className="h-5 w-5" />
            </Button>
            <Button className="h-11 px-8 rounded-xl font-black uppercase tracking-widest text-[10px] shadow-lg shadow-primary/20" onClick={() => router.push(`/dashboard/players/${player.id}/edit`)}>
                Modifier
            </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Profile Card */}
        <div className="lg:col-span-1 space-y-6">
            <Card className="border-none shadow-2xl overflow-hidden rounded-[32px] bg-slate-900 text-white">
                <CardContent className="pt-10 flex flex-col items-center gap-6">
                    <div className="relative">
                        <div className="h-48 w-48 border-4 border-primary rounded-[40px] overflow-hidden bg-slate-800 shadow-2xl relative">
                            {player.photoUrl ? (
                                <img src={player.photoUrl} className="h-full w-full object-cover" alt={player.name} />
                            ) : (
                                <div className="h-full w-full flex items-center justify-center text-5xl font-black text-slate-700">{player.name.charAt(0)}</div>
                            )}
                        </div>
                        <div className="absolute -bottom-4 -right-4 bg-primary text-slate-900 h-14 w-14 rounded-2xl flex items-center justify-center font-black text-2xl italic shadow-xl border-4 border-slate-900">
                            #{player.number || '--'}
                        </div>
                    </div>
                    <div className="text-center space-y-2 pb-8">
                        <h2 className="text-3xl font-black uppercase tracking-tighter italic leading-none">{player.firstName} {player.name}</h2>
                        <Badge className="bg-primary/20 text-primary border-none text-[10px] font-black tracking-[0.2em] uppercase py-1 px-4">
                            {player.status}
                        </Badge>
                        <div className="pt-4 flex flex-col items-center gap-2">
                            <span className="text-[10px] font-black uppercase text-slate-500 tracking-[0.3em]">Identification</span>
                            <div className="px-4 py-1.5 rounded-full bg-slate-800 border border-slate-700 flex items-center gap-3">
                                <Fingerprint className="h-3.5 w-3.5 text-primary" />
                                <span className="font-mono text-[10px] font-bold tracking-widest">{player.professionalId || "PL-REF-N/A"}</span>
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>

            <div className="bg-primary p-6 rounded-[32px] shadow-xl shadow-primary/20">
                <div className="flex items-center justify-between text-slate-900">
                    <div className="flex flex-col">
                        <span className="text-[10px] font-black uppercase tracking-widest opacity-60">Pied Préféré</span>
                        <span className="text-xl font-black italic">{player.preferredFoot || 'Droit'}</span>
                    </div>
                    <Star className="h-8 w-8 opacity-40" />
                </div>
            </div>
        </div>

        {/* Content Tabs */}
        <div className="lg:col-span-3">
            <Tabs defaultValue="sportif" className="w-full">
                <TabsList className="grid w-full grid-cols-4 h-14 bg-slate-100 p-1 rounded-2xl mb-8">
                    <TabsTrigger value="sportif" className="rounded-xl font-black uppercase text-[10px] tracking-widest">Sportif</TabsTrigger>
                    <TabsTrigger value="civil" className="rounded-xl font-black uppercase text-[10px] tracking-widest">Identité</TabsTrigger>
                    <TabsTrigger value="legal" className="rounded-xl font-black uppercase text-[10px] tracking-widest">Tuteur</TabsTrigger>
                    <TabsTrigger value="admin" className="rounded-xl font-black uppercase text-[10px] tracking-widest">Admin</TabsTrigger>
                </TabsList>

                <TabsContent value="sportif" className="space-y-6 outline-none">
                    <div className="grid sm:grid-cols-2 gap-6">
                        <DetailItem icon={Shield} label="Catégorie Assignée" value={player.category} />
                        <DetailItem icon={Star} label="Poste Principal" value={player.positionMain} />
                        <DetailItem icon={Shirt} label="Poste Secondaire" value={player.positionSecondary || '--'} />
                        <DetailItem icon={ClipboardList} label="Entraîneur Responsable" value={player.coachName || 'Non assigné'} />
                        <DetailItem icon={FileText} label="Numéro de Licence" value={player.licenseNumber} />
                        <DetailItem icon={Cake} label="Date d'inscription" value={player.registrationDate} />
                    </div>
                </TabsContent>

                <TabsContent value="civil" className="space-y-6 outline-none">
                    <div className="grid sm:grid-cols-2 gap-6">
                        <DetailItem icon={VenetianMask} label="Genre" value={player.gender} />
                        <DetailItem icon={Cake} label="Date de naissance" value={player.birthDate} />
                        <DetailItem icon={MapPin} label="Lieu de naissance" value={player.birthPlace} />
                        <DetailItem icon={Flag} label="Nationalité" value={player.nationality} />
                        <div className="sm:col-span-2">
                             <DetailItem 
                                icon={Home} 
                                label="Adresse de résidence" 
                                value={`${player.address || ''}, ${player.city || ''}`} 
                                href={player.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${player.address} ${player.city}`)}` : undefined}
                             />
                        </div>
                    </div>
                </TabsContent>

                <TabsContent value="legal" className="space-y-6 outline-none">
                    <div className="grid sm:grid-cols-2 gap-6">
                        <DetailItem icon={User} label="Nom du Responsable" value={player.tutorName} />
                        <DetailItem icon={VenetianMask} label="Lien de parenté" value={player.tutorRelation} />
                        <DetailItem icon={Phone} label="Téléphone Tuteur" value={player.tutorPhone} href={player.tutorPhone ? `tel:${player.tutorPhone}` : undefined} />
                        <DetailItem icon={Mail} label="Email Tuteur" value={player.tutorEmail} href={player.tutorEmail ? `mailto:${player.tutorEmail}` : undefined} />
                        <DetailItem icon={Fingerprint} label="N° CIN Tuteur" value={player.tutorCin || "--"} />
                    </div>
                </TabsContent>

                <TabsContent value="admin" className="space-y-8 outline-none">
                    {/* Finance Card */}
                    <Card className="border-none shadow-lg bg-green-50/50 rounded-3xl">
                        <CardHeader className="pb-2"><CardTitle className="text-sm font-black uppercase tracking-widest text-green-700 flex items-center gap-2"><Banknote className="h-4 w-4" /> Suivi Financier</CardTitle></CardHeader>
                        <CardContent className="grid sm:grid-cols-3 gap-6 pt-4">
                            <div className="flex flex-col"><span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Cotisation</span><span className="text-2xl font-black text-green-600">{player.feeAmount || '0'} MAD</span></div>
                            <div className="flex flex-col"><span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Fréquence</span><span className="text-xl font-bold text-slate-900">{player.paymentFrequency}</span></div>
                            <div className="flex flex-col"><span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Réduction</span><span className="text-xl font-bold text-slate-900">{player.discount || '--'}</span></div>
                        </CardContent>
                    </Card>

                    {/* Medical Card - Confidential */}
                    <Card className="border-none shadow-lg bg-red-50/50 rounded-3xl">
                        <CardHeader className="pb-2"><CardTitle className="text-sm font-black uppercase tracking-widest text-red-700 flex items-center gap-2"><HeartPulse className="h-4 w-4" /> Médical (Confidentiel)</CardTitle></CardHeader>
                        <CardContent className="grid sm:grid-cols-2 gap-6 pt-4">
                            <DetailItem icon={HeartPulse} label="Groupe Sanguin" value={player.bloodGroup} confidential />
                            <DetailItem icon={Stethoscope} label="Contact d'urgence" value={player.emergencyContact} confidential />
                            <div className="sm:col-span-2">
                                <DetailItem icon={ShieldAlert} label="Historique & Allergies" value={player.medicalNotes} confidential />
                            </div>
                        </CardContent>
                    </Card>

                    {/* Documents */}
                    {player.documents && player.documents.length > 0 && (
                        <div className="space-y-4">
                            <h3 className="text-sm font-black uppercase tracking-widest flex items-center gap-2 text-slate-500"><FileText className="h-4 w-4" /> Archives Documentaires</h3>
                            <div className="grid sm:grid-cols-2 gap-4">
                                {player.documents.map((doc: any, i: number) => (
                                    <div key={i} className="flex items-center justify-between p-4 rounded-2xl bg-white border border-slate-100 shadow-sm group">
                                        <div className="flex items-center gap-4 min-w-0">
                                            <div className="bg-slate-100 p-2 rounded-xl text-slate-400 group-hover:text-primary transition-colors">
                                                <FileText className="h-5 w-5" />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-xs font-black uppercase tracking-tight truncate">{doc.name}</p>
                                                {doc.validityDate && <p className="text-[9px] text-muted-foreground font-bold uppercase">Exp: {doc.validityDate}</p>}
                                            </div>
                                        </div>
                                        <div className="flex gap-1">
                                            <Dialog>
                                                <DialogTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl hover:bg-slate-50" title="Aperçu"><Eye className="h-4 w-4 text-slate-400" /></Button>
                                                </DialogTrigger>
                                                <DialogContent className="max-w-4xl z-[150]">
                                                    <DialogHeader><DialogTitle>{doc.name}</DialogTitle></DialogHeader>
                                                    <div className="mt-4 flex justify-center bg-slate-50 rounded-2xl overflow-hidden border p-4">
                                                        <img src={doc.url} alt={doc.name} className="max-w-full h-auto max-h-[75vh] object-contain shadow-2xl" />
                                                    </div>
                                                </DialogContent>
                                            </Dialog>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </TabsContent>
            </Tabs>
        </div>
      </div>
    </div>
  );
}
