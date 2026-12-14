"use client";

import React, { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { AddPaymentForm } from "@/components/payments/add-payment-form";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { ArrowLeft, Loader2 } from "lucide-react";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default function EditPaymentPage(props: PageProps) {
  const params = use(props.params);
  const searchParams = use(props.searchParams);
  const paymentId = params.id;
  
  const router = useRouter();
  const [payment, setPayment] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [playerName, setPlayerName] = useState("");

   useEffect(() => {
    if (!paymentId) return;

    const fetchPayment = async () => {
      setLoading(true);
      try {
        const docRef = doc(db, "payments", paymentId);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const paymentData = { id: docSnap.id, ...docSnap.data() };
          setPayment(paymentData);
          
          const playerRef = doc(db, "players", paymentData.playerId);
          const playerSnap = await getDoc(playerRef);
          if(playerSnap.exists()) {
              setPlayerName(playerSnap.data().name);
          }

        } else {
          router.push("/dashboard/payments");
        }
      } catch (error) {
        console.error("Error fetching payment:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchPayment();
  }, [paymentId, router]);


  return (
    <div className="px-2 sm:px-0">
      <div className="flex items-center gap-4 mb-6">
         <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-xl bg-card h-10 w-10 text-foreground border border-border">
          <ArrowLeft className="h-6 w-6" />
          <span className="sr-only">Retour</span>
        </Button>
        <div>
            <h1 className="text-xl sm:text-3xl font-black tracking-tight uppercase italic text-foreground leading-none">Ajouter un versement</h1>
            <p className="text-sm text-muted-foreground font-semibold">
              Mettez à jour la cotisation pour {loading ? "..." : playerName}.
            </p>
        </div>
      </div>
      <Card className="bg-card border-none shadow-xl rounded-3xl">
        <CardHeader className="p-6 md:p-8 border-b border-border">
            <CardTitle className="text-lg text-foreground uppercase italic tracking-widest">Détails de la Cotisation</CardTitle>
            <CardDescription className="text-xs">Ajoutez un nouveau versement ou modifiez les informations.</CardDescription>
        </CardHeader>
        <CardContent className="p-6 md:p-8">
            {loading ? (
                <div className="flex justify-center items-center py-20">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
            ) : payment ? (
                <AddPaymentForm payment={payment} />
            ) : (
                <p className="p-6 text-center italic text-muted-foreground">Paiement non trouvé.</p>
            )}
        </CardContent>
      </Card>
    </div>
  );
}