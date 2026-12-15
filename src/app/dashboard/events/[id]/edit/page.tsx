"use client";

import React, { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { AddEventForm } from "@/components/events/add-event-form";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ArrowLeft, Loader2, Info } from "lucide-react";
import { isPast } from "date-fns";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default function EditEventPage(props: PageProps) {
  const params = use(props.params);
  const searchParams = use(props.searchParams);
  const eventId = params.id;
  
  const router = useRouter();
  const [event, setEvent] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isLocked, setIsLocked] = useState(false);

   useEffect(() => {
    if (!eventId) return;

    const fetchEvent = async () => {
      setLoading(true);
      try {
        const docRef = doc(db, "events", eventId);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const data = docSnap.data();
          const date = data.date?.toDate ? data.date.toDate() : new Date();
          
          if (isPast(date)) {
            setIsLocked(true);
          }
          
          setEvent({ 
              id: docSnap.id, 
              ...data,
              date: date
            });
        } else {
          router.push("/dashboard/events");
        }
      } catch (error) {
        console.error("Error fetching event:", error);
        router.push("/dashboard/events");
      } finally {
        setLoading(false);
      }
    };

    fetchEvent();
  }, [eventId, router]);


  return (
    <div className="px-2 sm:px-0">
      <div className="flex items-center gap-4 mb-6">
         <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-xl bg-card h-10 w-10 text-foreground border border-border">
          <ArrowLeft className="h-6 w-6" />
          <span className="sr-only">Retour</span>
        </Button>
        <div>
            <h1 className="text-xl sm:text-3xl font-black tracking-tight uppercase italic text-foreground leading-none">Modifier l'événement</h1>
            <p className="text-sm text-muted-foreground font-semibold">
              Mettez à jour les informations de l'événement.
            </p>
        </div>
      </div>
      <Card className="bg-card border-none shadow-xl rounded-3xl">
        <CardHeader className="p-6 md:p-8 border-b border-border">
            <CardTitle className="text-lg text-foreground uppercase italic tracking-widest">Détails de l'événement</CardTitle>
            <CardDescription className="text-xs">
              Modifiez les champs ci-dessous et enregistrez.
            </CardDescription>
        </CardHeader>
        <CardContent className="p-6 md:p-8">
            {loading ? (
                <div className="flex justify-center items-center py-20">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
            ) : isLocked ? (
                 <Alert variant="destructive" className="bg-red-500/10 border-red-500/20">
                    <Info className="h-4 w-4" />
                    <AlertTitle>Modification verrouillée</AlertTitle>
                    <AlertDescription>
                        Vous ne pouvez plus modifier un événement qui est déjà passé.
                    </AlertDescription>
                </Alert>
            ) : event ? (
                <AddEventForm event={event} />
            ) : (
                <p className="p-6 text-center italic text-muted-foreground">Événement non trouvé.</p>
            )}
        </CardContent>
      </Card>
    </div>
  );
}