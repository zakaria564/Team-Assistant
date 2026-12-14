import { storage } from "./firebase";
import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";

/**
 * Uploads a base64 or DataURL image to Firebase Storage and returns the download URL
 */
export async function uploadBase64Image(base64Data: string, path: string): Promise<string> {
    try {
        if (!base64Data || !base64Data.startsWith('data:')) {
            return base64Data; // Already a URL or empty
        }

        // Extract mime type (e.g., image/jpeg)
        const mimeMatch = base64Data.match(/^data:([^;]+);base64,/);
        const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

        // Convert base64 to blob
        const res = await fetch(base64Data);
        if (!res.ok) throw new Error("Impossible de traiter les données de l'image.");
        const blob = await res.blob();

        const storageRef = ref(storage, path);
        
        // Upload with explicit content type metadata to avoid storage/unknown errors
        const snapshot = await uploadBytes(storageRef, blob, {
            contentType: mimeType,
            customMetadata: {
                'uploadedAt': new Date().toISOString()
            }
        });

        const downloadURL = await getDownloadURL(snapshot.ref);
        return downloadURL;
    } catch (error: any) {
        console.error("Firebase Storage Upload Error:", error);
        
        // Handle specific Firebase error codes
        if (error.code === 'storage/unauthorized') {
            throw new Error("Accès refusé à Firebase Storage. Vérifiez vos règles de sécurité.");
        }
        if (error.code === 'storage/unknown') {
            throw new Error("Erreur Storage inconnue. Assurez-vous que Firebase Storage est activé dans votre console Firebase.");
        }
        
        throw error;
    }
}

/**
 * Deletes an image from storage if given a full URL
 */
export async function deleteImageFromStorage(url: string) {
    if (!url || !url.includes('firebasestorage.googleapis.com')) return;
    try {
        const fileRef = ref(storage, url);
        await deleteObject(fileRef);
    } catch (e) {
        console.error("Error deleting image:", e);
    }
}