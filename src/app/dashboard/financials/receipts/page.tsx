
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
    
    // Selection state
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    
    // Deletion states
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

        // Fetch players to resolve names for payments
        const unsubPlayers = onSnapshot(query(collection(db, "players"), where("userId", "==", user.uid)), (snap) => {
            const map: Record<string, string> = {};
            snap.docs.forEach(d => map[d.id] = `${d.data().firstName} ${d.data().name}`);
            setPlayersMap(map);
        });

        // Fetch coaches to resolve names
        const unsubCoaches = onSnapshot(query(collection(db, "coaches"), where("userId", "==", user.uid)), (snap) => {
            const map: Record<string, string> = {};
            snap.docs.forEach(d => map[d.id] = d.data().name);
            setCoachesMap(map);
        });

        const unsubAdvances = onSnapshot(
            query(collection(db, "advances"), where("userId", "==", user.uid)),
            (snap) => {
                const data = snap.docs.map(d => ({ id: d.id, opType: 'ADV', ...d.data() }));
                setOperations(prev => {
                    const filtered = [...prev.filter(o => o.opType !== 'ADV'), ...data];
                    return sortOps(filtered);
                });
            }
        );

        const unsubBonuses = onSnapshot(
            query(collection(db, "bonuses"), where("userId", "==", user.uid)),
            (snap) => {
                const data = snap.docs.map(d => ({ id: d.id, opType: 'PRI', ...d.data() }));
                setOperations(prev => {
                    const filtered = [...prev.filter(o => o.opType !== 'PRI'), ...data];
                    return sortOps(filtered);
                });
            }
        );

        const unsubPayments = onSnapshot(
            query(collection(db, "payments"), where("userId", "==", user.uid)),
            (snap) => {
                const data = snap.docs.map(d => ({ id: d.id, opType: 'PAY', ...d.data() }));
                setOperations(prev => {
                    const filtered = [...prev.filter(o => o.opType !== 'PAY'), ...data];
                    const sorted = sortOps(filtered);
                    setLoading(false);
                    return sorted;
                });
            }
        );

        return () => { 
            unsubPlayers(); 
            unsubCoaches();
            unsubAdvances(); 
            unsubBonuses(); 
            unsubPayments(); 
        };
    }, [user]);

    useEffect(() => {
        const unsub = fetchData();
        return () => { if (unsub) unsub(); };
    }, [fetchData]);

    const filteredOperations = useMemo(() => {
        return operations.map(op => {
            // Resolve name if missing (mostly for PAY operations)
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

            const matchesSearch = 
                op.reference?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                op.resolvedBeneficiaryName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                op.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                op.reason?.toLowerCase().includes(searchTerm.toLowerCase());
            
            const matchesType = typeFilter === "all" || op.opType === typeFilter;
            
            return matchesSearch && matchesType;
        });
    }, [operations, searchTerm, typeFilter, activeTab, playersMap, coachesMap]);

    // Selection Handlers
    const toggleSelect = (id: string) => {
        const newSet = new Set(selectedIds);
        if (newSet.has(id)) newSet.delete(id);
        else newSet.add(id);
        setSelectedIds(newSet);
    };

    const selectAllFiltered = () => {
        const newSet = new Set(selectedIds);
        filteredOperations.forEach(op => newSet.add(`${op.opType}-${op.id}`));
        setSelectedIds(newSet);
    };

    const clearSelection = () => {
        setSelectedIds(new Set());
    };

    const handleDeleteReceipt = async () => {
        if (!user || (!opToDelete && selectedIds.size === 0) || !deleteReason.trim()) return;
        setIsDeleting(true);
        
        try {
            const batch = writeBatch(db);
            const adminName = user.displayName || "Admin";
            
            const targets = opToDelete 
                ? [opToDelete] 
                : operations.filter(op => selectedIds.has(`${op.opType}-${op.id}`));

            for (const target of targets) {
                const collectionName = target.opType === 'ADV' ? 'advances' : target.opType === 'PRI' ? 'bonuses' : 'payments';
                const docRef = doc(db, collectionName, target.id);
                
                batch.update(docRef, {
                    receiptMetadata: {
                        isDeleted: true,
                        deletedAt: serverTimestamp(),
                        deletedBy: user.uid,
                        deletedByName: adminName,
                        reason: deleteReason
                    },
                    updatedAt: serverTimestamp()
                });
            }

            await batch.commit();
            toast({ 
                title: targets.length > 1 ? "Reçus invalidés" : "Reçu invalidé", 
                description: `${targets.length} document(s) déplacé(s) dans l'historique.` 
            });
            
            setOpToDelete(null);
            setIsBulkDeleting(false);
            setDeleteReason("");
            clearSelection();
        } catch (e) {
            console.error(e);
            toast({ variant: "destructive", title: "Erreur lors de l'invalidation" });
        } finally {
            setIsDeleting(false);
        }
    };

    if (loading) return (
        <div className="flex flex-col items-center justify-center py-40">
            <Loader2 className="animate-spin h-12 w-12 text-primary mb-4" />
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground">Centre d'Audit des Reçus...</p>
        </div>
    );

    return (
        <div className="space-y-6 md:space-y-10 animate-in fade-in duration-500 pb-20 relative">
            {/* Selection Action Bar (Sticky at bottom) */}
            {selectedIds.size > 0 && activeTab === 'active' && (
                <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] w-full max-w-2xl px-4 animate-in slide-in-from-bottom-10">
                    <div className="bg-[#0B1220] border border-primary/30 rounded-[24px] p-4 shadow-[0_20px_50px_rgba(0,0,0,0.4)] flex items-center justify-between gap-6">
                        <div className="flex items-center gap-4 pl-2">
                            <div className="h-10 w-10 rounded-xl bg-primary text-black flex items-center justify-center font-black">
                                {selectedIds.size}
                            </div>
                            <div className="hidden sm:block">
                                <p className="text-white text-xs font-black uppercase tracking-widest">Éléments sélectionnés</p>
                                <p className="text-primary text-[10px] font-bold uppercase tracking-widest">Gestion groupée active</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button variant="ghost" onClick={clearSelection} className="text-white hover:bg-white/5 h-10 px-4 rounded-xl text-[10px] font-black uppercase">
                                <X className="h-4 w-4 mr-2" /> Annuler
                            </Button>
                            <Button onClick={() => setIsBulkDeleting(true)} className="bg-red-600 hover:bg-red-700 text-white h-11 px-6 rounded-xl text-[10px] font-black uppercase shadow-xl">
                                <Trash2 className="h-4 w-4 mr-2" /> Invalider la sélection
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-center gap-6">
                    <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-2xl bg-secondary border border-border h-10 w-10 md:h-12 md:w-12 hover:bg-muted text-foreground">
                        <ArrowLeft className="h-5 w-5 md:h-6 md:w-6" />
                    </Button>
                    <div>
                        <h1 className="text-3xl md:text-5xl font-black uppercase tracking-tighter italic text-foreground leading-none">Centre de Reçus</h1>
                        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground mt-2">Génération et archivage des justificatifs officiels</p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 md:gap-8">
                <div className="lg:col-span-1 space-y-4 md:space-y-6">
                    <Card className="bg-card border-none shadow-2xl rounded-[32px] md:rounded-[40px] overflow-hidden">
                        <CardHeader className="p-6 md:p-8 border-b border-border bg-muted/10">
                            <CardTitle className="text-xs md:text-sm font-black uppercase italic tracking-widest flex items-center gap-3"><Filter className="h-4 w-4 text-primary" /> Filtres</CardTitle>
                        </CardHeader>
                        <CardContent className="p-6 md:p-8 space-y-6">
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-500">Rechercher</Label>
                                <div className="relative">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                    <Input placeholder="Réf, Nom..." className="pl-10 h-11 bg-background text-xs" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase text-slate-500">Type d'opération</Label>
                                <Select value={typeFilter} onValueChange={setTypeFilter}>
                                    <SelectTrigger className="h-11 bg-background text-xs font-bold"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">TOUT LE REGISTRE</SelectItem>
                                        <SelectItem value="PAY">PAIEMENTS (PAY)</SelectItem>
                                        <SelectItem value="ADV">AVANCES (ADV)</SelectItem>
                                        <SelectItem value="PRI">PRIMES (PRI)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </CardContent>
                    </Card>

                    <div className="p-6 md:p-8 bg-[#0B1220] rounded-[32px] md:rounded-[40px] text-white space-y-4 md:space-y-6 border border-primary/20 shadow-2xl relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:scale-110 transition-transform duration-700 pointer-events-none"><ShieldCheck className="h-32 w-32 text-primary" /></div>
                        <h4 className="text-[10px] font-black uppercase tracking-widest text-primary italic">Certification Pro</h4>
                        <p className="text-xs font-bold text-slate-400 leading-relaxed">Chaque document généré est certifié conforme et inclut les signatures numérisées de votre direction.</p>
                        <Button variant="outline" asChild className="w-full border-white/10 hover:bg-white/5 h-12 rounded-xl text-[10px] font-black uppercase"><Link href="/dashboard/settings?tab=visual">GÉRER LES SIGNATURES</Link></Button>
                    </div>
                </div>

                <div className="lg:col-span-3 space-y-6">
                    <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v); clearSelection(); }} className="w-full">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                            <TabsList className="bg-muted h-12 md:h-14 p-1 rounded-xl md:rounded-2xl border border-border w-full md:w-auto shadow-sm">
                                <TabsTrigger value="active" className="flex-1 md:flex-none rounded-lg md:rounded-xl font-black uppercase text-[8px] md:text-[10px] tracking-widest px-6 md:px-8 h-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">REÇUS ACTIFS</TabsTrigger>
                                <TabsTrigger value="history" className="flex-1 md:flex-none rounded-lg md:rounded-xl font-black uppercase text-[8px] md:text-[10px] tracking-widest px-6 md:px-8 h-full data-[state=active]:bg-red-600 data-[state=active]:text-white">
                                    <History className="h-3.5 w-3.5 mr-2" /> SUPPRESSIONS
                                </TabsTrigger>
                            </TabsList>

                            {activeTab === 'active' && filteredOperations.length > 0 && (
                                <div className="flex items-center gap-3">
                                    <Button variant="ghost" size="sm" onClick={selectAllFiltered} className="text-[9px] font-black uppercase text-primary hover:bg-primary/5 h-8">
                                        Tout Sélectionner
                                    </Button>
                                    <Button variant="ghost" size="sm" onClick={clearSelection} className="text-[9px] font-black uppercase text-muted-foreground h-8">
                                        Vider
                                    </Button>
                                </div>
                            )}
                        </div>

                        <TabsContent value="active" className="space-y-4 outline-none">
                            {filteredOperations.length > 0 ? filteredOperations.map((op) => (
                                <ReceiptCard 
                                    key={`${op.opType}-${op.id}`} 
                                    op={op} 
                                    onDelete={() => setOpToDelete(op)} 
                                    isSelected={selectedIds.has(`${op.opType}-${op.id}`)}
                                    onSelect={() => toggleSelect(`${op.opType}-${op.id}`)}
                                />
                            )) : (
                                <EmptyState icon={FileText} message="Aucun reçu actif trouvé" />
                            )}
                        </TabsContent>

                        <TabsContent value="history" className="space-y-4 outline-none">
                            {filteredOperations.length > 0 ? filteredOperations.map((op) => (
                                <div key={`deleted-${op.id}`} className="bg-red-50/10 dark:bg-red-950/10 border-2 border-red-500/10 rounded-[32px] overflow-hidden group">
                                    <div className="p-4 md:p-6 opacity-60 grayscale flex flex-col md:flex-row md:items-center justify-between gap-6">
                                        <div className="flex items-center gap-6 min-w-0">
                                            <div className="h-12 w-12 rounded-xl bg-red-500/20 flex items-center justify-center text-red-500 shrink-0"><FileX className="h-6 w-6" /></div>
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <Badge variant="outline" className="font-mono text-[9px] border-red-500/20 text-red-500 h-5">{op.reference || "---"}</Badge>
                                                    <span className="text-[10px] font-bold text-slate-400 uppercase">{formatAppDate(op.date || op.createdAt)}</span>
                                                </div>
                                                <h3 className="text-base md:text-lg font-black uppercase italic tracking-tight truncate pr-2">{op.resolvedBeneficiaryName}</h3>
                                                <p className="text-[10px] text-slate-500 font-bold uppercase truncate max-w-md">{op.description || op.reason}</p>
                                            </div>
                                        </div>
                                        <div className="text-left md:text-right shrink-0">
                                            <p className="text-[8px] font-black text-red-500 uppercase tracking-widest">Montant annulé</p>
                                            <p className="text-xl md:text-2xl font-black italic text-foreground">{op.amount || op.totalAmount} DH</p>
                                        </div>
                                    </div>
                                    <div className="bg-red-500/5 p-4 md:px-8 border-t border-red-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                        <div className="flex items-start gap-3">
                                            <AlertTriangle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                                            <div className="space-y-1">
                                                <p className="text-[8px] font-black uppercase text-red-600 tracking-widest">Motif de l'annulation</p>
                                                <p className="text-xs font-bold text-foreground italic">« {op.receiptMetadata?.reason} »</p>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-[8px] font-black uppercase text-slate-400">Annulé par {op.receiptMetadata?.deletedByName}</p>
                                            <p className="text-[9px] font-bold text-slate-500 uppercase">{op.receiptMetadata?.deletedAt ? formatAppDate(op.receiptMetadata.deletedAt) : "---"}</p>
                                        </div>
                                    </div>
                                </div>
                            )) : (
                                <EmptyState icon={History} message="Aucun historique d'annulation" />
                            )}
                        </TabsContent>
                    </Tabs>
                </div>
            </div>

            {/* DELETE CONFIRMATION DIALOG (SINGLE OR BULK) */}
            <AlertDialog open={!!opToDelete || isBulkDeleting} onOpenChange={(open) => { if(!open) { setOpToDelete(null); setIsBulkDeleting(false); setDeleteReason(""); } }}>
                <AlertDialogContent className="rounded-[40px] border-none shadow-2xl p-0 bg-card overflow-hidden max-w-lg">
                    <div className="bg-red-600 p-8 text-white">
                        <AlertDialogHeader>
                            <div className="flex items-center gap-4 mb-4">
                                <XCircle className="h-10 w-10 text-white/50" />
                                <AlertDialogTitle className="text-2xl font-black uppercase italic tracking-tighter text-white">
                                    {isBulkDeleting ? `Invalider ${selectedIds.size} reçus ?` : "Invalider ce reçu ?"}
                                </AlertDialogTitle>
                            </div>
                            <AlertDialogDescription className="text-red-100 font-bold leading-relaxed">
                                {isBulkDeleting 
                                    ? "Cette action annulera officiellement tous les justificatifs sélectionnés dans votre comptabilité." 
                                    : `Vous allez invalider définitivement le reçu ${opToDelete?.reference}. Cette action n'impacte pas l'opération financière mais rendra le document nul.`
                                }
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                    </div>
                    <div className="p-8 space-y-6">
                        <div className="space-y-3">
                            <Label className="text-[10px] font-black uppercase text-slate-500 flex items-center gap-2">
                                <AlertTriangle className="h-3.5 w-3.5" /> Motif obligatoire de suppression
                            </Label>
                            <Textarea 
                                placeholder="Indiquez la raison pour l'audit financier..."
                                className="min-h-[100px] rounded-2xl bg-muted/20 border-border focus:ring-red-500"
                                value={deleteReason}
                                onChange={(e) => setDeleteReason(e.target.value)}
                            />
                        </div>
                        <div className="flex gap-4">
                            <AlertDialogCancel className="flex-1 h-14 rounded-2xl font-black uppercase text-[10px] bg-secondary">Conserver</AlertDialogCancel>
                            <AlertDialogAction 
                                onClick={(e) => { e.preventDefault(); handleDeleteReceipt(); }}
                                disabled={isDeleting || !deleteReason.trim()}
                                className="flex-[2] h-14 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-black uppercase text-[10px] shadow-xl shadow-red-600/20"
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

function ReceiptCard({ op, onDelete, isSelected, onSelect }: { op: any, onDelete: () => void, isSelected: boolean, onSelect: () => void }) {
    return (
        <div className={cn(
            "bg-card p-4 md:p-6 rounded-[32px] border-2 transition-all flex flex-col md:flex-row md:items-center justify-between gap-6 group hover:shadow-xl relative",
            isSelected ? "border-primary bg-primary/5 shadow-xl" : "border-border hover:border-primary/20"
        )}>
            <div className="flex items-center gap-4 md:gap-6 min-w-0">
                <div className="shrink-0 pt-0.5">
                    <Checkbox 
                        checked={isSelected} 
                        onCheckedChange={onSelect}
                        className="h-6 w-6 rounded-lg border-2"
                    />
                </div>
                <div className={cn(
                    "h-14 w-14 rounded-2xl flex items-center justify-center border border-border shadow-inner group-hover:scale-110 transition-transform",
                    op.opType === 'ADV' ? "bg-orange-500/10 text-orange-500" :
                    op.opType === 'PRI' ? "bg-yellow-500/10 text-yellow-500" : "bg-emerald-500/10 text-emerald-500"
                )}>
                    <FileText className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                        <Badge variant="outline" className="font-mono text-[9px] border-primary/20 text-primary h-5">{op.reference || "RÉF-PENDING"}</Badge>
                        <span className="text-[10px] font-bold text-slate-400 uppercase">{formatAppDate(op.date || op.createdAt)}</span>
                    </div>
                    <h3 className="text-base md:text-lg font-black uppercase italic tracking-tight truncate pr-2">{op.resolvedBeneficiaryName}</h3>
                    <p className="text-[10px] text-slate-500 font-bold uppercase truncate max-w-md">{op.description || op.reason || "Opération financière"}</p>
                </div>
            </div>

            <div className="flex items-center justify-between md:justify-end gap-4 md:gap-6 shrink-0 pt-4 md:pt-0 border-t md:border-none border-border/50">
                <div className="text-left md:text-right min-w-[100px]">
                    <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Montant</p>
                    <p className="text-xl md:text-2xl font-black italic text-foreground">{op.amount || op.totalAmount} DH</p>
                </div>
                <div className="flex items-center gap-2">
                    <Button asChild variant="outline" className="h-10 md:h-12 w-10 md:w-12 rounded-xl bg-primary text-black hover:scale-105 transition-transform shadow-lg p-0">
                        <Link href={`/dashboard/financials/receipts/${op.opType}-${op.id}`}>
                            <Download className="h-5 w-5" />
                        </Link>
                    </Button>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl hover:bg-muted"><MoreHorizontal className="h-5 w-5" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56 p-2 rounded-2xl border-none shadow-2xl bg-card">
                            <DropdownMenuLabel className="text-[9px] font-black uppercase text-slate-500 px-3 py-2">Actions Reçu</DropdownMenuLabel>
                            <Link href={`/dashboard/financials/receipts/${op.opType}-${op.id}`} passHref>
                                <DropdownMenuItem className="rounded-xl h-11 gap-3 font-bold text-xs cursor-pointer">
                                    <FileText className="h-4 w-4 text-primary" /> Consulter Reçu
                                </DropdownMenuItem>
                            </Link>
                            <DropdownMenuItem onClick={() => {}} className="rounded-xl h-11 gap-3 font-bold text-xs cursor-pointer">
                                <Printer className="h-4 w-4 text-primary" /> Imprimer
                            </DropdownMenuItem>
                            <DropdownMenuSeparator className="bg-border" />
                            <DropdownMenuItem onClick={onDelete} className="text-red-500 rounded-xl h-11 gap-3 font-black text-xs focus:bg-red-500/10 cursor-pointer">
                                <Trash2 className="h-4 w-4" /> Invalider / Supprimer
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>
        </div>
    );
}

function EmptyState({ icon: Icon, message }: { icon: any, message: string }) {
    return (
        <div className="py-32 text-center bg-muted/10 rounded-[48px] border-4 border-dashed border-border opacity-20">
            <Icon className="h-20 w-20 mx-auto mb-6" />
            <p className="text-2xl font-black uppercase italic tracking-tighter">{message}</p>
        </div>
    );
}
