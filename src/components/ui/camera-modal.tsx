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
        
        // Attente pour libérer le matériel
        await new Promise(resolve => setTimeout(resolve, 500));

        try {
            // Tentative 1 : Contrainte exacte pour la caméra arrière
            const constraints = {
                video: {
                    facingMode: facingMode === 'environment' ? { exact: 'environment' } : 'user',
                    width: { ideal: 1280 },
                    height: { ideal: 720 }
                },
                audio: false
            };

            let stream;
            try {
                stream = await navigator.mediaDevices.getUserMedia(constraints);
            } catch (err) {
                console.warn("Exact facingMode failed, falling back to ideal...", err);
                // Tentative 2 : Contrainte idéale (plus permissive)
                stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: facingMode },
                    audio: false
                });
            }

            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                streamRef.current = stream;
                
                try {
                    await videoRef.current.play();
                } catch (playErr) {
                    console.error("Video play failed:", playErr);
                }
                setIsLoading(false);
            }
        } catch (err) {
            console.error("Camera access error:", err);
            setError("Impossible d'activer la caméra arrière. Vérifiez les autorisations de votre navigateur.");
            setIsLoading(false);
        }
    }, [facingMode, stopStream]);

    useEffect(() => {
        if (isOpen) {
            navigator.mediaDevices.enumerateDevices()
                .then(devices => {
                    const videoDevices = devices.filter(d => d.kind === 'videoinput');
                    setHasMultipleCameras(videoDevices.length > 1);
                });
            startCamera();
        } else {
            stopStream();
            setCapturedImage(null);
        }
        return () => stopStream();
    }, [isOpen, startCamera, stopStream]);

    const handleSwitchCamera = () => {
        setIsLoading(true);
        setFacingMode(prev => prev === 'user' ? 'environment' : 'user');
    };

    const takePhoto = () => {
        if (!videoRef.current || !canvasRef.current || isLoading) return;
        
        const video = videoRef.current;
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        
        if (!context || video.readyState < 2) return;

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        if (facingMode === 'user') {
            context.translate(canvas.width, 0);
            context.scale(-1, 1);
        }

        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        try {
            const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
            setCapturedImage(dataUrl);
            stopStream();
        } catch (e) {
            console.error("Error capturing canvas:", e);
        }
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

                <div className="relative aspect-[3/4] md:aspect-video bg-black flex items-center justify-center overflow-hidden">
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
                                    <p className="text-[10px] font-black uppercase tracking-widest text-white">Initialisation du capteur...</p>
                                </div>
                            )}

                            {error && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-30 p-8 text-center">
                                    <ShieldAlert className="h-12 w-12 text-red-500 mb-4" />
                                    <p className="text-white text-xs font-bold mb-6">{error}</p>
                                    <div className="flex gap-4">
                                        <Button onClick={startCamera} className="bg-primary text-black font-black uppercase h-11 px-8 rounded-xl shadow-lg">
                                            Réessayer
                                        </Button>
                                        <Button variant="outline" onClick={handleSwitchCamera} className="border-white text-white font-black uppercase h-11 px-8 rounded-xl">
                                            Changer Caméra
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
                                        className="h-12 w-12 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md text-white border border-white/20"
                                    >
                                        <X className="h-6 w-6" />
                                    </Button>
                                    
                                    <button 
                                        onClick={takePhoto}
                                        className="h-20 w-20 rounded-full bg-primary p-1 shadow-2xl active:scale-90 transition-transform group"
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
                                            className="h-12 w-12 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md text-white border border-white/20"
                                            title="Basculer Caméra"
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
                                    className="h-12 flex-1 rounded-2xl bg-white/10 hover:bg-white/20 backdrop-blur-md text-white border border-white/20 font-black uppercase text-[10px]"
                                >
                                    <RefreshCcw className="mr-2 h-4 w-4" /> Reprendre
                                </Button>
                                <Button 
                                    onClick={handleConfirm}
                                    className="h-12 flex-[1.5] rounded-2xl bg-primary hover:bg-[#A7E635] text-black font-black uppercase text-[10px] shadow-2xl"
                                >
                                    Confirmer la photo
                                </Button>
                            </div>
                        </div>
                    )}
                </div>

                <canvas ref={canvasRef} className="hidden" />

                <div className="p-6 bg-[#111C2F] text-center border-t border-white/5">
                    <p className="text-[8px] font-black uppercase tracking-[0.3em] text-slate-500 flex items-center justify-center gap-2">
                        <ShieldCheck className="h-3 w-3 text-primary" /> Dossier Technique Élite Team Assistant
                    </p>
                </div>
            </DialogContent>
        </Dialog>
    );
}