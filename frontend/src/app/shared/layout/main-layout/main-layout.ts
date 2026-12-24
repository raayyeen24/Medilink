import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { STORAGE_KEYS } from '../../../core/constants';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { Icon } from '../../components/icon/icon';
import { Navbar } from '../navbar/navbar';
import { Sidebar } from '../sidebar/sidebar';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, RouterLink, Sidebar, Navbar, Icon],
  template: `
    <div class="shell" [class.sidebar-collapsed]="sidebarCollapsed()" [class.praticien-theme]="auth.activeRole() === 'MEDECIN'">
      <app-sidebar
        [collapsed]="sidebarCollapsed()"
        [mobileOpen]="mobileMenuOpen()"
        (toggleCollapse)="toggleSidebar()"
        (closeMobile)="mobileMenuOpen.set(false)"
      />
      <div class="shell-main">
        <app-navbar (openMobileMenu)="mobileMenuOpen.set(true)" />
        <main class="shell-content fade-in">
          @if (auth.isDemoMode()) {
            <div class="demo-banner">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="demo-pill">Mode aperçu</span>
                <span>
                  Vous naviguez avec des <strong>données de démonstration</strong> (API Gateway non connectée à une session JWT réelle).
                </span>
              </div>
              <a routerLink="/auth/login" class="btn btn-secondary btn-sm">
                <app-icon name="lock" [size]="14" />
                Connexion réelle
              </a>
            </div>
          }
          <router-outlet />
        </main>
        <footer class="shell-footer">
          <span>© 2026 MediLink — {{ auth.activeRole() === 'MEDECIN' ? 'Espace Professionnel Praticien' : 'Plateforme SaaS Médicale' }}</span>
          <span class="text-muted">Passerelle API : localhost:8080</span>
        </footer>
      </div>
    </div>
  `,
  styles: `
    .shell { min-height: 100vh; display: flex; background: var(--ml-bg); }
    .shell.praticien-theme { background: #f1f5f9; }
    .shell-main {
      flex: 1; min-width: 0;
      margin-left: var(--ml-sidebar-width);
      display: flex; flex-direction: column;
      min-height: 100vh;
      transition: margin-left var(--ml-transition);
    }
    .shell.sidebar-collapsed .shell-main { margin-left: var(--ml-sidebar-collapsed); }
    .shell-content { flex: 1; padding: 24px 28px 32px; max-width: 1480px; width: 100%; margin: 0 auto; }
    .shell-footer {
      padding: 14px 28px;
      border-top: 1px solid var(--ml-border);
      font-size: 0.78rem; color: var(--ml-text-muted);
      display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
    }
    @media (max-width: 1024px) {
      .shell-main, .shell.sidebar-collapsed .shell-main { margin-left: 0; }
      .shell-content { padding: 18px 16px 28px; }
      .shell-footer { padding: 12px 16px; }
    }
  `,
})
export class MainLayout implements OnInit {
  readonly auth = inject(AuthService);
  private readonly notifications = inject(NotificationService);

  readonly sidebarCollapsed = signal(this.readCollapsed());
  readonly mobileMenuOpen = signal(false);

  ngOnInit(): void {
    if (this.auth.isDemoMode()) {
      this.notifications.loadDemoInbox();
    } else if (this.auth.isAuthenticated()) {
      this.notifications.refreshInbox();
    }
  }

  toggleSidebar(): void {
    const next = !this.sidebarCollapsed();
    this.sidebarCollapsed.set(next);
    try {
      localStorage.setItem(STORAGE_KEYS.sidebarCollapsed, String(next));
    } catch {
      // ignore
    }
  }

  private readCollapsed(): boolean {
    try {
      return localStorage.getItem(STORAGE_KEYS.sidebarCollapsed) === 'true';
    } catch {
      return false;
    }
  }
}
