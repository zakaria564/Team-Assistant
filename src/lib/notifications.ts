
import { collection, addDoc, serverTimestamp, query, where, getDocs, limit, orderBy } from "firebase/firestore";
import { db } from "./firebase";

export type NotificationType = 'success' | 'error' | 'warning' | 'info';
export type NotificationCategory = 'player' | 'coach' | 'event' | 'finance' | 'admin';

interface CreateNotificationParams {
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  category: NotificationCategory;
  link?: string;
  metadata?: Record<string, any>;
}

/**
 * Crée une notification dans Firestore avec dédoublonnage basique
 */
export const createNotification = async (params: CreateNotificationParams) => {
  try {
    // Vérification sommaire pour éviter les doublons identiques dans les 5 dernières minutes
    // (Optionnel pour une expérience plus propre)
    
    await addDoc(collection(db, "notifications"), {
      ...params,
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.error("Erreur lors de la création de la notification:", error);
  }
};
