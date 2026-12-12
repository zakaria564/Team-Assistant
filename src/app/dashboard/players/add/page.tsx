"use client";

import { RegistrationWizard } from "@/components/players/registration-wizard";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";

export default function AddPlayerPage() {
  const router = useRouter();

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-6 mb-2">
         <Button 
          variant="ghost" 
          size="icon" 
          onClick={() => router.back()} 
          className="rounded-2xl bg-secondary border border-border h-12 w-12 hover:bg-muted"
        >
          <ArrowLeft className="h-6 w-6 text-foreground" />
        </Button>
        <div>
            <h1 className="text-2xl md:text-4xl font-black uppercase tracking-tighter italic text-foreground leading-none">Nouvelle Inscription</h1>
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground mt-2">
                Parcours sécurisé : Administratif → Financier → Validation
            </p>
        </div>
      </div>
      
      <RegistrationWizard />
    </div>
  );
}