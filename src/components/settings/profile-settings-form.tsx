"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth } from "@/lib/firebase";
import { updateProfile } from "firebase/auth";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { useRouter } from "next/navigation";

const formSchema = z.object({
  name: z.string().min(2, "Le nom doit contenir au moins 2 caractères."),
  email: z.string().email("Veuillez entrer une adresse email valide."),
});

export function ProfileSettingsForm() {
  const [user, loadingUser, errorUser] = useAuthState(auth);
  const { toast } = useToast();
  const [loadingSubmit, setLoadingSubmit] = useState(false);
  const router = useRouter();
  
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
        name: "",
        email: "",
    },
  });

  useEffect(() => {
    if (user) {
      form.reset({
        name: user.displayName || "",
        email: user.email || "",
      });
    }
  }, [user, form]);


  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setLoadingSubmit(true);
    if (!user) {
        toast({ variant: "destructive", title: "Erreur", description: "Vous n'êtes pas connecté." });
        setLoadingSubmit(false);
        return;
    }

    try {
        await updateProfile(user, { 
            displayName: values.name,
        });

        toast({ title: "Profil mis à jour", description: "Vos informations ont été mises à jour avec succès." });
        
        router.refresh();

    } catch (error: any) {
        toast({ variant: "destructive", title: "Erreur", description: error.message });
    } finally {
        setLoadingSubmit(false);
    }
  };
  
  const userInitial = user?.displayName?.charAt(0)?.toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || "A";

  return (
    <Card className="border-none shadow-xl bg-card rounded-[32px] overflow-hidden">
      <CardHeader className="p-8 border-b border-border">
        <CardTitle className="text-foreground uppercase italic tracking-tighter text-xl leading-none">Profil Administrateur</CardTitle>
        <CardDescription className="text-muted-foreground font-bold uppercase text-[10px] tracking-widest mt-2">Mettez à jour vos informations personnelles.</CardDescription>
      </CardHeader>
      <CardContent className="p-8">
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                 <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel className="text-[10px] font-black uppercase text-slate-500">Nom complet</FormLabel>
                        <FormControl>
                            <Input placeholder="" {...field} value={field.value ?? ""} className="bg-background border-border" />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                />
                <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel className="text-[10px] font-black uppercase text-slate-500">Email</FormLabel>
                        <FormControl>
                            <Input type="email" placeholder="" {...field} value={field.value ?? ""} disabled className="bg-background border-border opacity-50" />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                />
                <Button type="submit" disabled={loadingSubmit || loadingUser} className="w-full h-12 rounded-xl font-black uppercase tracking-widest text-[10px] bg-primary hover:bg-[#A7E635] text-primary-foreground">
                    {loadingSubmit ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Enregistrement...
                      </>
                    ) : "Enregistrer les modifications" }
                </Button>
            </form>
        </Form>
      </CardContent>
    </Card>
  );
}
