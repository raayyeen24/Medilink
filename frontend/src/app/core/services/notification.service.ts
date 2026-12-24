import { Injectable, inject, signal } from '@angular/core';
import { AppNotification } from '../../shared/models';
import { API_ENDPOINTS } from '../constants';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly api = inject(ApiService);

  private readonly _toasts = signal<AppNotification[]>([]);
  readonly toasts = this._toasts.asReadonly();

  private readonly _inbox = signal<AppNotification[]>([]);
  readonly inbox = this._inbox.asReadonly();

  unreadCount(): number {
    return this._inbox().filter((n) => !n.read).length;
  }

  refreshInbox(): void {
    this.api.get<AppNotification[]>(API_ENDPOINTS.notifications.base, undefined, true).subscribe({
      next: (list) => {
        this._inbox.set(
          list.map((n) => ({
            ...n,
            timestamp: n.createdAt ? this.formatRelative(n.createdAt) : n.timestamp || 'À l’instant',
          }))
        );
      },
      error: () => {
        // Ignore silently when unauthenticated or service unavailable
      },
    });
  }

  loadDemoInbox(): void {
    this._inbox.set([
      {
        id: 'n1',
        type: 'info',
        title: 'Rappel de rendez-vous',
        message: 'Consultation de cardiologie confirmée demain à 10h30.',
        timestamp: 'Il y a 15 min',
        read: false,
      },
      {
        id: 'n2',
        type: 'success',
        title: 'Document médical disponible',
        message: 'Résultats d’analyses sanguines ajoutés au dossier.',
        timestamp: 'Il y a 2 h',
        read: false,
      },
    ]);
  }

  clearInbox(): void {
    this._inbox.set([]);
  }

  show(
    type: AppNotification['type'],
    message: string,
    title?: string,
    durationMs = 4500
  ): void {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    this._toasts.update((list) => [...list, { id, type, title, message }]);
    if (durationMs > 0) {
      setTimeout(() => this.dismiss(id), durationMs);
    }
  }

  success(message: string, title = 'Succès'): void {
    this.show('success', message, title);
  }

  error(message: string, title = 'Erreur'): void {
    this.show('error', message, title, 6000);
  }

  warning(message: string, title = 'Attention'): void {
    this.show('warning', message, title, 5000);
  }

  info(message: string, title = 'Information'): void {
    this.show('info', message, title);
  }

  dismiss(id: string): void {
    this._toasts.update((list) => list.filter((t) => t.id !== id));
  }

  markAllRead(): void {
    this._inbox.update((list) => list.map((n) => ({ ...n, read: true })));
    this.api.patch<void>(API_ENDPOINTS.notifications.readAll, {}).subscribe({ error: () => {} });
  }

  markRead(id: string): void {
    this._inbox.update((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n)));
    if (!id.startsWith('n')) {
      this.api.patch<AppNotification>(API_ENDPOINTS.notifications.read(id), {}).subscribe({ error: () => {} });
    }
  }

  private formatRelative(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
}
