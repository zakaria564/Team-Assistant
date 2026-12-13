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
    // On démarre par défaut sur la caméra arrière (environment) pour photographier les joueurs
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
                console.log("Track stopped:", track.label);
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
        
        // Délai de sécurité pour libérer le matériel (crucial sur iOS)
        await new Promise(resolve => setTimeout(resolve, 500));

        try {
            // 1. Détection des caméras réelles
            const devices = await navigator.mediaDevices.enumerateDevices();
            const videoDevices = devices.filter(d => d.kind === 'videoinput');
            setHasMultipleCameras(videoDevices.length > 1);

            // 2. Recherche d'un deviceId spécifique pour la caméra arrière si facingMode est 'environment'
            let constraints: MediaStreamConstraints = {
                audio: false,
                video: {
                    facingMode: { ideal: facingMode },
                    width: { ideal: 1280 },
                    height: { ideal: 960 }
                }
            };

            // Tentative agressive pour forcer l'arrière si facingMode est environment
            if (facingMode === 'environment') {
                const backCamera = videoDevices.find(d => 
                    d.label.toLowerCase().includes('back') || 
                    d.label.toLowerCase().includes('arrière') ||
                    d.label.toLowerCase().includes('rear')
                );
                
                if (backCamera) {
                    console.log("Forçage caméra arrière par ID:", backCamera.label);
                    constraints.video = {
                        deviceId: { exact: backCamera.deviceId },
                        width: { ideal: 1280 },
                        height: { ideal: 960 }
                    };
                }
            }

            let stream: MediaStream;
            try {
                stream = await navigator.mediaDevices.getUserMedia(constraints);
            } catch (firstErr) {
                console.warn("Échec contraintes idéales, passage en mode souple...", firstErr);
                // Fallback 1: Retrait des contraintes de résolution
                stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: facingMode },
                    audio: false
                });
            }

            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                streamRef.current = stream;
                
                // Attendre que les métadonnées soient chargées pour lancer la lecture
                videoRef.current.onloadedmetadata = () => {
                    videoRef.current?.play().catch(e => console.error("Play error:", e));
                    setIsLoading(false);
                };
            }
        } catch (err: any) {
            console.error("Camera access final error:", err);
            setError("Accès caméra impossible. Vérifiez les autorisations de votre navigateur.");
            setIsLoading(false);
        }
    }, [facingMode, stopStream]);

    useEffect(() => {
        if (isOpen) {
            startCamera();
        } else {
            stopStream();
            setCapturedImage(null);
        }
        return () => stopStream();
    }, [isOpen, startCamera, stopStream]);

    const handleSwitchCamera = () => {
        if (isLoading) return;
        setFacingMode(prev => prev === 'user' ? 'environment' : 'user');
    };

    const takePhoto = () => {
        if (!videoRef.current || !canvasRef.current || isLoading) return;
        
        const video = videoRef.current;
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        
        if (!context || video.readyState < 2) return;

        // On définit la taille de sortie cible (Format portrait 4/5 pour les licences)
        const targetWidth = 800;
        const targetHeight = 1000;
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        // CALCUL DU CROP (POUR ÉVITER LE CHANGEMENT DE ZOOM)
        // On doit capturer exactement ce que l'utilisateur voit dans le cadre object-cover
        const videoRatio = video.videoWidth / video.videoHeight;
        const targetRatio = targetWidth / targetHeight;

        let sourceWidth, sourceHeight, sourceX, sourceY;

        if (videoRatio > targetRatio) {
            // Vidéo trop large (paysage) : on coupe les côtés
            sourceHeight = video.videoHeight;
            sourceWidth = sourceHeight * targetRatio;
            sourceX = (video.videoWidth - sourceWidth) / 2;
            sourceY = 0;
        } else {
            // Vidéo trop haute (portrait étroit) : on coupe le haut/bas
            sourceWidth = video.videoWidth;
            sourceHeight = sourceWidth / targetRatio;
            sourceX = 0;
            sourceY = (video.videoHeight - sourceHeight) / 2;
        }

        context.save();
        
        // Effet miroir uniquement pour la caméra selfie
        if (facingMode === 'user') {
            context.translate(targetWidth, 0);
            context.scale(-1, 1);
        }

        // On dessine uniquement la partie centrale recadrée
        context.drawImage(
            video, 
            sourceX, sourceY, sourceWidth, sourceHeight, // Source
            0, 0, targetWidth, targetHeight             // Destination
        );
        
        context.restore();
        
        try {
            const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
            setCapturedImage(dataUrl);
            stopStream();
        } catch (e) {
            console.error("Error generating dataUrl:", e);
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
            <DialogContent className="max-w-md p-0 overflow-hidden bg-[#090E1A] border-none rounded-[40px] shadow-2xl" hideCloseButton>
                <DialogHeader className="p-6 md:p-8 pb-0 flex flex-row items-center justify-between text-white">
                    <DialogTitle className="text-xl font-black uppercase italic tracking-tighter text-white">
                        {title}
                    </DialogTitle>
                    <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full hover:bg-white/10 text-white">
                        <X className="h-6 w-6" />
                    </Button>
                </DialogHeader>

                <div className="relative aspect-[4/5] bg-black flex items-center justify-center overflow-hidden">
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
                                    <Loader2 className="h-10 w-10 animate-spin text-primary mb-4" />
                                    <p className="text-[10px] font-black uppercase tracking-widest text-white">Initialisation Caméra...</p>
                                </div>
                            )}

                            {error && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-30 p-8 text-center">
                                    <ShieldAlert className="h-12 w-12 text-red-500 mb-4" />
                                    <p className="text-white text-xs font-bold mb-6">{error}</p>
                                    <Button onClick={startCamera} className="bg-primary text-black font-black uppercase h-11 px-8 rounded-xl">
                                        Réessayer
                                    </Button>
                                </div>
                            )}

                            {!isLoading && !error && (
                                <div className="absolute bottom-8 inset-x-0 flex items-center justify-center gap-6 z-40 px-6">
                                    {hasMultipleCameras && (
                                        <Button 
                                            variant="ghost" 
                                            size="icon" 
                                            onClick={handleSwitchCamera}
                                            className="h-12 w-12 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md text-white border border-white/20"
                                            title="Changer de caméra"
                                        >
                                            <SwitchCamera className="h-6 w-6" />
                                        </Button>
                                    )}
                                    
                                    <button 
                                        onClick={takePhoto}
                                        className="h-20 w-20 rounded-full bg-primary p-1 shadow-2xl active:scale-90 transition-transform flex items-center justify-center"
                                    >
                                        <div className="h-full w-full rounded-full border-4 border-black/20 flex items-center justify-center">
                                            <Camera className="h-8 w-8 text-black" />
                                        </div>
                                    </button>

                                    <Button 
                                        variant="ghost" 
                                        size="icon" 
                                        onClick={onClose}
                                        className="h-12 w-12 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md text-white border border-white/20"
                                    >
                                        <X className="h-6 w-6" />
                                    </Button>
                                </div>
                            )}
                        </>
                    )}

                    {capturedImage && (
                        <div className="w-full h-full relative flex flex-col items-center justify-center bg-[#090E1A]">
                            <img src={capturedImage} className="w-full h-full object-cover" alt="Aperçu" />
                            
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
                        <ShieldCheck className="h-3 w-3 text-primary" /> Système Élite Team Assistant Pro
                    </p>
                </div>
            </DialogContent>
        </Dialog>
    );
}