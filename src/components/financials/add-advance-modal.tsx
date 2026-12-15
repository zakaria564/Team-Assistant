"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, getDocs, doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Search, CheckCircle2, HandCoins, Users, ClipboardList, Filter, CheckSquare, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { getNextSequence } from "@/lib/sequences";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";

const PLAYER_TEAM_CATEGORIES = [
    "Seniors", "Seniors F", "U19", "U19 F", "U18", "U18 F", "U17", "U17 F", "U16", "U16 F", 
    "U15", "U15 F", "U14", "U14 F", "U13", "U13 F", "U12", "U12 F", "U11", "U11 F", 
    "U10", "U10 F", "U9", "U9 F", "U8", "U8 F", "U7", "U7 F", "U6", "U6 F", "Vétérans"
];

const GENDER_OPTIONS = [
    { value: "all", label: "Tous les genres" },
    { value: "Masculin", label: "Masculin" },
    { value: "Féminin", label: "Féminin" }
];

export function AddAdvanceModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
    const [user] = useAuthState(auth);
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);
    const [beneficiaryType, setBeneficiaryType] = useState<'player' | 'coach'>('player');
    const [players, setPlayers] = useState<any[]>([]);
    const [coaches, setCoaches] = useState<any[]>([]);
    const [loadingData, setLoadingData] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [filterCategory, setFilterCategory] = useState("all");
    const [filterGender, setFilterGender] = useState("all");

    const [form, setForm] = useState({
        beneficiaryIds: [] as string[],
        amount: "",
        reason: "",
        method: "Espèces",
        date: new Date().toISOString().split('T')[0]
    });

    useEffect(() => {
        if (!isOpen || !user) return;
        const fetchData = async () => {
            setLoadingData(true);
            try {
                const [pSnap, cSnap] = await Promise.all([
                    getDocs(query(collection(db, "players"), where("userId", "==", user.uid))),
                    getDocs(query(collection(db, "coaches"), where("userId", "==", user.uid)))
                ]);
                
                setPlayers(pSnap.docs.map(d => ({ 
                    id: d.id, 
                    name: `${d.data().firstName} ${d.data().name}`,
                    category: d.data().category,
                    gender: d.data().gender,
                    number: d.data().number,
                    type: 'player' 
                })).sort((a,b) => a.name.localeCompare(b.name)));
                
                setCoaches(cSnap.docs.map(d => ({ 
                    id: d.id, 
                    name: d.data().name, 
                    category: d.data().specialty || 'Staff',
                    gender: d.data().gender || 'Masculin',
                    type: 'coach' 
                })).sort((a,b) => a.name.localeCompare(b.name)));
            } catch (e) {
                console.error(e);
            } finally {
                setLoadingData(false);
            }
        };
        fetchData();
    }, [isOpen, user]);

    const currentBeneficiaries = beneficiaryType === 'player' ? players : coaches;
    
    const filteredBeneficiaries = useMemo(() => {
        return currentBeneficiaries.filter(m => {
            const matchesSearch = m.name.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesCategory = filterCategory === "all" || m.category === filterCategory;
            const matchesGender = filterGender === "all" || m.gender === filterGender;
            return matchesSearch && matchesCategory && matchesGender;
        });
    }, [currentBeneficiaries, searchTerm, filterCategory, filterGender]);

    const toggleBeneficiary = (id: string) => {
        setForm(prev => {
            const ids = prev.beneficiaryIds.includes(id) 
                ? prev.beneficiaryIds.filter(i => i !== id) 
                : [...prev.beneficiaryIds, id];
            return { ...prev, beneficiaryIds: ids };
        });
    };

    const handleSelectAllFiltered = () => {
        const filteredIds = filteredBeneficiaries.map(m => m.id);
        setForm(prev => {
            const newIds = Array.from(new Set([...prev.beneficiaryIds, ...filteredIds]));
            return { ...prev, beneficiaryIds: newIds };
        });
        toast({ title: "Sélection groupée", description: `${filteredIds.length} membre(s) ajouté(s).` });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user || form.beneficiaryIds.length === 0 || !form.amount) return;
        
        setLoading(true);
        try {
            await runTransaction(db, async (transaction) => {
                for (const bid of form.beneficiaryIds) {
                    const beneficiary = currentBeneficiaries.find(b => b.id === bid);
                    if (!beneficiary) continue;

                    const reference = await getNextSequence(transaction, user.uid, 'ADV');
                    const advanceRef = doc(collection(db, "advances"));
                    
                    transaction.set(advanceRef, {
                        userId: user.uid,
                        beneficiaryId: bid,
                        beneficiaryName: beneficiary.name,
                        beneficiaryType: beneficiaryType,
                        amount: parseFloat(form.amount),
                        repaidAmount: 0,
                        reason: form.reason,
                        method: form.method,
                        date: new Date(form.date),
                        status: "En attente de validation",
                        reference: reference,
                        createdAt: serverTimestamp(),
                        updatedAt: serverTimestamp()
                    });
                }
            });

            toast({ title: "Avance(s) enregistrée(s)", description: `${form.beneficiaryIds.length} dossier(s) créé(s).` });
            setForm({ beneficiaryIds: [], amount: "", reason: "", method: "Espèces", date: new Date().toISOString().split('T')[0] });
            onClose();
        } catch (e) { 
            console.error(e);
            toast({ variant: "destructive", title: "Erreur lors de l'enregistrement" }); 
        } finally { 
            setLoading(false); 
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="rounded-[40px] border-none shadow-2xl p-0 bg-card overflow-hidden max-w-7xl flex flex-col h-[90vh] max-h-[95vh]" hideCloseButton>
                <div className="bg-primary p-6 md:p-10 text-[#0B1220] shrink-0 border-b border-[#0B122020]">
                    <DialogHeader>
                        <div className="flex items-center gap-4 mb-2">
                            <div className="h-10 w-10 rounded-xl bg-black/10 flex items-center justify-center">
                                <HandCoins className="h-6 w-6 text-black" />
                            </div>
                            <DialogTitle className="text-xl md:text-3xl font-black uppercase italic tracking-tighter">Octroyer une Avance</DialogTitle>
                        </div>
                        <DialogDescription className="text-[#0B122080] font-bold">Débours financier technique pour athlètes ou staff.</DialogDescription>
                    </DialogHeader>
                </div>

                <ScrollArea className="flex-1">
                    <form id="advance-form" onSubmit={handleSubmit} className="p-6 md:p-10 space-y-10">
                        {/* Type de bénéficiaire */}
                        <div className="space-y-4">
                            <Label className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Étape 01 : Nature de l'opération</Label>
                            <div className="grid grid-cols-2 gap-4">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setBeneficiaryType('player');
                                        setForm(prev => ({ ...prev, beneficiaryIds: [] }));
                                    }}
                                    className={cn(
                                        "h-14 rounded-2xl flex items-center justify-center gap-3 border-2 transition-all font-black uppercase text-[10px] tracking-widest",
                                        beneficiaryType === 'player' ? "bg-primary border-primary text-black shadow-lg shadow-primary/20" : "bg-background border-border text-muted-foreground hover:bg-muted"
                                    )}
                                >
                                    <Users className="h-5 w-5" /> JOUEURS
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setBeneficiaryType('coach');
                                        setForm(prev => ({ ...prev, beneficiaryIds: [] }));
                                    }}
                                    className={cn(
                                        "h-14 rounded-2xl flex items-center justify-center gap-3 border-2 transition-all font-black uppercase text-[10px] tracking-widest",
                                        beneficiaryType === 'coach' ? "bg-primary border-primary text-black shadow-lg shadow-primary/20" : "bg-background border-border text-muted-foreground hover:bg-muted"
                                    )}
                                >
                                    <ClipboardList className="h-5 w-5" /> ENTRAÎNEURS
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                            {/* Colonne Gauche : Configuration */}
                            <div className="lg:col-span-5 space-y-8">
                                <div className="space-y-6 bg-muted/20 p-8 rounded-[40px] border border-border shadow-inner">
                                    <Label className="text-[10px] font-black uppercase text-slate-500 tracking-widest block mb-4">Étape 02 : Paramètres Financiers</Label>
                                    
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-slate-500">Montant de l'avance (DH)</Label>
                                        <Input 
                                            type="number" 
                                            required
                                            className="h-14 bg-background border-border rounded-xl font-black text-2xl text-foreground shadow-sm"
                                            value={form.amount}
                                            onChange={(e) => setForm({...form, amount: e.target.value})}
                                        />
                                        <p className="text-[8px] font-bold text-muted-foreground uppercase mt-1">Le montant sera appliqué à chaque bénéficiaire sélectionné.</p>
                                    </div>

                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-slate-500">Motif de l'opération</Label>
                                        <Input 
                                            required
                                            placeholder="Ex: Frais de transport, équipement..."
                                            className="h-12 bg-background border-border rounded-xl font-bold"
                                            value={form.reason}
                                            onChange={(e) => setForm({...form, reason: e.target.value})}
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-slate-500">Date</Label>
                                            <Input 
                                                type="date"
                                                className="h-12 bg-background border-border rounded-xl font-bold text-xs"
                                                value={form.date}
                                                onChange={(e) => setForm({...form, date: e.target.value})}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-slate-500">Mode</Label>
                                            <Select onValueChange={(v) => setForm({...form, method: v})} value={form.method}>
                                                <SelectTrigger className="h-12 bg-background border-border rounded-xl font-bold">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {["Espèces", "Virement", "Chèque", "Autre"].map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Colonne Droite : Sélection Bénéficiaires */}
                            <div className="lg:col-span-7 space-y-6">
                                <div className="space-y-4">
                                    <div className="flex justify-between items-center">
                                        <Label className="text-[10px] font-black uppercase text-slate-500 tracking-widest flex items-center gap-2">
                                            Étape 03 : Choix des membres 
                                            <Badge className="bg-primary/20 text-primary border-none text-[8px] h-4">{form.beneficiaryIds.length}</Badge>
                                        </Label>
                                        {form.beneficiaryIds.length > 0 && (
                                            <Button type="button" variant="link" onClick={() => setForm({...form, beneficiaryIds: []})} className="h-auto p-0 text-red-500 text-[9px] font-black uppercase">Réinitialiser</Button>
                                        )}
                                    </div>

                                    {/* Barre de Filtres */}
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div className="relative col-span-1">
                                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                                            <Input 
                                                placeholder="Rechercher..." 
                                                className="pl-9 h-11 text-xs bg-background border-border rounded-xl font-bold shadow-sm"
                                                value={searchTerm}
                                                onChange={(e) => setSearchTerm(e.target.value)}
                                            />
                                        </div>
                                        <Select value={filterCategory} onValueChange={setFilterCategory}>
                                            <SelectTrigger className="h-11 bg-background border-border rounded-xl text-xs font-bold shadow-sm">
                                                <div className="flex items-center gap-2 truncate">
                                                    <Filter className="h-3 w-3 shrink-0 text-primary" />
                                                    <SelectValue placeholder="Catégorie" />
                                                </div>
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">Toutes les équipes</SelectItem>
                                                {beneficiaryType === 'player' ? (
                                                    PLAYER_TEAM_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)
                                                ) : (
                                                    <SelectItem value="Staff">Staff Technique</SelectItem>
                                                )}
                                            </SelectContent>
                                        </Select>
                                        <Select value={filterGender} onValueChange={setFilterGender}>
                                            <SelectTrigger className="h-11 bg-background border-border rounded-xl text-xs font-bold shadow-sm">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {GENDER_OPTIONS.map(g => <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    {filterCategory !== "all" && filteredBeneficiaries.length > 0 && (
                                        <Button 
                                            type="button" 
                                            variant="outline" 
                                            size="sm" 
                                            onClick={handleSelectAllFiltered}
                                            className="w-full h-12 rounded-xl bg-secondary/30 border-primary/20 text-primary font-black uppercase text-[8px] tracking-widest gap-2 shadow-sm hover:bg-primary hover:text-black transition-all"
                                        >
                                            <CheckSquare className="h-4 w-4" /> Ajouter tout le groupe ({filteredBeneficiaries.length})
                                        </Button>
                                    )}

                                    <ScrollArea className="h-[450px] border-2 border-border rounded-[32px] bg-muted/20 p-4 shadow-inner">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            {loadingData ? (
                                                <div className="col-span-full flex items-center justify-center p-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
                                            ) : filteredBeneficiaries.length > 0 ? (
                                                filteredBeneficiaries.map(m => (
                                                    <div 
                                                        key={m.id} 
                                                        onClick={() => toggleBeneficiary(m.id)}
                                                        className={cn(
                                                            "p-3.5 rounded-2xl cursor-pointer transition-all flex items-center justify-between group",
                                                            form.beneficiaryIds.includes(m.id) ? "bg-primary text-black shadow-lg" : "bg-background border border-border/50 hover:border-primary/30"
                                                        )}
                                                    >
                                                        <div className="flex items-center gap-4 min-w-0">
                                                            <div className={cn(
                                                                "h-9 w-9 rounded-xl flex items-center justify-center font-black text-[11px] border shadow-sm",
                                                                form.beneficiaryIds.includes(m.id) ? "bg-black/10 border-black/20" : "bg-muted border-border"
                                                            )}>
                                                                {m.number ? `#${m.number}` : (m.name?.charAt(0) || '?')}
                                                            </div>
                                                            <div className="flex flex-col min-w-0">
                                                                <span className="text-xs font-black uppercase tracking-tight truncate pr-2">
                                                                    {m.name}
                                                                </span>
                                                                <span className="text-[8px] font-bold opacity-60 uppercase tracking-[0.2em] truncate">
                                                                    {m.category} • {m.gender}
                                                                </span>
                                                            </div>
                                                        </div>
                                                        {form.beneficiaryIds.includes(m.id) && <CheckCircle2 className="h-4 w-4" />}
                                                    </div>
                                                ))
                                            ) : (
                                                <div className="col-span-full text-center p-20 text-[10px] font-black uppercase text-muted-foreground italic opacity-30 tracking-widest leading-loose">Aucun membre<br/>dans cette sélection</div>
                                            )}
                                        </div>
                                    </ScrollArea>
                                </div>
                            </div>
                        </div>
                    </form>
                </ScrollArea>

                <div className="p-6 md:p-10 bg-muted/30 border-t border-border flex gap-4 shrink-0">
                    <Button type="button" variant="ghost" onClick={onClose} className="flex-1 h-14 rounded-2xl font-black uppercase text-[10px] tracking-widest border-2 shadow-sm">Annuler</Button>
                    <Button 
                        type="submit" 
                        form="advance-form"
                        disabled={loading || form.beneficiaryIds.length === 0 || !form.amount} 
                        className="flex-[2] bg-primary hover:bg-[#A7E635] text-[#0B1220] rounded-2xl h-14 font-black uppercase text-[10px] tracking-widest shadow-xl active:scale-95 transition-all"
                    >
                        {loading ? <Loader2 className="animate-spin h-5 w-5 mr-3" /> : <HandCoins className="h-5 w-5 mr-3" />}
                        {form.beneficiaryIds.length > 1 ? `Valider pour ${form.beneficiaryIds.length} membres` : "Finaliser l'enregistrement"}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}