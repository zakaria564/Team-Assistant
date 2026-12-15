"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { db, auth } from "@/lib/firebase";
import { collection, query, where, getDocs, doc, serverTimestamp, runTransaction } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Users, Trophy, Info, Search, ClipboardList, CheckCircle2, Filter, CheckSquare, Gift } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { getNextSequence } from "@/lib/sequences";
import { Textarea } from "@/components/ui/textarea";

const BONUS_PLAYER_CATEGORIES = [
    { id: 'perf', label: 'Prime de performance individuelle' },
    { id: 'goal', label: 'Prime de buts marqués' },
    { id: 'assist', label: 'Prime de passes décisives' },
    { id: 'victory', label: 'Prime de victoire' },
    { id: 'motm', label: "Prime d'homme du match" },
    { id: 'att', label: 'Prime de présence aux entraînements' },
    { id: 'fairplay', label: 'Prime de discipline et fair-play' },
    { id: 'prog', label: 'Prime de progression' },
    { id: 'comp', label: 'Prime de compétition et tournoi' },
    { id: 'extra', label: 'Prime exceptionnelle' }
];

const BONUS_COACH_CATEGORIES = [
    { id: 'victory', label: 'Prime de victoire' },
    { id: 'perf', label: 'Prime de performance sportive' },
    { id: 'obj', label: "Prime d'objectifs atteints" },
    { id: 'dev', label: 'Prime de développement des joueurs' },
    { id: 'train', label: 'Prime de formation' },
    { id: 'att', label: 'Prime de présence et d\'assiduité' },
    { id: 'comp', label: 'Prime de compétition' },
    { id: 'extra', label: 'Prime exceptionnelle' }
];

const PLAYER_TEAM_CATEGORIES = [
    "Seniors", "Seniors F", "U19", "U19 F", "U18", "U18 F", "U17", "U17 F", "U16", "U16 F", 
    "U15", "U15 F", "U14", "U14 F", "U13", "U13 F", "U12", "U12 F", "U11", "U11 F", 
    "U10", "U10 F", "U9", "U9 F", "U8", "U8 F", "U7", "U7 F", "U6", "U6 F", "Vétérans"
];

export function AddBonusModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
    const [user] = useAuthState(auth);
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);
    const [beneficiaryType, setBeneficiaryType] = useState<'player' | 'coach'>('player');
    const [players, setPlayers] = useState<any[]>([]);
    const [coaches, setCoaches] = useState<any[]>([]);
    const [loadingData, setLoadingData] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [filterCategory, setFilterCategory] = useState("all");

    const [form, setForm] = useState({
        name: "",
        categoryId: "",
        amount: "",
        description: "",
        date: new Date().toISOString().split('T')[0],
        beneficiaryIds: [] as string[]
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
                
                setPlayers(pSnap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a,b) => a.name.localeCompare(b.name)));
                setCoaches(cSnap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a,b) => a.name.localeCompare(b.name)));
            } catch (e) {} finally {
                setLoadingData(false);
            }
        };
        fetchData();
    }, [isOpen, user]);

    const bonusCategories = beneficiaryType === 'player' ? BONUS_PLAYER_CATEGORIES : BONUS_COACH_CATEGORIES;
    const currentBeneficiaries = beneficiaryType === 'player' ? players : coaches;

    const toggleBeneficiary = (id: string) => {
        setForm(prev => {
            const ids = prev.beneficiaryIds.includes(id) 
                ? prev.beneficiaryIds.filter(i => i !== id) 
                : [...prev.beneficiaryIds, id];
            return { ...prev, beneficiaryIds: ids };
        });
    };

    const filteredBeneficiaries = useMemo(() => {
        return currentBeneficiaries.filter(m => {
            const matchesSearch = (m.firstName ? `${m.firstName} ${m.name}` : m.name).toLowerCase().includes(searchTerm.toLowerCase());
            const matchesCategory = filterCategory === "all" || m.category === filterCategory;
            return matchesSearch && matchesCategory;
        });
    }, [currentBeneficiaries, searchTerm, filterCategory]);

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
        if (!user || form.beneficiaryIds.length === 0 || !form.amount || !form.categoryId) return;
        
        setLoading(true);
        const categoryName = bonusCategories.find(c => c.id === form.categoryId)?.label || "";
        
        try {
            await runTransaction(db, async (transaction) => {
                const reference = await getNextSequence(transaction, user.uid, 'PRI');
                const bonusRef = doc(collection(db, "bonuses"));
                
                transaction.set(bonusRef, {
                    userId: user.uid,
                    name: form.name || categoryName,
                    beneficiaryType,
                    categoryId: form.categoryId,
                    categoryName,
                    amount: parseFloat(form.amount),
                    paidAmount: 0,
                    description: form.description,
                    date: new Date(form.date),
                    beneficiaryIds: form.beneficiaryIds,
                    status: "En attente de validation",
                    reference: reference,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp()
                });
            });
            toast({ title: "Prime enregistrée" });
            setForm({ name: "", categoryId: "", amount: "", description: "", date: new Date().toISOString().split('T')[0], beneficiaryIds: [] });
            onClose();
        } catch (e) { console.error(e); toast({ variant: "destructive", title: "Erreur technique" }); }
        finally { setLoading(false); }
    };

    const handleTypeChange = (type: 'player' | 'coach') => {
        setBeneficiaryType(type);
        setForm(prev => ({ ...prev, beneficiaryIds: [], categoryId: "" }));
        setSearchTerm("");
        setFilterCategory("all");
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="rounded-[40px] border-none shadow-2xl p-0 bg-card overflow-hidden max-w-7xl flex flex-col h-[90vh] max-h-[95vh]" hideCloseButton>
                <div className="bg-primary p-6 md:p-10 text-[#0B1220] shrink-0 border-b border-[#0B122020]">
                    <DialogHeader>
                        <div className="flex items-center gap-4 mb-2">
                            <div className="h-10 w-10 rounded-xl bg-black/10 flex items-center justify-center">
                                <Gift className="h-6 w-6 text-black" />
                            </div>
                            <DialogTitle className="text-xl md:text-3xl font-black uppercase italic tracking-tighter">Attribuer une Prime</DialogTitle>
                        </div>
                        <DialogDescription className="text-[#0B122080] font-bold">Récompense de performance technique ou athlétique.</DialogDescription>
                    </DialogHeader>
                </div>

                <ScrollArea className="flex-1">
                    <form id="bonus-form" onSubmit={handleSubmit} className="p-6 md:p-10 space-y-10">
                        <div className="space-y-4">
                            <Label className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Étape 01 : Nature du Bénéficiaire</Label>
                            <div className="grid grid-cols-2 gap-4">
                                <button
                                    type="button"
                                    onClick={() => handleTypeChange('player')}
                                    className={cn(
                                        "h-14 rounded-2xl flex items-center justify-center gap-3 border-2 transition-all font-black uppercase text-[10px] tracking-widest",
                                        beneficiaryType === 'player' ? "bg-primary border-primary text-black shadow-lg shadow-primary/20" : "bg-background border-border text-muted-foreground hover:bg-muted"
                                    )}
                                >
                                    <Users className="h-5 w-5" /> JOUEURS
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleTypeChange('coach')}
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
                            <div className="lg:col-span-5 space-y-8">
                                <div className="space-y-6 bg-muted/20 p-8 rounded-[40px] border border-border shadow-inner">
                                    <Label className="text-[10px] font-black uppercase text-slate-500 tracking-widest block mb-4">Étape 02 : Configuration financière</Label>
                                    
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-slate-500">Catégorie de la Prime</Label>
                                        <Select onValueChange={(v) => setForm({...form, categoryId: v})} value={form.categoryId}>
                                            <SelectTrigger className="h-12 bg-background border-border rounded-xl font-bold">
                                                <SelectValue placeholder="Sélectionner..." />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {bonusCategories.map(c => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-slate-500">Libellé Personnalisé (Optionnel)</Label>
                                        <Input 
                                            placeholder="Ex: Prime exceptionnelle Finale"
                                            className="h-12 bg-background border-border rounded-xl font-bold"
                                            value={form.name}
                                            onChange={(e) => setForm({...form, name: e.target.value})}
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-slate-500">Montant (DH)</Label>
                                            <Input 
                                                type="number" 
                                                required
                                                className="h-14 bg-background border-border rounded-xl font-black text-2xl text-foreground shadow-sm"
                                                value={form.amount}
                                                onChange={(e) => setForm({...form, amount: e.target.value})}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-black uppercase text-slate-500">Date</Label>
                                            <Input 
                                                type="date"
                                                className="h-14 bg-background border-border rounded-xl font-bold text-xs"
                                                value={form.date}
                                                onChange={(e) => setForm({...form, date: e.target.value})}
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-slate-500">Motif / Description</Label>
                                        <Textarea 
                                            placeholder="Commentaire sur la performance..."
                                            className="min-h-[100px] bg-background border-border rounded-xl font-medium"
                                            value={form.description}
                                            onChange={(e) => setForm({...form, description: e.target.value})}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="lg:col-span-7 space-y-6">
                                <div className="space-y-4">
                                    <div className="flex justify-between items-center">
                                        <Label className="text-[10px] font-black uppercase text-slate-500 tracking-widest flex items-center gap-2">
                                            Étape 03 : Choix des bénéficiaires 
                                            <Badge className="bg-primary/20 text-primary border-none text-[8px] h-4">{form.beneficiaryIds.length}</Badge>
                                        </Label>
                                        {form.beneficiaryIds.length > 0 && (
                                            <Button type="button" variant="link" onClick={() => setForm({...form, beneficiaryIds: []})} className="h-auto p-0 text-red-500 text-[9px] font-black uppercase">Vider la liste</Button>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="relative">
                                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                                            <Input 
                                                placeholder="Filtrer par nom..." 
                                                className="pl-9 h-11 text-xs bg-background border-border rounded-xl font-bold shadow-sm"
                                                value={searchTerm}
                                                onChange={(e) => setSearchTerm(e.target.value)}
                                            />
                                        </div>
                                        <Select value={filterCategory} onValueChange={setFilterCategory}>
                                            <SelectTrigger className="h-11 bg-background border-border rounded-xl text-xs font-bold shadow-sm">
                                                <div className="flex items-center gap-2 truncate">
                                                    <Filter className="h-3 w-3 shrink-0 text-primary" />
                                                    <SelectValue placeholder="Toutes les équipes" />
                                                </div>
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">Toutes les équipes</SelectItem>
                                                {PLAYER_TEAM_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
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
                                            <CheckSquare className="h-4 w-4" /> Sélectionner tout le groupe ({filteredBeneficiaries.length})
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
                                                                    {m.firstName ? `${m.firstName} ${m.name}` : m.name}
                                                                </span>
                                                                <span className="text-[8px] font-bold opacity-60 uppercase tracking-[0.2em] truncate">
                                                                    {m.category || (m.specialty || 'Entraîneur')}
                                                                </span>
                                                            </div>
                                                        </div>
                                                        {form.beneficiaryIds.includes(m.id) && <CheckCircle2 className="h-4 w-4" />}
                                                    </div>
                                                ))
                                            ) : (
                                                <div className="col-span-full text-center p-20 text-[10px] font-black uppercase text-muted-foreground italic opacity-30 tracking-widest leading-loose">Aucun résultat<br/>correspondant à la sélection</div>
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
                        form="bonus-form"
                        disabled={loading || form.beneficiaryIds.length === 0 || !form.categoryId || !form.amount} 
                        className="flex-[2] bg-primary hover:bg-[#A7E635] text-[#0B1220] rounded-2xl h-14 font-black uppercase text-[10px] tracking-widest shadow-xl active:scale-95 transition-all"
                    >
                        {loading ? <Loader2 className="animate-spin h-5 w-5 mr-3" /> : <Gift className="h-5 w-5 mr-3" />}
                        {`Confirmer pour ${form.beneficiaryIds.length} bénéficiaire(s)`}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}