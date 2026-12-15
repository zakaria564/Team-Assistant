"use client";

import React, { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, ArrowLeft, FileText, Calendar, CreditCard, ShieldCheck } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { useAuthState } from "react-firebase-hooks/auth";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default function PaymentDetailPage(props: PageProps) {
  const params = use(props.params);
  const searchParams = use(props.searchParams);
  const paymentId = params.id;
  
  const router = useRouter();
  const [user, loadingUser] = useAuthState(auth);
  const [payment, setPayment] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!paymentId || loadingUser) return;
    const fetchPayment = async () => {
      setLoading(true);
      try {
        const snap = await getDoc(doc(db, "payments", paymentId));
        if (snap.exists()) {
          const data = snap.data();
          const pSnap = await getDoc(doc(db, "players", data.playerId));
          const pData = pSnap.exists() ? pSnap.data() : null;
          setPayment({ 
            id: snap.id, 
            ...data, 
            playerName: pData ? `${pData.firstName} ${pData.name}`.trim() : "Inconnu" 
          });
        } else router.push('/dashboard/payments');
      } catch (e) { 
        console.error(e); 
      } finally { 
        setLoading(false); 
      }
    };
    fetchPayment();
  }, [paymentId, router, loadingUser]);

  if (loading || loadingUser) return <div className="flex justify-center items-center h-full py-40"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;
  if (!payment) return null;

  const totalPaid = payment.transactions?.reduce((sum: number, t: any) => sum + (t.amount || 0), 0) || 0;
  const remaining = payment.totalAmount - totalPaid;

  return (
    <div className="space-y-6 md:space-y-10 animate-in fade-in duration-500 max-w-6xl mx-auto pb-10">
      <div className="flex items-center gap-3 md:gap-6">
        <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-xl md:rounded-2xl bg-card border border-border h-10 w-10 md:h-12 md:w-12 hover:bg-muted text-foreground shrink-0 shadow-sm">
          <ArrowLeft className="h-5 w-5 md:h-6 md:w-6" />
        </Button>
        <div className="min-w-0">
          <h1 className="text-xl md:text-4xl font-black uppercase tracking-tight italic text-foreground leading-none truncate pr-2">Détails Règlement</h1>
          <div className="flex items-center gap-2 mt-1 md:mt-2 text-[8px] md:text-[10px] font-black uppercase tracking-widest text-muted-foreground">
              <div className="h-1.5 w-1.5 rounded-full bg-primary" />
              <span>Audit financier certifié</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-10">
        <div className="lg:col-span-2 space-y-6">
          <Card className="bg-card border-none shadow-2xl rounded-3xl md:rounded-[40px] overflow-hidden">
            <CardHeader className="p-6 md:p-8 border-b border-border">
              <CardTitle className="flex items-center gap-3 text-foreground text-base md:text-xl uppercase italic tracking-widest"><FileText className="h-5 w-5 md:h-6 md:w-6 text-primary" /> {payment.description}</CardTitle>
              <CardDescription className="text-muted-foreground font-bold uppercase text-[9px] md:text-[10px] tracking-widest mt-1">Joueur : {payment.playerName}</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table className="min-w-[400px] border-none shadow-none bg-transparent">
                  <TableHeader className="bg-muted/30">
                    <TableRow className="border-none hover:bg-transparent">
                      <TableHead className="pl-6 md:pl-8 text-muted-foreground font-black uppercase tracking-widest text-[10px]">DATE</TableHead>
                      <TableHead className="text-muted-foreground font-black uppercase tracking-widest text-[10px]">MÉTHODE</TableHead>
                      <TableHead className="text-right pr-6 md:pr-8 text-muted-foreground font-black uppercase tracking-widest text-[10px]">MONTANT</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payment.transactions?.map((t: any, i: number) => (
                    <TableRow key={i} className="h-14 md:h-16 border-border/50 hover:bg-muted/30 transition-colors">
                        <TableCell className="pl-6 md:pl-8 text-xs font-bold text-foreground">{t.date?.seconds ? format(new Date(t.date.seconds * 1000), "dd/MM/yyyy") : 'N/A'}</TableCell>
                        <TableCell className="text-[10px] md:text-xs font-black uppercase text-muted-foreground">{t.method}</TableCell>
                        <TableCell className="text-right pr-6 md:pr-8 font-black text-sm md:text-base text-primary italic">{t.amount.toFixed(2)} DH</TableCell>
                    </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="bg-card border-none shadow-2xl rounded-3xl md:rounded-[40px] p-8 space-y-8">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-primary flex items-center gap-3"><ShieldCheck className="h-5 w-5" /> Bilan Dossier</h3>
            <div className="space-y-6">
              <div className="flex justify-between items-end border-b border-border pb-3">
                <span className="text-[8px] font-bold text-muted-foreground uppercase">Total Fixé</span>
                <span className="text-lg md:text-xl font-black text-foreground italic">{payment.totalAmount.toFixed(2)} DH</span>
              </div>
              <div className="flex justify-between items-end border-b border-border pb-3">
                <span className="text-[8px] font-bold text-muted-foreground uppercase">Total Perçu</span>
                <span className="text-lg md:text-xl font-black text-emerald-500 italic">{totalPaid.toFixed(2)} DH</span>
              </div>
              <div className="flex justify-between items-end">
                <span className="text-[8px] font-bold text-muted-foreground uppercase">Reste à payer</span>
                <span className={cn("text-2xl md:text-3xl font-black italic tabular-nums", remaining > 0.01 ? "text-red-500" : "text-emerald-500")}>
                    {remaining.toFixed(2)} DH
                </span>
              </div>
              <Badge className={cn("w-full justify-center text-[10px] md:text-xs font-black uppercase h-10 md:h-12 border-none tracking-widest", payment.status === 'Payé' ? 'bg-emerald-500 text-white' : 'bg-orange-500 text-white')}>
                STATUT : {payment.status.toUpperCase()}
              </Badge>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}