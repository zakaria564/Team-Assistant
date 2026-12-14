"use client";

import React, { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, ArrowLeft, Phone, Mail, Shield, Star, Fingerprint, User, Flag, Home, LogIn, LogOut, FileText, Eye, Download, Edit, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useAuthState } from "react-firebase-hooks/auth";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const DetailItem = ({ icon: Icon, label, value, href }: { icon: any, label: string, value?: string, href?: string }) => (
  <div className="flex items-start gap-3 p-4 bg-muted/20 rounded-2xl border border-border transition-all hover:bg-muted/30 group">
    <Icon className="h-4 w-4 md:h-5 md:w-5 text-primary mt-0.5 shrink-0" />
    <div className="min-w-0 flex-1">
      <p className="text-[8px] md:text-[10px] text-slate-500 font-black uppercase tracking-widest mb-0.5">{label}</p>
      {href ? (
        <a href={href} target={href.startsWith('http') ? "_blank" : undefined} rel="noopener noreferrer" className="text-xs md:text-sm font-bold text-foreground hover:text-primary flex items-center gap-1.5 transition-colors break-all">
          {value || "Non renseigné"} <ExternalLink className="h-2.5 w-2.5 opacity-50 group-hover:opacity-100" />
        </a>
      ) : (
        <p className="text-xs md:text-sm font-bold text-foreground truncate uppercase">{value || "Non renseigné"}</p>
      )}
    </div>
  </div>
);

type PageProps = {
  params: Promise<{ id: string }>;
};

export default function CoachDetailPage(props: PageProps) {
  const params = use(props.params);
  const coachId = params.id;
  
  const router = useRouter();
  const [user, loadingUser] = useAuthState(auth);
  const [coach, setCoach] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!coachId || loadingUser) return;
    const fetchCoach = async () => {
      setLoading(true);
      try {
        const snap = await getDoc(doc(db, "coaches", coachId));
        if (snap.exists()) setCoach({ id: snap.id, ...snap.data() });
        else router.push('/dashboard/coaches');
      } catch (e) { 
        console.error(e); 
      } finally { 
        setLoading(false); 
      }
    };
    fetchCoach();
  }, [coachId, router, loadingUser]);

  if (loading || loadingUser) return <div className="flex justify-center items-center h-full py-20"><Loader2 className="h-12 w-12 animate-spin text-primary" /></div>;
  if (!coach) return null;

  const coachInitial = coach.name?.charAt(0)?.toUpperCase() || "E";

  return (
    <div className="space-y-6 md:space-y-10 max-w-6xl mx-auto pb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 md:gap-6">
          <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-xl md:rounded-2xl bg-card border border-border h-10 w-10 md:h-12 md:w-12 hover:bg-muted shrink-0">
            <ArrowLeft className="h-5 w-5 md:h-6 md:w-6 text-foreground" />
          </Button>
          <div className="min-w-0">
            <h1 className="text-xl md:text-4xl font-black uppercase tracking-tight italic text-foreground leading-none truncate pr-2">Fiche Entraîneur</h1>
            <div className="flex items-center gap-2 mt-2">
                <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                <span className="text-[8px] md:text-[10px] font-black uppercase tracking-widest text-slate-500">Dossier technique certifié</span>
            </div>
          </div>
        </div>
        <div className="flex gap-2 w-full md:w-auto">
            <Button variant="outline" className="flex-1 md:flex-none bg-card border-border rounded-xl md:rounded-2xl h-10 md:h-14 px-4 md:px-8 font-black uppercase tracking-widest text-[8px] md:text-[10px] text-foreground" onClick={() => router.push(`/dashboard/coaches/${coach.id}/details`)}>
                <Download className="mr-2 md:mr-3 h-3.5 w-3.5 md:h-5 md:w-5 text-primary" /> <span className="hidden sm:inline">EXPORTER</span><span className="sm:hidden">PDF</span>
            </Button>
            <Button className="flex-1 md:flex-none bg-primary hover:bg-[#A7E635] text-[#0B1220] rounded-xl md:rounded-2xl h-10 md:h-14 px-4 md:px-10 font-black uppercase tracking-widest text-[8px] md:text-[10px] shadow-2xl" onClick={() => router.push(`/dashboard/coaches/${coach.id}/edit`)}>
                <Edit className="mr-2 md:mr-3 h-3.5 w-3.5 md:h-5 md:w-5" /> MODIFIER
            </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-10">
        <Card className="lg:col-span-1 h-fit border-none shadow-2xl bg-card rounded-3xl md:rounded-[48px] overflow-hidden">
          <CardContent className="pt-8 md:pt-12 flex flex-col items-center gap-6 md:gap-8">
            <div className="h-32 w-32 md:h-48 md:w-48 border-4 md:border-8 border-secondary shadow-2xl rounded-full overflow-hidden bg-background flex items-center justify-center relative">
              {coach.photoUrl ? (
                <img src={coach.photoUrl} alt={coach.name} className="h-full w-full object-cover" />
              ) : (
                <div className="text-4xl md:text-6xl font-black text-slate-300">{coachInitial}</div>
              )}
            </div>
            <div className="text-center space-y-3 w-full pb-8 md:pb-10">
                <h2 className="text-xl md:text-3xl font-black uppercase tracking-tight leading-tight px-4 text-foreground">{coach.name}</h2>
                <div className="flex flex-col items-center gap-3">
                    <Badge variant="outline" className="font-mono text-[8px] md:text-xs py-1 px-3 bg-muted text-primary border-primary/20 flex items-center gap-2">
                        <Fingerprint className="h-3 md:h-3.5 w-3 md:w-3.5" />
                        {coach.professionalId || "ID: N/A"}
                    </Badge>
                    <Badge className="bg-emerald-500/20 text-emerald-500 text-[10px] font-black px-6 py-1.5 border-none uppercase tracking-widest">{coach.status}</Badge>
                </div>
            </div>
          </CardContent>
        </Card>
        
        <div className="lg:col-span-2 space-y-6 md:space-y-8">
          <Card className="border-none shadow-xl bg-card rounded-3xl md:rounded-[40px] overflow-hidden">
            <CardHeader className="p-6 md:p-8 border-b border-border">
                <CardTitle className="text-sm md:text-lg flex items-center gap-3 text-foreground uppercase italic tracking-widest"><Shield className="h-4 w-4 md:h-5 md:w-5 text-primary" /> Informations Professionnelles</CardTitle>
            </CardHeader>
            <CardContent className="p-6 md:p-8 grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-6">
              <DetailItem icon={Star} label="Spécialité" value={coach.specialty} />
              <DetailItem icon={Shield} label="Catégorie assignée" value={coach.category} />
              <DetailItem icon={LogIn} label="Date d'entrée" value={coach.entryDate} />
              <DetailItem icon={LogOut} label="Fin de mission" value={coach.exitDate || "En poste"} />
            </CardContent>
          </Card>

          <Card className="border-none shadow-xl bg-card rounded-3xl md:rounded-[40px] overflow-hidden">
            <CardHeader className="p-6 md:p-8 border-b border-border">
                <CardTitle className="text-sm md:text-lg flex items-center gap-3 text-foreground uppercase italic tracking-widest"><User className="h-4 w-4 md:h-5 md:w-5 text-primary" /> État Civil & Contact</CardTitle>
            </CardHeader>
            <CardContent className="p-6 md:p-8 grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-6">
              <DetailItem icon={Flag} label="Nationalité" value={coach.nationality} />
              <DetailItem icon={Fingerprint} label="N° CIN / ID" value={coach.cin} />
              <DetailItem icon={Mail} label="Email personnel" value={coach.email} href={coach.email ? `mailto:${coach.email}` : undefined} />
              <DetailItem icon={Phone} label="Téléphone mobile" value={coach.phone} href={coach.phone ? `tel:${coach.phone}` : undefined} />
              <div className="sm:col-span-2">
                <DetailItem 
                  icon={Home} 
                  label="Adresse Résidentielle" 
                  value={coach.address} 
                  href={coach.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coach.address)}` : undefined}
                />
              </div>
            </CardContent>
          </Card>

          {coach.documents && coach.documents.length > 0 && (
            <Card className="border-none shadow-xl bg-card rounded-3xl md:rounded-[40px] overflow-hidden">
                <CardHeader className="p-6 md:p-8 border-b border-border">
                    <CardTitle className="text-sm md:text-lg flex items-center gap-3 text-foreground uppercase italic tracking-widest"><FileText className="h-4 w-4 md:h-5 md:w-5 text-primary" /> Documents Numérisés</CardTitle>
                </CardHeader>
                <CardContent className="p-4 md:p-6">
                    <div className="space-y-1">
                        {coach.documents.map((doc: any, i: number) => (
                            <div key={i} className="flex items-center justify-between p-3 md:p-4 rounded-2xl hover:bg-muted/30 transition-all group">
                                <div className="flex items-center gap-3 md:gap-4 min-w-0">
                                    <div className="bg-primary/10 p-2 rounded-xl shrink-0">
                                        <FileText className="h-4 w-4 md:h-5 md:w-5 text-primary" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-[10px] md:text-xs font-black text-foreground uppercase truncate">{doc.name}</p>
                                        {doc.validityDate && <p className="text-[8px] text-slate-500 uppercase font-bold mt-0.5">Exp: {doc.validityDate}</p>}
                                    </div>
                                </div>
                                <div className="flex gap-1 shrink-0">
                                    <Dialog>
                                        <DialogTrigger asChild>
                                            <Button variant="ghost" size="icon" className="h-8 w-8 md:h-10 md:w-10 rounded-xl hover:bg-muted text-slate-400" title="Aperçu">
                                                <Eye className="h-4 w-4 md:h-5 md:w-5" />
                                            </Button>
                                        </DialogTrigger>
                                        <DialogContent className="max-w-3xl bg-card border-border">
                                            <DialogHeader><DialogTitle className="text-foreground uppercase italic">{doc.name}</DialogTitle></DialogHeader>
                                            <div className="mt-4 flex justify-center bg-background rounded-2xl overflow-hidden border border-border">
                                                <img src={doc.url} alt={doc.name} className="max-w-full h-auto max-h-[75vh] object-contain" />
                                            </div>
                                        </DialogContent>
                                    </Dialog>
                                    <Button variant="ghost" size="icon" asChild className="h-8 w-8 md:h-10 md:w-10 rounded-xl hover:bg-muted text-slate-400" title="Télécharger">
                                        <a href={doc.url} download={doc.name}><Download className="h-4 w-4 md:h-5 md:w-5" /></a>
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}