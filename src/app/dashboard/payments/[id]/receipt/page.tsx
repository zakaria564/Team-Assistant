"use client";

import React, { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { useAuthState } from "react-firebase-hooks/auth";
import { Button } from "@/components/ui/button";
import { Loader2, ArrowLeft, Download, ShieldCheck, Fingerprint } from "lucide-react";
import { format } from "date-fns";
import jspdf from "jspdf";
import html2canvas from "html2canvas";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default function PaymentReceiptPage(props: PageProps) {
  const { id: paymentId } = use(props.params);
  const router = useRouter();
  const [user, loadingUser] = useAuthState(auth);
  const { toast } = useToast();
  const [payment, setPayment] = useState<any | null>(null);
  const [clubInfo, setClubInfo] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingPdf, setLoadingPdf] = useState(false);

  useEffect(() => {
    if (!paymentId || loadingUser) return;
    const fetchDetails = async () => {
      if (!user) return;
      try {
        const paymentSnap = await getDoc(doc(db, "payments", paymentId));
        if (paymentSnap.exists()) {
          const data = paymentSnap.data();
          const pSnap = await getDoc(doc(db, "players", data.playerId));
          const clubSnap = await getDoc(doc(db, "clubs", user.uid));
          
          if (pSnap.exists()) {
            const pData = pSnap.data();
            setPayment({ 
              id: paymentSnap.id, ...data, 
              playerName: `${pData.firstName} ${pData.name}`.trim(), 
              playerCategory: pData.category, 
              playerProfessionalId: pData.professionalId || "JOU-PENDING",
              playerRegistrationRef: data.registrationRef || pData.lastRegistrationRef || "INS-PENDING"
            });
          }
          if (clubSnap.exists()) setClubInfo(clubSnap.data());
        } else { router.push('/dashboard/payments'); }
      } catch (error) { console.error(error); } finally { setLoading(false); }
    };
    fetchDetails();
  }, [paymentId, user, loadingUser, router]);

  const handleDownloadPdf = async () => {
    setLoadingPdf(true);
    const element = document.getElementById("printable-receipt");
    if (element) {
        try {
            // Sauvegarde de la hauteur originale
            const originalHeight = element.style.height;
            // Force la hauteur A4 (ratio 1:1.41) pour garantir que le pied de page soit poussé en bas
            element.style.height = '842px';
            
            const canvas = await html2canvas(element, { 
                scale: 3, 
                useCORS: true, 
                backgroundColor: "#ffffff", 
                logging: false,
                windowWidth: 595,
                windowHeight: 842
            });
            
            // Restauration du style original
            element.style.height = originalHeight;
            
            const pdf = new jspdf('p', 'pt', 'a4');
            const imgData = canvas.toDataURL('image/png', 1.0);
            const imgWidth = pdf.internal.pageSize.getWidth(); 
            const imgHeight = (canvas.height * imgWidth) / canvas.width;
            pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
            pdf.save(`recu_${payment?.playerName.replace(/ /g, "_")}.pdf`);
            
            toast({ title: "Reçu généré avec succès" });
        } catch (err) { 
            console.error(err); 
            toast({ variant: "destructive", title: "Erreur lors de la génération PDF" }); 
        } finally { 
            setLoadingPdf(false); 
        }
    }
  };

  if (loading || loadingUser) return <div className="flex justify-center items-center py-20"><Loader2 className="animate-spin text-primary" /></div>;
  if (!payment) return null;
  
  const amountPaid = payment.transactions?.reduce((sum: number, t: any) => sum + (parseFloat(t.amount?.toString() || "0")), 0) || 0;
  const remaining = payment.totalAmount - amountPaid;
  const clubInitial = clubInfo?.clubName?.charAt(0)?.toUpperCase() || "C";
  const receiptRef = `RC-${payment.playerRegistrationRef.split('-').pop() || '0000'}-${payment.id.substring(0, 4).toUpperCase()}`;

  return (
    <div className="flex flex-col items-center w-full">
      <div className="w-full max-w-2xl space-y-4 text-center">
        <div className="flex justify-between items-center gap-4 mb-2 px-2">
          <Button variant="outline" size="sm" onClick={() => router.back()} className="h-9 font-bold"><ArrowLeft className="mr-2 h-4 w-4" /> Retour</Button>
          <Button size="icon" onClick={handleDownloadPdf} disabled={loadingPdf} className="h-9 w-9 bg-primary hover:bg-primary/90 text-white shadow-lg" title="Exporter en PDF">{loadingPdf ? <Loader2 className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5" />}</Button>
        </div>

        <div className="w-full overflow-x-auto pb-8 bg-muted/20 rounded-xl p-2 flex justify-start sm:justify-center scrollbar-thin">
            <div id="printable-receipt" className="bg-white text-slate-950 border shadow-2xl flex flex-col shrink-0" style={{ width: '595px', minWidth: '595px' }}>
                <header className="p-4 bg-slate-950 text-white flex flex-row justify-between items-center gap-4 border-b-4 border-primary shrink-0">
                    <div className="flex flex-row items-center gap-3 text-left">
                        <div className="h-14 w-[100px] border border-slate-700 shadow-xl rounded-lg overflow-hidden bg-white flex items-center justify-center shrink-0">{clubInfo?.logoUrl ? <img src={clubInfo.logoUrl} alt="Logo" className="h-full w-full object-contain p-1" /> : <div className="h-full w-full bg-primary text-white flex items-center justify-center text-lg font-black">{clubInitial}</div>}</div>
                        <div className="space-y-0.5"><h1 className="text-xs font-black uppercase tracking-tight text-white leading-none">{clubInfo?.clubName || "VOTRE CLUB"}</h1><div className="text-slate-300 text-[7px] font-semibold leading-tight max-w-[150px]"><p className="break-words">{clubInfo?.address || "Siège Social"}</p></div></div>
                    </div>
                    <div className="text-right space-y-0.5"><h2 className="text-lg font-black uppercase italic tracking-tighter text-white leading-none">REÇU</h2><div className="pt-0.5"><p className="text-primary font-black text-[7px] tracking-[0.2em] uppercase">REF: {receiptRef}</p><p className="text-slate-400 text-[7px] font-bold">Le {format(new Date(), "dd/MM/yyyy")}</p></div></div>
                </header>

                <div className="px-6 py-8 space-y-6 flex-grow flex flex-col bg-white">
                    <div className="grid grid-cols-2 gap-6 text-left">
                        <div className="bg-slate-100 p-4 rounded-xl border border-slate-200 shadow-sm">
                            <h3 className="text-[8px] font-black uppercase tracking-[0.2em] text-slate-700 mb-2">Bénéficiaire (Joueur)</h3>
                            <div className="space-y-2">
                                <p className="text-base font-black text-slate-950 uppercase tracking-tighter">{payment.playerName}</p>
                                <div className="flex flex-col gap-1.5">
                                    <p className="text-slate-900 font-bold text-[10px]"><span className="uppercase text-[8px] text-slate-700 font-black tracking-widest block leading-none mb-0.5">Catégorie</span> {payment.playerCategory}</p>
                                    <div className="flex gap-2">
                                        <p className="text-slate-950 font-black text-[9px] flex items-center gap-1 bg-white px-2 py-1 rounded-lg border border-slate-300 w-fit"><Fingerprint className="h-2.5 w-2.5 text-primary" /><span>ID : {payment.playerProfessionalId}</span></p>
                                        <p className="text-slate-950 font-black text-[9px] flex items-center gap-1 bg-white px-2 py-1 rounded-lg border border-slate-300 w-fit"><ShieldCheck className="h-2.5 w-2.5 text-primary" /><span>INS : {payment.playerRegistrationRef}</span></p>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="bg-slate-100 p-4 rounded-xl border border-slate-200 shadow-sm">
                            <h3 className="text-[8px] font-black uppercase tracking-[0.2em] text-slate-700 mb-2">Motif du règlement</h3>
                            <div className="space-y-1">
                                <p className="text-sm font-black text-slate-950 tracking-tight leading-tight">{payment.description}</p>
                                <p className="text-primary font-black text-[8px] uppercase tracking-widest italic">Saison Sportive En Cours</p>
                            </div>
                        </div>
                    </div>

                    <div className="rounded-xl border-2 border-slate-300 overflow-hidden shadow-md bg-white">
                        <table className="w-full text-left border-collapse bg-white">
                            <thead className="bg-slate-200">
                                <tr className="border-b-2 border-slate-300">
                                    <th className="font-black text-slate-950 h-10 px-4 uppercase tracking-widest text-[10px]">Désignation</th>
                                    <th className="font-black text-slate-950 h-10 uppercase tracking-widest text-[10px]">Date</th>
                                    <th className="font-black text-slate-950 h-10 uppercase tracking-widest text-[10px]">Mode</th>
                                    <th className="text-right font-black text-slate-950 h-10 px-4 uppercase tracking-widest text-[10px]">Montant</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white">
                                {payment.transactions?.map((t: any, i: number) => (
                                <tr key={i} className="border-b border-slate-200 last:border-0 h-12 bg-white text-slate-950">
                                    <td className="px-4 py-2 font-black text-slate-950 text-[12px]">Versement N°{i+1}</td>
                                    <td className="py-2 text-slate-950 font-bold text-[11px]">{t.date?.seconds ? format(new Date(t.date.seconds * 1000), "dd/MM/yyyy") : 'N/A'}</td>
                                    <td className="py-2 text-slate-950 font-black italic text-[11px]">{t.method}</td>
                                    <td className="text-right py-2 px-4 font-black text-slate-950 text-[12px]">{parseFloat(t.amount?.toString() || "0").toFixed(2)} MAD</td>
                                </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div className="flex justify-end pt-4">
                        <div className="w-full max-w-[220px] space-y-2 bg-slate-950 p-4 rounded-xl shadow-xl text-left border-b-4 border-primary">
                            <div className="flex justify-between text-slate-300 font-bold text-[9px] uppercase tracking-widest">
                                <span>Montant Dû</span>
                                <span>{parseFloat(payment.totalAmount?.toString() || "0").toFixed(2)} MAD</span>
                            </div>
                            <div className="flex justify-between text-white font-black text-sm tracking-tighter">
                                <span>Total Payé</span>
                                <span className="text-primary">{amountPaid.toFixed(2)} MAD</span>
                            </div>
                            <Separator className="bg-slate-700 h-0.5" />
                            <div className="flex justify-between text-slate-300 font-bold text-[9px] uppercase tracking-widest pt-1">
                                <span>Reste à régler</span>
                                <span className={cn("font-black text-[11px]", remaining > 0.01 ? "text-red-400" : "text-green-400")}>{remaining.toFixed(2)} MAD</span>
                            </div>
                        </div>
                    </div>

                    <div className="pt-16 pb-6 flex flex-col items-center mt-auto bg-white">
                        <div className="text-center space-y-6 w-full flex flex-col items-center">
                            <p className="text-[11px] font-black uppercase tracking-[0.4em] text-slate-700 italic">Cachet du Club & Signature</p>
                            <div className="w-40 border-b-2 border-slate-400"></div>
                        </div>
                    </div>
                </div>

                <footer className="p-4 bg-slate-950 text-white flex justify-between items-center mt-0 shrink-0 border-t border-primary">
                    <div className="text-[7px] opacity-70 font-black uppercase tracking-widest text-left">
                        <p>© {new Date().getFullYear()} {clubInfo?.clubName || "Club Sportif"} - Team Assistant Pro</p>
                    </div>
                    <div className="text-[8px] font-black uppercase tracking-[0.1em] text-primary italic border-b border-primary mb-1 w-fit ml-auto pb-0.5">Document Officiel</div>
                </footer>
            </div>
        </div>
      </div>
    </div>
  );
}