"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { 
    Camera, 
    X, 
    Check, 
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
            streamRef.current.getTracks().forEach(track => track.stop());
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

        // On essaie d'abord avec des réglages idéaux, puis on simplifie si ça échoue
        const constraints = [
            { video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
            { video: { facingMode: facingMode }, audio: false },
            { video: true, audio: false }
        ];

        let lastErr = null;
        for (const constraint of constraints) {
            try {
                const newStream = await navigator.mediaDevices.getUserMedia(constraint);
                if (videoRef.current) {
                    videoRef.current.srcObject = newStream;
                    streamRef.current = newStream;
                    
                    // Attendre un court instant pour Safari
                    await new Promise(resolve => setTimeout(resolve, 150));
                    await videoRef.current.play();
                    
                    setIsLoading(false);
                    return; // Succès
                }
            } catch (err) {
                lastErr = err;
                console.warn("Échec contrainte caméra, essai suivant...", err);
            }
        }

        // Si tout a échoué
        console.error("Camera start error:", lastErr);
        let msg = "Accès caméra impossible.";
        if (lastErr instanceof DOMException) {
            if (lastErr.name === 'NotAllowedError') msg = "Permission caméra refusée par le navigateur.";
            else if (lastErr.name === 'NotFoundError') msg = "Aucune caméra détectée sur cet appareil.";
        }
        setError(msg);
        setIsLoading(false);
    }, [facingMode, stopStream]);

    // Détection des caméras
    useEffect(() => {
        if (isOpen) {
            navigator.mediaDevices.enumerateDevices()
                .then(devices => {
                    const videoDevices = devices.filter(d => d.kind === 'videoinput');
                    setHasMultipleCameras(videoDevices.length > 1);
                })
                .catch(() => setHasMultipleCameras(false));
                
            startCamera();
        } else {
            stopStream();
            setCapturedImage(null);
        }
        return () => stopStream();
    }, [isOpen, facingMode, startCamera, stopStream]);

    const handleSwitchCamera = () => {
        setFacingMode(prev => prev === 'user' ? 'environment' : 'user');
    };

    const takePhoto = () => {
        if (!videoRef.current || !canvasRef.current) return;
        
        const video = videoRef.current;
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        
        if (!context) return;

        // Capture à la résolution réelle de la vidéo
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        // Effet miroir uniquement pour la caméra selfie
        if (facingMode === 'user') {
            context.translate(canvas.width, 0);
            context.scale(-1, 1);
        }

        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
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
                                    <p className="text-[10px] font-black uppercase tracking-widest text-white">Lancement caméra...</p>
                                </div>
                            )}

                            {error && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-30 p-10 text-center">
                                    <ShieldAlert className="h-16 w-16 text-red-500 mb-6" />
                                    <h3 className="text-xl font-black text-white uppercase italic mb-2">Erreur Caméra</h3>
                                    <p className="text-slate-400 text-sm font-bold mb-8">{error}</p>
                                    <Button onClick={startCamera} className="bg-primary text-black font-black uppercase h-12 px-8 rounded-xl">
                                        Réessayer
                                    </Button>
                                </div>
                            )}

                            {!isLoading && !error && (
                                <div className="absolute bottom-8 inset-x-0 flex items-center justify-center gap-8 z-40">
                                    {hasMultipleCameras && (
                                        <Button 
                                            variant="ghost" 
                                            size="icon" 
                                            onClick={handleSwitchCamera}
                                            className="h-14 w-14 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md text-white border border-white/20"
                                        >
                                            <SwitchCamera className="h-6 w-6" />
                                        </Button>
                                    )}
                                    
                                    <button 
                                        onClick={takePhoto}
                                        className="h-20 w-20 rounded-full bg-primary p-1 shadow-2xl active:scale-90 transition-transform group"
                                    >
                                        <div className="h-full w-full rounded-full border-4 border-black/20 flex items-center justify-center">
                                            <Camera className="h-8 w-8 text-black" />
                                        </div>
                                    </button>

                                    <Button 
                                        variant="ghost" 
                                        size="icon" 
                                        onClick={onClose}
                                        className="h-14 w-14 rounded-full bg-red-500/10 hover:bg-red-500/20 backdrop-blur-md text-red-500 border border-red-500/20"
                                    >
                                        <X className="h-6 w-6" />
                                    </Button>
                                </div>
                            )}
                        </>
                    )}

                    {capturedImage && (
                        <div className="w-full h-full relative flex flex-col items-center justify-center bg-[#090E1A]">
                            <img src={capturedImage} className="w-full h-full object-contain" alt="Capture" />
                            
                            <div className="absolute bottom-8 inset-x-0 flex items-center justify-center gap-4 z-50">
                                <Button 
                                    onClick={handleRetake}
                                    className="h-14 rounded-2xl bg-white/10 hover:bg-white/20 backdrop-blur-md text-white border border-white/20 font-black uppercase text-[10px] px-8"
                                >
                                    <RefreshCcw className="mr-2 h-4 w-4" /> Reprendre
                                </Button>
                                <Button 
                                    onClick={handleConfirm}
                                    className="h-14 rounded-2xl bg-primary hover:bg-[#A7E635] text-black font-black uppercase text-[10px] px-12 shadow-2xl"
                                >
                                    Confirmer la photo
                                </Button>
                            </div>
                        </div>
                    )}
                </div>

                <canvas ref={canvasRef} className="hidden" />
                
                <div className="p-6 bg-[#111C2F] text-center">
                    <p className="text-[8px] font-black uppercase tracking-[0.3em] text-slate-500 flex items-center justify-center gap-2">
                        <ShieldCheck className="h-3 w-3 text-primary" /> Système Élite Team Assistant Pro
                    </p>
                </div>
            </DialogContent>
        </Dialog>
    );
}