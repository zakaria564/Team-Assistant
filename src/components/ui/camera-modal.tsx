"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { 
    Camera, 
    X, 
    RefreshCcw, 
    Loader2, 
    ShieldAlert, 
    SwitchCamera,
    ShieldCheck,
    Shield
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
    const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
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
        stopStream();

        // Séquence de tentatives de contraintes de la plus exigeante à la plus basique
        const constraintsList = [
            { video: { facingMode: { ideal: facingMode }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false },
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
                    
                    // Attente forcée pour l'initialisation matérielle (crucial sur iOS)
                    await new Promise(resolve => setTimeout(resolve, 200));
                    await videoRef.current.play();
                    
                    setIsLoading(false);
                    return; // Succès
                }
            } catch (err) {
                lastErr = err;
                console.warn("Échec contrainte caméra, tentative suivante...", err);
            }
        }

        console.error("Camera access failed:", lastErr);
        let msg = "Impossible d'accéder à la caméra.";
        if (lastErr instanceof DOMException) {
            if (lastErr.name === 'NotAllowedError') msg = "Permission refusée. Veuillez autoriser la caméra dans vos réglages.";
            else if (lastErr.name === 'NotFoundError') msg = "Aucune caméra détectée.";
        }
        setError(msg);
        setIsLoading(false);
    }, [facingMode, stopStream]);

    // Détection initiale et gestion du cycle de vie
    useEffect(() => {
        if (isOpen) {
            // Détecter si l'appareil a plusieurs caméras
            navigator.mediaDevices.enumerateDevices()
                .then(devices => {
                    const videoDevices = devices.filter(d => d.kind === 'videoinput');
                    setHasMultipleCameras(videoDevices.length > 1);
                })
                .catch(() => setHasMultipleCameras(true)); // Par défaut on propose le bouton sur mobile
                
            startCamera();
        } else {
            stopStream();
            setCapturedImage(null);
        }
        return () => stopStream();
    }, [isOpen, startCamera, stopStream]);

    const handleSwitchCamera = () => {
        setFacingMode(prev => prev === 'user' ? 'environment' : 'user');
        // Le changement de facingMode déclenchera startCamera via les dépendances du useCallback
    };

    const takePhoto = () => {
        if (!videoRef.current || !canvasRef.current) return;
        
        const video = videoRef.current;
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        
        if (!context) return;

        // Capture à la résolution native du flux
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        // Effet miroir uniquement pour le selfie
        if (facingMode === 'user') {
            context.translate(canvas.width, 0);
            context.scale(-1, 1);
        }

        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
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
            <DialogContent className="max-w-2xl p-0 overflow-hidden bg-[#090E1A] border-none rounded-[40px] shadow-2xl">
                <DialogHeader className="p-6 md:p-8 pb-0 flex flex-row items-center justify-between text-white border-b border-white/5">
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
                                    <p className="text-[10px] font-black uppercase tracking-widest text-white">Chargement du flux...</p>
                                </div>
                            )}

                            {error && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-30 p-10 text-center">
                                    <ShieldAlert className="h-16 w-16 text-red-500 mb-6" />
                                    <h3 className="text-xl font-black text-white uppercase italic mb-2">Accès Caméra Échoué</h3>
                                    <p className="text-slate-400 text-sm font-bold mb-8">{error}</p>
                                    <Button onClick={startCamera} className="bg-primary text-black font-black uppercase h-12 px-8 rounded-xl">
                                        Réessayer la connexion
                                    </Button>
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
                                            title={facingMode === 'user' ? "Caméra Arrière" : "Caméra Selfie"}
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
                            <img src={capturedImage} className="w-full h-full object-contain" alt="Capture" />
                            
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

                <canvas ref={canvasRef} className="hidden" />
                
                <div className="p-6 bg-[#111C2F] text-center">
                    <p className="text-[8px] font-black uppercase tracking-[0.3em] text-slate-500 flex items-center justify-center gap-2">
                        <ShieldCheck className="h-3 w-3 text-primary" /> Dossier Individuel Sécurisé Team Assistant
                    </p>
                </div>
            </DialogContent>
        </Dialog>
    );
}