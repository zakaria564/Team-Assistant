
"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { 
    FileText, 
    Search, 
    ArrowLeft, 
    Loader2, 
    Calendar,
    ChevronRight,
    Filter,
    Download,
    Printer,
    User,
    CheckCircle2,
    DollarSign,
    RefreshCcw,
    Database,
    ShieldCheck,
    Trash2,
    History,
    AlertTriangle,
    MoreHorizontal,
    XCircle,
    FileX,
    CheckSquare,
    Square,
    X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, onSnapshot, orderBy, limit, doc, updateDoc, serverTimestamp, writeBatch } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { useRouter } from "next/navigation";
import { formatAppDate, cn } from "@/lib/utils";
import Link from "next/link";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
    DropdownMenu, 
    DropdownMenuTrigger, 
    DropdownMenuContent, 
    DropdownMenuItem, 
    DropdownMenuLabel, 
    DropdownMenuSeparator 
} from "@/components/ui/dropdown-menu";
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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";

export default function ReceiptsCenterPage() {
    const [user] = useAuthState(auth);
    const router = useRouter();
    const { toast } = useToast();
    const [operations, setOperations] = useState<any[]>([]);
    const [playersMap, setPlayersMap] = useState<Record<string, string>>({});
    const [coachesMap, setCoachesMap] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [typeFilter, setTypeFilter] = useState("all");
    const [activeTab, setActiveTab] = useState("active");
    
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [opToDelete, setOpToDelete] = useState<any>(null);
    const [isBulkDeleting, setIsBulkDeleting] = useState(false);
    const [deleteReason, setDeleteReason] = useState("");
    const [isDeleting, setIsDeleting] = useState(false);

    const sortOps = (list: any[]) => {
        return list.sort((a: any, b: any) => {
            const dateA = a.date?.seconds || a.createdAt?.seconds || 0;
            const dateB = b.date?.seconds || b.createdAt?.seconds || 0;
            return dateB - dateA;
        });
    };

    const fetchData = useCallback(() => {
        if (!user) return;
        setLoading(true);

        const unsubPlayers = onSnapshot(query(collection(db, "players"), where("userId", "==", user.uid)), (snap) => {
            const map: Record<string, string> = {};
            snap.docs.forEach(d => map[d.id] = `${d.data().firstName} ${d.data().name}`);
            setPlayersMap(map);
        });

        const unsubCoaches = onSnapshot(query(collection(db, "coaches"), where("userId", "==", user.uid)), (snap) => {
            const map: Record<string, string> = {};
            snap.docs.forEach(d => map[d.id] = d.data().name);
            setCoachesMap(map);
        });

        const unsubAdvances = onSnapshot(
            query(collection(db, "advances"), where("userId", "==", user.uid)),
            (snap) => {
                const data = snap.docs.map(d => ({ id: d.id, opType: 'ADV', ...d.data() }));
                setOperations(prev => sortOps([...prev.filter(o => o.opType !== 'ADV'), ...data]));
            }
        );

        const unsubBonuses = onSnapshot(
            query(collection(db, "bonuses"), where("userId", "==", user.uid)),
            (snap) => {
                const data = snap.docs.map(d => ({ id: d.id, opType: 'PRI', ...d.data() }));
                setOperations(prev => sortOps([...prev.filter(o => o.opType !== 'PRI'), ...data]));
            }
        );

        const unsubPayments = onSnapshot(
            query(collection(db, "payments"), where("userId", "==", user.uid)),
            (snap) => {
                const data = snap.docs.map(d => ({ id: d.id, opType: 'PAY', ...d.data() }));
                setOperations(prev => sortOps([...prev.filter(o => o.opType !== 'PAY'), ...data]));
                setLoading(false);
            }
        );

        return () => { 
            unsubPlayers(); unsubCoaches(); unsubAdvances(); unsubBonuses(); unsubPayments(); 
        };
    }, [user]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const filteredOperations = useMemo(() => {
        return operations.map(op => {
            let resolvedName = op.beneficiaryName;
            if (!resolvedName) {
                if (op.playerId) resolvedName = playersMap[op.playerId];
                else if (op.coachId) resolvedName = coachesMap[op.coachId];
            }
            return { ...op, resolvedBeneficiaryName: resolvedName || "Bénéficiaire Inconnu" };
        }).filter(op => {
            const isDeleted = op.receiptMetadata?.isDeleted === true;
            const shouldShow = activeTab === "active" ? !isDeleted : isDeleted;
            if (!shouldShow) return false;
            const matchesSearch = op.reference?.toLowerCase().includes(searchTerm.toLowerCase()) || op.resolvedBeneficiaryName?.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesType = typeFilter === "all" || op.opType === typeFilter;
            return matchesSearch && matchesType;
        });
    }, [operations, searchTerm, typeFilter, activeTab, playersMap, coachesMap]);

    const handleDeleteReceipt = async () => {
        if (!user || (!opToDelete && selectedIds.size === 0) || !deleteReason.trim()) return;
        setIsDeleting(true);
        try {
            const batch = writeBatch(db);
            const targets = opToDelete ? [opToDelete] : operations.filter(op => selectedIds.has(`${op.opType}-${op.id}`));
            for (const target of targets) {
                const col = target.opType === 'ADV' ? 'advances' : target.opType === 'PRI' ? 'bonuses' : 'payments';
                batch.update(doc(db, col, target.id), { receiptMetadata: { isDeleted: true, deletedAt: serverTimestamp(), deletedBy: user.uid, deletedByName: user.displayName || "Admin", reason: deleteReason }, updatedAt: serverTimestamp() });
            }
            await batch.commit();
            toast({ title: "Document(s) invalidé(s)" });
            setOpToDelete(null); setIsBulkDeleting(false); setDeleteReason(""); setSelectedIds(new Set());
        } catch (e) { toast({ variant: "destructive", title: "Erreur" }); } finally { setIsDeleting(false); }
    };

    if (loading) return <div className="flex justify-center py-40"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;

    return (
        <div className="space-y-6 md:space-y-10 animate-in fade-in duration-500 pb-20">
            {selectedIds.size > 0 && activeTab === 'active' && (
                <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] w-full max-w-lg px-4">
                    <div className="bg-[#0B1220] rounded-2xl p-4 shadow-2xl flex items-center justify-between gap-4 border border-primary/30">
                        <span className="text-white font-black text-xs uppercase px-4">{selectedIds.size} SÉLECTIONNÉS</span>
                        <div className="flex gap-2">
                            <Button variant="ghost" onClick={() => setSelectedIds(new Set())} className="text-white text-[10px] uppercase font-black">Annuler</Button>
                            <Button onClick={() => setIsBulkDeleting(true)} className="bg-red-600 text-white text-[10px] uppercase font-black px-6 h-10 rounded-xl">Invalider</Button>
                        </div>
                    </div>
                </div>
            )}

            <div className="flex items-center gap-6">
                <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-2xl bg-secondary h-12 w-12"><ArrowLeft className="h-6 w-6" /></Button>
                <div>
                    <h1 className="text-3xl md:text-5xl font-black uppercase italic tracking-tighter">Centre de Reçus</h1>
                    <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-2">Justificatifs officiels et audit financier</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                <div className="space-y-6">
                    <Card className="rounded-3xl shadow-xl border-none">
                        <CardContent className="p-6 space-y-6">
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-500">Rechercher</Label>
                                <div className="relative">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                    <Input placeholder="Nom, Réf..." className="pl-10 h-11 text-xs" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-500">Filtrer</Label>
                                <Select value={typeFilter} onValueChange={setTypeFilter}>
                                    <SelectTrigger className="h-11 text-xs font-bold"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">TOUS</SelectItem>
                                        <SelectItem value="PAY">PAIEMENTS</SelectItem>
                                        <SelectItem value="ADV">AVANCES</SelectItem>
                                        <SelectItem value="PRI">PRIMES</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="lg:col-span-3 space-y-6">
                    <Tabs value={activeTab} onValueChange={setActiveTab}>
                        <TabsList className="bg-muted h-12 p-1 rounded-xl mb-6">
                            <TabsTrigger value="active" className="rounded-lg text-[10px] font-black uppercase px-6 h-full data-[state=active]:bg-primary data-[state=active]:text-black">ACTIFS</TabsTrigger>
                            <TabsTrigger value="history" className="rounded-lg text-[10px] font-black uppercase px-6 h-full data-[state=active]:bg-red-600 data-[state=active]:text-white">INVALIDÉS</TabsTrigger>
                        </TabsList>
                        <TabsContent value="active" className="space-y-4">
                            {filteredOperations.map(op => (
                                <div key={`${op.opType}-${op.id}`} className={cn("bg-card p-4 md:p-6 rounded-3xl border-2 transition-all flex items-center justify-between gap-4 group", selectedIds.has(`${op.opType}-${op.id}`) ? "border-primary bg-primary/5" : "border-border hover:border-primary/20")}>
                                    <div className="flex items-center gap-4 min-w-0">
                                        <Checkbox checked={selectedIds.has(`${op.opType}-${op.id}`)} onCheckedChange={() => { const s = new Set(selectedIds); if(s.has(`${op.opType}-${op.id}`)) s.delete(`${op.opType}-${op.id}`); else s.add(`${op.opType}-${op.id}`); setSelectedIds(s); }} />
                                        <div className="h-12 w-12 rounded-2xl bg-muted flex items-center justify-center text-primary shrink-0"><FileText className="h-6 w-6" /></div>
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2"><Badge variant="outline" className="font-mono text-[9px] h-5">{op.reference || '---'}</Badge><span className="text-[10px] font-bold text-slate-400">{formatAppDate(op.date || op.createdAt)}</span></div>
                                            <h3 className="text-base font-black uppercase italic truncate">{op.resolvedBeneficiaryName}</h3>
                                            <p className="text-[10px] font-bold text-slate-500 uppercase truncate">{op.description || op.reason}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4 shrink-0">
                                        <div className="text-right hidden sm:block"><p className="text-[8px] font-black uppercase text-slate-400">Montant</p><p className="text-lg font-black italic">{op.amount || op.totalAmount} DH</p></div>
                                        <div className="flex gap-2">
                                            <Button asChild variant="outline" size="icon" className="h-10 w-10 rounded-xl bg-primary text-black"><Link href={`/dashboard/financials/receipts/${op.opType}-${op.id}`}><Download className="h-4 w-4" /></Link></Button>
                                            <Button variant="ghost" size="icon" onClick={() => setOpToDelete(op)} className="h-10 w-10 rounded-xl text-red-500"><Trash2 className="h-4 w-4" /></Button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </TabsContent>
                        <TabsContent value="history" className="space-y-4">
                            {filteredOperations.map(op => (
                                <div key={op.id} className="bg-red-50/10 border-2 border-red-500/10 rounded-3xl p-4 flex items-center justify-between opacity-70 grayscale">
                                    <div className="flex items-center gap-4">
                                        <FileX className="h-10 w-10 text-red-500" />
                                        <div>
                                            <h3 className="text-base font-black uppercase">{op.resolvedBeneficiaryName}</h3>
                                            <p className="text-[10px] font-bold text-red-600">Annulé : {op.receiptMetadata?.reason}</p>
                                        </div>
                                    </div>
                                    <div className="text-right"><p className="text-lg font-black italic">{op.amount || op.totalAmount} DH</p><p className="text-[8px] font-bold">{formatAppDate(op.receiptMetadata?.deletedAt)}</p></div>
                                </div>
                            ))}
                        </TabsContent>
                    </Tabs>
                </div>
            </div>

            <AlertDialog open={!!opToDelete || isBulkDeleting} onOpenChange={o => { if(!o) { setOpToDelete(null); setIsBulkDeleting(false); setDeleteReason(""); } }}>
                <AlertDialogContent className="rounded-[32px] p-0 overflow-hidden bg-card border-none shadow-2xl max-w-lg">
                    <div className="bg-red-600 p-6 text-white"><AlertDialogHeader><AlertDialogTitle className="text-xl font-black uppercase italic">Invalider Reçu(s)</AlertDialogTitle><AlertDialogDescription className="text-red-100 font-bold">Cette action est irréversible dans la comptabilité officielle.</AlertDialogDescription></AlertDialogHeader></div>
                    <div className="p-8 space-y-6">
                        <div className="space-y-3"><Label className="text-[10px] font-black uppercase">Motif obligatoire</Label><Textarea placeholder="Indiquez la raison..." value={deleteReason} onChange={e => setDeleteReason(e.target.value)} /></div>
                        <div className="flex gap-3"><AlertDialogCancel className="flex-1 h-12 rounded-xl">Garder</AlertDialogCancel><AlertDialogAction onClick={handleDeleteReceipt} disabled={isDeleting || !deleteReason.trim()} className="flex-1 h-12 rounded-xl bg-red-600 text-white font-black uppercase">Confirmer</AlertDialogAction></div>
                    </div>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
