"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { 
    Camera, 
    X, 
    RefreshCcw, 
    Loader2, 
    ShieldAlert, 
    SwitchCamera,
    ShieldCheck
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface CameraModalProps {
    isOpen: boolean;
    onClose: () => void;
    onCapture: (dataUrl: string) => void;
    title?: string;
}

export function CameraModal({ isOpen, onClose, onCapture, title = "Capture Photo" }: CameraModalProps) {
    // Par défaut, on demande la caméra arrière pour photographier les joueurs
    const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
    const [capturedImage, setCapturedImage] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
    
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const streamRef = useRef<MediaStream | null>(null);

    const stopStream = useCallback(() => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => {
                track.stop();
            });
            streamRef.current = null;
        }
        if (videoRef.current) {
            videoRef.current.srcObject = null;
        }
    }, []);

    const startCamera = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        
        // 1. Arrêt complet du flux précédent (Crucial pour iOS)
        stopStream();
        
        // Petite pause pour laisser le matériel se libérer
        await new Promise(resolve => setTimeout(resolve, 200));

        // 2. Définition des stratégies de contraintes
        // Stratégie 1 : Forcer le mode exact (le plus fiable pour éviter le selfie par défaut)
        // Stratégie 2 : Mode ideal (plus souple)
        // Stratégie 3 : Mode basique
        const constraintsList = [
            { video: { facingMode: { exact: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
            { video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
            { video: { facingMode: facingMode }, audio: false },
            { video: true, audio: false }
        ];

        let lastErr = null;
        for (const constraints of constraintsList) {
            try {
                const newStream = await navigator.mediaDevices.getUserMedia(constraints);
                if (videoRef.current) {
                    videoRef.current.srcObject = newStream;
                    streamRef.current = newStream;
                    
                    // Attente de la stabilisation du flux
                    await new Promise(resolve => {
                        if (videoRef.current) {
                            videoRef.current.onloadedmetadata = () => resolve(true);
                        } else resolve(true);
                    });
                    
                    await videoRef.current.play();
                    setIsLoading(false);
                    return; // Succès !
                }
            } catch (err) {
                lastErr = err;
                console.warn("Échec contrainte caméra, tentative de secours...", err);
            }
        }

        // Si tout échoue, on tente de trouver manuellement une caméra via enumerateDevices
        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            const videoDevices = devices.filter(d => d.kind === 'videoinput');
            
            // On cherche une caméra dont le label suggère le mode demandé (back/front)
            const targetDevice = videoDevices.find(d => 
                facingMode === 'environment' 
                    ? d.label.toLowerCase().includes('back') || d.label.toLowerCase().includes('rear')
                    : d.label.toLowerCase().includes('front') || d.label.toLowerCase().includes('selfie')
            ) || videoDevices[0];

            if (targetDevice) {
                const stream = await navigator.mediaDevices.getUserMedia({ 
                    video: { deviceId: { exact: targetDevice.deviceId } },
                    audio: false 
                });
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    streamRef.current = stream;
                    await videoRef.current.play();
                    setIsLoading(false);
                    return;
                }
            }
        } catch (e) {
            console.error("Échec total d'accès caméra:", e);
        }

        let msg = "Impossible d'accéder à la caméra arrière.";
        if (lastErr instanceof DOMException) {
            if (lastErr.name === 'NotAllowedError') msg = "Permission refusée. Veuillez autoriser l'accès à la caméra.";
            else if (lastErr.name === 'NotFoundError') msg = "Aucune caméra arrière détectée.";
        }
        setError(msg);
        setIsLoading(false);
    }, [facingMode, stopStream]);

    useEffect(() => {
        if (isOpen) {
            navigator.mediaDevices.enumerateDevices()
                .then(devices => {
                    const videoDevices = devices.filter(d => d.kind === 'videoinput');
                    setHasMultipleCameras(videoDevices.length > 1);
                })
                .catch(() => setHasMultipleCameras(true));
                
            startCamera();
        } else {
            stopStream();
            setCapturedImage(null);
        }
        return () => stopStream();
    }, [isOpen, startCamera, stopStream]);

    const handleSwitchCamera = () => {
        // Inversion de l'état
        setFacingMode(prev => prev === 'user' ? 'environment' : 'user');
    };

    const takePhoto = () => {
        if (!videoRef.current || !canvasRef.current) return;
        
        const video = videoRef.current;
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        
        if (!context) return;

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        // Effet miroir uniquement pour le selfie
        if (facingMode === 'user') {
            context.translate(canvas.width, 0);
            context.scale(-1, 1);
        }

        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
        setCapturedImage(dataUrl);
        stopStream();
    };

    const handleConfirm = () => {
        if (capturedImage) {
            onCapture(capturedImage);
            onClose();
        }
    };

    const handleRetake = () => {
        setCapturedImage(null);
        startCamera();
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-2xl p-0 overflow-hidden bg-[#090E1A] border-none rounded-[40px] shadow-2xl" hideCloseButton>
                <DialogHeader className="p-6 md:p-8 pb-0 flex flex-row items-center justify-between text-white">
                    <DialogTitle className="text-xl md:text-2xl font-black uppercase italic tracking-tighter text-white">
                        {title}
                    </DialogTitle>
                    <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full hover:bg-white/10 text-white">
                        <X className="h-6 w-6" />
                    </Button>
                </DialogHeader>

                <div className="relative aspect-[4/5] md:aspect-video bg-black flex items-center justify-center overflow-hidden">
                    {!capturedImage && (
                        <>
                            <video 
                                ref={videoRef} 
                                className={cn(
                                    "w-full h-full object-cover",
                                    facingMode === 'user' && "scale-x-[-1]"
                                )} 
                                autoPlay 
                                muted 
                                playsInline 
                            />
                            
                            {isLoading && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 z-20">
                                    <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
                                    <p className="text-[10px] font-black uppercase tracking-widest text-white">Activation du capteur...</p>
                                </div>
                            )}

                            {error && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-30 p-10 text-center">
                                    <ShieldAlert className="h-16 w-16 text-red-500 mb-6" />
                                    <h3 className="text-xl font-black text-white uppercase italic mb-2">Erreur Caméra</h3>
                                    <p className="text-slate-400 text-sm font-bold mb-8">{error}</p>
                                    <div className="flex flex-col gap-3 w-full">
                                        <Button onClick={startCamera} className="bg-primary text-black font-black uppercase h-12 px-8 rounded-xl w-full shadow-lg">
                                            Réessayer
                                        </Button>
                                        <Button onClick={onClose} variant="ghost" className="text-white uppercase font-bold text-[10px]">
                                            Fermer
                                        </Button>
                                    </div>
                                </div>
                            )}

                            {!isLoading && !error && (
                                <div className="absolute bottom-8 inset-x-0 flex items-center justify-center gap-6 z-40 px-6">
                                    <Button 
                                        variant="ghost" 
                                        size="icon" 
                                        onClick={onClose}
                                        className="h-12 w-12 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md text-white border border-white/20 sm:h-14 sm:w-14"
                                    >
                                        <X className="h-6 w-6" />
                                    </Button>
                                    
                                    <button 
                                        onClick={takePhoto}
                                        className="h-20 w-20 rounded-full bg-primary p-1 shadow-2xl active:scale-90 transition-transform group sm:h-24 sm:w-24"
                                    >
                                        <div className="h-full w-full rounded-full border-4 border-black/20 flex items-center justify-center">
                                            <Camera className="h-8 w-8 text-black" />
                                        </div>
                                    </button>

                                    {hasMultipleCameras && (
                                        <Button 
                                            variant="ghost" 
                                            size="icon" 
                                            onClick={handleSwitchCamera}
                                            className="h-12 w-12 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md text-white border border-white/20 sm:h-14 sm:w-14"
                                            title={facingMode === 'user' ? "Passer à la caméra arrière" : "Passer à la caméra selfie"}
                                        >
                                            <SwitchCamera className="h-6 w-6" />
                                        </Button>
                                    )}
                                </div>
                            )}
                        </>
                    )}

                    {capturedImage && (
                        <div className="w-full h-full relative flex flex-col items-center justify-center bg-[#090E1A]">
                            <img src={capturedImage} className="w-full h-full object-contain" alt="Aperçu" />
                            
                            <div className="absolute bottom-8 inset-x-0 flex items-center justify-center gap-4 z-50 px-6">
                                <Button 
                                    onClick={handleRetake}
                                    className="h-12 flex-1 rounded-2xl bg-white/10 hover:bg-white/20 backdrop-blur-md text-white border border-white/20 font-black uppercase text-[10px] sm:h-14"
                                >
                                    <RefreshCcw className="mr-2 h-4 w-4" /> Reprendre
                                </Button>
                                <Button 
                                    onClick={handleConfirm}
                                    className="h-12 flex-[1.5] rounded-2xl bg-primary hover:bg-[#A7E635] text-black font-black uppercase text-[10px] sm:h-14 shadow-2xl"
                                >
                                    Valider la photo
                                </Button>
                            </div>
                        </div>
                    )}
                </div>

                <div className="p-6 bg-[#111C2F] text-center">
                    <p className="text-[8px] font-black uppercase tracking-[0.3em] text-slate-500 flex items-center justify-center gap-2">
                        <ShieldCheck className="h-3 w-3 text-primary" /> Dossier Individuel Sécurisé Team Assistant
                    </p>
                </div>
            </DialogContent>
        </Dialog>
    );
}