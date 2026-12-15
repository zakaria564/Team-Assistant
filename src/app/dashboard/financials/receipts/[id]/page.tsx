
"use client";

import React, { useState, useEffect, use, useRef } from "react";
import { useRouter } from "next/navigation";
import { doc, getDoc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { useAuthState } from "react-firebase-hooks/auth";
import { Button } from "@/components/ui/button";
import { Loader2, ArrowLeft, Download, ShieldCheck, Printer, FileDown, Trophy, User, Wallet, CheckCircle2, DollarSign, Trash2, AlertTriangle, XCircle, FileX } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import jspdf from "jspdf";
import html2canvas from "html2canvas";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { formatCurrencyToWords } from "@/lib/numbers-to-words";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default function ReceiptPrintPage(props: PageProps) {
    const params = use(props.params);
    const searchParams = use(props.searchParams);
    const combinedId = params.id;
    const [opType, opId] = combinedId.split('-');
    
    const router = useRouter();
    const [user] = useAuthState(auth);
    const { toast } = useToast();
    
    const [operation, setOperation] = useState<any>(null);
    const [clubInfo, setClubInfo] = useState<any>(null);
    const [beneficiary, setBeneficiary] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [generating, setGenerating] = useState(false);
    
    // Delete states
    const [showDeleteDialog, setShowDeleteDialog] = useState(false);
    const [deleteReason, setDeleteReason] = useState("");
    const [isDeleting, setIsDeleting] = useState(false);
    
    const printRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!user || !combinedId) return;

        const fetchData = async () => {
            setLoading(true);
            try {
                const clubSnap = await getDoc(doc(db, "clubs", user.uid));
                if (clubSnap.exists()) setClubInfo(clubSnap.data());

                const collectionName = opType === 'ADV' ? 'advances' : opType === 'PRI' ? 'bonuses' : 'payments';
                const opSnap = await getDoc(doc(db, collectionName, opId));
                if (opSnap.exists()) {
                    const data = opSnap.data();
                    setOperation(data);

                    const bId = data.beneficiaryId || data.playerId || (data.beneficiaryIds ? data.beneficiaryIds[0] : null);
                    const bType = data.beneficiaryType || (opType === 'PAY' ? 'player' : 'coach');
                    
                    if (bId) {
                        const bSnap = await getDoc(doc(db, bType === 'player' ? 'players' : 'coaches', bId));
                        if (bSnap.exists()) setBeneficiary({ ...bSnap.data(), typeLabel: bType === 'player' ? 'ATHLÈTE' : 'STAFF TECHNIQUE' });
                    }
                } else {
                    router.push('/dashboard/financials/receipts');
                }
            } catch (e) {
                console.error(e);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [user, combinedId, opId, opType, router]);

    const handleDownload = async () => {
        if (!printRef.current) return;
        setGenerating(true);
        try {
            const canvas = await html2canvas(printRef.current, {
                scale: 3,
                useCORS: true,
                backgroundColor: "#ffffff",
                logging: false,
            });

            const imgData = canvas.toDataURL('image/png', 1.0);
            const pdf = new jspdf('p', 'pt', 'a4');
            const imgWidth = pdf.internal.pageSize.getWidth();
            const imgHeight = (canvas.height * imgWidth) / canvas.width;

            pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
            pdf.save(`reçu_${operation.reference || combinedId}.pdf`);
            toast({ title: "Reçu généré" });
        } catch (error) {
            toast({ variant: "destructive", title: "Erreur PDF" });
        } finally {
            setGenerating(false);
        }
    };

    const handleDelete = async () => {
        if (!user || !deleteReason.trim()) return;
        setIsDeleting(true);
        try {
            const collectionName = opType === 'ADV' ? 'advances' : opType === 'PRI' ? 'bonuses' : 'payments';
            const docRef = doc(db, collectionName, opId);
            
            await updateDoc(docRef, {
                receiptMetadata: {
                    isDeleted: true,
                    deletedAt: serverTimestamp(),
                    deletedBy: user.uid,
                    deletedByName: user.displayName || "Admin",
                    reason: deleteReason
                },
                updatedAt: serverTimestamp()
            });

            toast({ title: "Reçu invalidé" });
            router.push('/dashboard/financials/receipts');
        } catch (e) {
            console.error(e);
            toast({ variant: "destructive", title: "Erreur technique" });
        } finally {
            setIsDeleting(false);
        }
    };

    if (loading) return <div className="flex justify-center py-40"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;
    if (!operation || !clubInfo) return null;

    const isDeleted = operation.receiptMetadata?.isDeleted === true;
    const amount = operation.amount || operation.totalAmount || 0;
    const amountInWords = formatCurrencyToWords(amount);
    const dateStr = format(operation.date?.toDate() || operation.createdAt?.toDate() || new Date(), 'dd MMMM yyyy', { locale: fr });
    const clubInitial = clubInfo.clubName?.charAt(0) || 'C';

    const ReceiptHeader = () => (
        <header className="flex justify-between items-start mb-12 border-b-4 border-[#0B1220] pb-8 relative">
            <div className="flex items-center gap-6">
                <div className="h-24 w-24 bg-white border-2 border-slate-200 rounded-2xl p-2 flex items-center justify-center overflow-hidden shadow-sm">
                    {clubInfo.logoUrl ? <img src={clubInfo.logoUrl} className="h-full w-full object-contain" alt="Logo" /> : <div className="text-4xl font-black">{clubInitial}</div>}
                </div>
                <div className="space-y-1">
                    <h1 className="text-2xl font-black uppercase italic tracking-tighter leading-none">{clubInfo.clubName || "VOTRE CLUB"}</h1>
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{clubInfo.address || "Adresse officielle"}</p>
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{clubInfo.city || ""} {clubInfo.clubPhone || ""}</p>
                </div>
            </div>
            <div className="text-right flex items-center gap-6">
                <div className="space-y-1">
                    <h2 className="text-4xl font-black uppercase italic tracking-tighter text-slate-200">REÇU</h2>
                    <Badge className={cn(
                        "font-black uppercase text-[10px] px-4 py-1 h-auto rounded-lg shadow-sm",
                        isDeleted ? "bg-red-600 text-white" : "bg-primary text-black"
                    )}>
                        {isDeleted ? "DOCUMENT ANNULÉ" : "DOC OFFICIEL"}
                    </Badge>
                </div>
                {clubInfo.secondaryLogoUrl && (
                    <div className="h-20 w-20 bg-white border border-slate-100 rounded-xl p-2 flex items-center justify-center overflow-hidden">
                        <img src={clubInfo.secondaryLogoUrl} className="h-full w-full object-contain" alt="Logo Secondary" />
                    </div>
                )}
            </div>
        </header>
    );

    const SignatureZone = ({ title, imgUrl }: { title: string, imgUrl?: string }) => (
        <div className="flex-1 flex flex-col items-center text-center space-y-4">
            <p className="text-[10px] font-black uppercase text-slate-400 tracking-[0.2em]">{title}</p>
            <div className="h-24 w-full flex items-center justify-center relative">
                {imgUrl ? (
                    <img src={imgUrl} className="max-h-full max-w-full object-contain mix-blend-multiply opacity-90" alt={title} />
                ) : (
                    <div className="w-3/4 border-b border-dotted border-slate-300 h-1" />
                )}
            </div>
        </div>
    );

    return (
        <div className="space-y-6 md:space-y-10 animate-in fade-in duration-500 pb-20">
            {isDeleted && (
                <div className="bg-red-600 text-white p-4 md:p-6 rounded-2xl md:rounded-[32px] flex items-center justify-between gap-6 shadow-2xl animate-pulse">
                    <div className="flex items-center gap-4">
                        <FileX className="h-8 w-8 md:h-10 md:w-10 shrink-0" />
                        <div>
                            <p className="text-base md:text-xl font-black uppercase italic tracking-tight leading-none">Ce document a été invalidé</p>
                            <p className="text-[10px] md:text-xs font-bold opacity-80 uppercase tracking-widest mt-1">Motif : {operation.receiptMetadata?.reason}</p>
                        </div>
                    </div>
                    <Badge className="bg-white text-red-600 font-black h-8 px-6 text-xs uppercase">ARCHIVÉ</Badge>
                </div>
            )}

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <Button variant="ghost" onClick={() => router.back()} className="w-full sm:w-auto rounded-xl h-12 gap-3 font-black uppercase text-[10px] bg-secondary"><ArrowLeft className="h-5 w-5" /> Retour</Button>
                <div className="flex flex-wrap gap-3 w-full sm:w-auto">
                    {!isDeleted && (
                        <Button variant="outline" onClick={() => setShowDeleteDialog(true)} className="flex-1 sm:flex-none h-12 px-6 rounded-xl font-black uppercase text-[10px] text-red-600 border-red-500/20 hover:bg-red-500/5"><Trash2 className="h-5 w-5 mr-2" /> Invalider</Button>
                    )}
                    <Button variant="outline" onClick={() => window.print()} className="flex-1 sm:flex-none h-12 px-6 rounded-xl font-black uppercase text-[10px] tracking-widest"><Printer className="h-5 w-5 mr-2" /> Imprimer</Button>
                    <Button onClick={handleDownload} disabled={generating || isDeleted} className="flex-1 sm:flex-none h-12 px-8 bg-primary text-black rounded-xl font-black uppercase text-[10px] tracking-widest shadow-xl">
                        {generating ? <Loader2 className="h-5 w-5 animate-spin" /> : <FileDown className="h-5 w-5 mr-2" />} PDF
                    </Button>
                </div>
            </div>

            <div className="w-full flex justify-center bg-muted/30 p-4 md:p-10 rounded-3xl md:rounded-[48px] overflow-x-auto scrollbar-thin">
                <div 
                    ref={printRef}
                    id="receipt-print"
                    className={cn(
                        "bg-white text-[#0B1220] shadow-2xl flex flex-col shrink-0 p-8 md:p-16 font-sans relative overflow-hidden",
                        isDeleted && "grayscale opacity-80"
                    )}
                    style={{ width: '595pt', height: '842pt', minWidth: '595pt' }}
                >
                    {isDeleted && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-50">
                            <div className="rotate-[-45deg] border-[10pt] border-red-600/20 px-20 py-10 rounded-[40pt]">
                                <span className="text-[120pt] font-black text-red-600/10 uppercase tracking-widest">ANNULÉ</span>
                            </div>
                        </div>
                    )}

                    <ReceiptHeader />

                    <main className="flex-grow space-y-12">
                        <div className="flex justify-between items-end border-b-2 border-slate-100 pb-4">
                            <div className="space-y-1">
                                <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest leading-none">Référence du document</p>
                                <p className="text-2xl font-black italic tracking-tighter text-primary">{operation.reference || "REF-TEMP"}</p>
                            </div>
                            <div className="text-right space-y-1">
                                <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest leading-none">Date d'émission</p>
                                <p className="text-sm font-black uppercase italic">{dateStr}</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-12 gap-10">
                            <div className="col-span-7 space-y-10">
                                <div className="space-y-4">
                                    <h3 className="text-[10px] font-black uppercase text-primary flex items-center gap-2 tracking-[0.2em] italic">
                                        {opType === 'ADV' ? <Wallet className="h-4 w-4" /> : opType === 'PRI' ? <Trophy className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                                        Nature du justificatif
                                    </h3>
                                    <div className="p-6 bg-slate-50 rounded-[32px] border border-slate-100 space-y-4 shadow-inner">
                                        <h4 className="text-2xl font-black uppercase italic tracking-tighter leading-tight">
                                            {opType === 'ADV' ? "Reçu d'Avance Exceptionnelle" : opType === 'PRI' ? "Attestation de Prime" : "Quittance de Paiement"}
                                        </h4>
                                        <p className="text-sm font-bold text-slate-600 leading-relaxed italic line-clamp-2">« {operation.description || operation.reason || "Opération enregistrée dans le cadre de l'activité du club."} »</p>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <h3 className="text-[10px] font-black uppercase text-slate-400 flex items-center gap-2 tracking-[0.2em] italic"><User className="h-4 w-4" /> Bénéficiaire du règlement</h3>
                                    <div className="flex items-center gap-6 p-4 bg-white border-2 border-slate-50 rounded-2xl">
                                        <div className="h-14 w-14 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 border border-slate-200 overflow-hidden">
                                            {beneficiary?.photoUrl ? <img src={beneficiary.photoUrl} className="h-full w-full object-cover" /> : <User className="h-6 w-6 text-slate-300" />}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xl font-black uppercase tracking-tight italic truncate">{beneficiary?.firstName} {beneficiary?.name}</p>
                                            <p className="text-[10px] font-black text-primary uppercase tracking-widest">{beneficiary?.typeLabel || '---'} • {beneficiary?.category || beneficiary?.specialty || '---'}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="col-span-5 space-y-8">
                                <div className="bg-[#0B1220] text-white p-8 rounded-[40px] shadow-2xl space-y-6 relative overflow-hidden">
                                    <div className="absolute top-0 right-0 p-4 opacity-5"><DollarSign className="h-20 w-20 text-primary" /></div>
                                    <div className="space-y-1">
                                        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-primary">Montant Total</p>
                                        <h3 className="text-5xl font-black italic tracking-tighter">{amount} DH</h3>
                                    </div>
                                    <div className="space-y-2 border-t border-white/10 pt-4">
                                        <p className="text-[8px] font-black uppercase text-slate-500 tracking-[0.3em]">Mode de règlement</p>
                                        <Badge className="bg-primary/20 text-primary border-none font-black text-[10px] px-3 py-1 uppercase">{operation.method || "Espèces"}</Badge>
                                    </div>
                                </div>

                                <div className="p-6 bg-slate-50 border border-slate-100 rounded-[32px] space-y-2">
                                    <p className="text-[8px] font-black uppercase text-slate-400 tracking-[0.2em]">Montant en toutes lettres</p>
                                    <p className="text-xs font-black uppercase leading-relaxed text-slate-700">{amountInWords}</p>
                                </div>
                            </div>
                        </div>
                    </main>

                    <footer className="mt-auto space-y-12">
                        <div className="grid grid-cols-3 gap-8 pt-10 border-t-2 border-slate-100">
                            <SignatureZone title="Signature Bénéficiaire" />
                            <SignatureZone title="Visa Direction" imgUrl={clubInfo.presidentSignatureUrl} />
                            <div className="flex-1 flex flex-col items-center text-center space-y-4">
                                <p className="text-[10px] font-black uppercase text-slate-400 tracking-[0.2em]">Cachet Officiel</p>
                                <div className="h-24 w-24 rounded-full flex items-center justify-center border-2 border-dashed border-slate-200">
                                    {clubInfo.officialStampUrl ? <img src={clubInfo.officialStampUrl} className="max-h-full max-w-full object-contain rotate-[-12deg]" /> : <div className="h-1 w-12 bg-slate-100" />}
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-between items-center pt-8 opacity-40 grayscale">
                            <div className="flex items-center gap-3">
                                <ShieldCheck className="h-5 w-5 text-primary" />
                                <span className="text-[8px] font-black uppercase tracking-[0.3em]">Authentification Digitale Team Assistant Pro</span>
                            </div>
                            <p className="text-[8px] font-black uppercase tracking-[0.2em]">{clubInfo.footerText || "Document certifié par le système de gestion Team Assistant"}</p>
                        </div>
                    </footer>
                </div>
            </div>

            {/* DELETE DIALOG */}
            <AlertDialog open={showDeleteDialog} onOpenChange={(o) => { if(!o) { setShowDeleteDialog(false); setDeleteReason(""); } }}>
                <AlertDialogContent className="rounded-[40px] border-none shadow-2xl p-0 bg-card overflow-hidden max-w-lg">
                    <div className="bg-red-600 p-8 text-white">
                        <AlertDialogHeader>
                            <div className="flex items-center gap-4 mb-4">
                                <XCircle className="h-10 w-10 text-white/50" />
                                <AlertDialogTitle className="text-2xl font-black uppercase italic tracking-tighter text-white">Invalider ce document ?</AlertDialogTitle>
                            </div>
                            <AlertDialogDescription className="text-red-100 font-bold">
                                Cette action annulera officiellement le reçu <span className="font-black underline">{operation.reference}</span> dans votre comptabilité.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                    </div>
                    <div className="p-8 space-y-6">
                        <div className="space-y-3">
                            <Label className="text-[10px] font-black uppercase text-slate-500">Motif de l'annulation (Requis)</Label>
                            <Textarea 
                                placeholder="Indiquez la raison de la suppression pour l'audit..."
                                className="min-h-[100px] rounded-2xl bg-muted/20 border-border"
                                value={deleteReason}
                                onChange={(e) => setDeleteReason(e.target.value)}
                            />
                        </div>
                        <div className="flex gap-4">
                            <AlertDialogCancel className="flex-1 h-14 rounded-2xl font-black uppercase text-[10px]">Annuler</AlertDialogCancel>
                            <AlertDialogAction 
                                onClick={(e) => { e.preventDefault(); handleDelete(); }}
                                disabled={isDeleting || !deleteReason.trim()}
                                className="flex-[2] h-14 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-black uppercase text-[10px] shadow-xl"
                            >
                                {isDeleting ? <Loader2 className="h-5 w-5 animate-spin" /> : "Confirmer l'annulation"}
                            </AlertDialogAction>
                        </div>
                    </div>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
