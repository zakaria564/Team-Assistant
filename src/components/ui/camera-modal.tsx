"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { 
    Camera, 
    RotateCw, 
    X, 
    Check, 
    RefreshCcw, 
    Loader2, 
    ShieldAlert, 
    Image as ImageIcon,
    SwitchCamera,
    ShieldCheck
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

interface CameraModalProps {
    isOpen: boolean;
    onClose: () => void;
    onCapture: (dataUrl: string) => void;
    title?: string;
}

export function CameraModal({ isOpen, onClose, onCapture, title = "Capture Photo" }: CameraModalProps) {
    const [stream, setStream] = useState<MediaStream | null>(null);
    const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
    const [capturedImage, setCapturedImage] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [availableCameras, setAvailableCameras] = useState<MediaDeviceInfo[]>([]);
    
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const { toast } = useToast();

    // 1. Detect available cameras
    const detectCameras = useCallback(async () => {
        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            const videoDevices = devices.filter(device => device.kind === 'videoinput');
            setAvailableCameras(videoDevices);
        } catch (e) {
            console.error("Camera enumeration failed:", e);
        }
    }, []);

    // 2. Stop existing stream
    const stopStream = useCallback(() => {
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
            setStream(null);
        }
        if (videoRef.current) {
            videoRef.current.srcObject = null;
        }
    }, [stream]);

    // 3. Start camera stream
    const startCamera = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        stopStream();

        const constraints = {
            video: {
                facingMode: { ideal: facingMode },
                width: { ideal: 1280 },
                height: { ideal: 720 }
            },
            audio: false
        };

        try {
            const newStream = await navigator.mediaDevices.getUserMedia(constraints);
            if (videoRef.current) {
                videoRef.current.srcObject = newStream;
                setStream(newStream);
                // Safari fix: force play
                try { await videoRef.current.play(); } catch(e) {}
            }
            setIsLoading(false);
        } catch (err: any) {
            console.error("Camera start error:", err);
            let msg = "Impossible d'accéder à la caméra.";
            if (err.name === 'NotAllowedError') msg = "Permission caméra refusée.";
            else if (err.name === 'NotFoundError') msg = "Aucune caméra détectée.";
            setError(msg);
            setIsLoading(false);
        }
    }, [facingMode, stopStream]);

    // Initialize when modal opens
    useEffect(() => {
        if (isOpen) {
            detectCameras();
            startCamera();
        } else {
            stopStream();
            setCapturedImage(null);
        }
        return () => stopStream();
    }, [isOpen, facingMode, startCamera, detectCameras, stopStream]);

    const handleSwitchCamera = () => {
        setFacingMode(prev => prev === 'user' ? 'environment' : 'user');
    };

    const takePhoto = async () => {
        if (!videoRef.current || !canvasRef.current) return;
        
        const video = videoRef.current;
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        
        if (!context) return;

        // Use high resolution for capture
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        // Mirror fix for selfie
        if (facingMode === 'user') {
            context.translate(canvas.width, 0);
            context.scale(-1, 1);
        }

        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        // Reset transform
        context.setTransform(1, 0, 0, 1, 0, 0);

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
                    {/* Active Camera View */}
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
                                    <p className="text-[10px] font-black uppercase tracking-widest text-white">Initialisation du flux...</p>
                                </div>
                            )}

                            {error && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-30 p-10 text-center">
                                    <ShieldAlert className="h-16 w-16 text-red-500 mb-6" />
                                    <h3 className="text-xl font-black text-white uppercase italic mb-2">Erreur Caméra</h3>
                                    <p className="text-slate-400 text-sm font-bold mb-8">{error}</p>
                                    <Button onClick={startCamera} className="bg-primary text-black font-black uppercase h-12 px-8 rounded-xl">
                                        <RefreshCcw className="mr-2 h-4 w-4" /> Réessayer
                                    </Button>
                                </div>
                            )}

                            {/* Camera Controls */}
                            {!isLoading && !error && (
                                <div className="absolute bottom-8 inset-x-0 flex items-center justify-center gap-8 z-40">
                                    {availableCameras.length > 1 && (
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

                    {/* Captured Image Preview */}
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
                                    <Check className="mr-2 h-5 w-5" /> Confirmer la photo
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