import { Component, ElementRef, HostListener, computed, inject, output, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { Icon } from '../../components/icon/icon';
import { SearchBar } from '../../components/search-bar/search-bar';
import { UserRole } from '../../models';

interface TopNavLink {
  label: string;
  route: string;
  icon: string;
  children?: { label: string; route: string; icon: string }[];
}

const TOP_NAV_BY_ROLE: Record<UserRole, TopNavLink[]> = {
  PATIENT: [
    { label: 'Dashboard', route: '/dashboard', icon: 'dashboard' },
    { label: 'Rendez-vous', route: '/rendezvous', icon: 'calendar' },
    {
      label: 'Dossier',
      route: '/dossier',
      icon: 'folder',
      children: [
        { label: 'Mon historique médical', route: '/dossier/timeline', icon: 'clock' },
        { label: 'Mes analyses médicales', route: '/dossier/analyses', icon: 'activity' },
        { label: 'Scanner un document (OCR)', route: '/dossier/ocr', icon: 'upload' },
        { label: 'Mon QR Code médical', route: '/dossier/qr', icon: 'shield' },
      ],
    },
    { label: 'Facturation', route: '/facturation', icon: 'receipt' },
  ],
  MEDECIN: [
    { label: 'Dashboard', route: '/praticien/dashboard', icon: 'dashboard' },
    { label: 'Rendez-vous', route: '/praticien/rendezvous', icon: 'calendar' },
    {
      label: 'Dossier',
      route: '/praticien/dossiers',
      icon: 'folder',
      children: [
        { label: 'Historique des dossiers', route: '/praticien/dossiers/timeline', icon: 'clock' },
        { label: 'Analyses médicales', route: '/praticien/dossiers/analyses', icon: 'activity' },
        { label: 'Scanner un document', route: '/praticien/dossiers/ocr', icon: 'upload' },
        { label: 'Scanner QR médical', route: '/praticien/qr-scan', icon: 'shield' },
      ],
    },
    { label: 'Facturation', route: '/praticien/factures', icon: 'receipt' },
    { label: 'Tarifs', route: '/praticien/tarifs', icon: 'tag' },
  ],
  ADMIN: [
    { label: 'Dashboard', route: '/dashboard', icon: 'dashboard' },
    { label: 'Utilisateurs', route: '/identite', icon: 'users' },
    { label: 'Rendez-vous', route: '/rendezvous', icon: 'calendar' },
    { label: 'Facturation', route: '/facturation', icon: 'receipt' },
    { label: 'Cabinets', route: '/cabinets', icon: 'building' },
  ],
};

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive, Icon, SearchBar],
  template: `
    <header class="topbar">
      <div class="topbar-left">
        <button type="button" class="btn btn-ghost btn-icon mobile-menu-btn" (click)="openMobileMenu.emit()" aria-label="Ouvrir le menu">
          <app-icon name="menu" [size]="20" />
        </button>
        <div class="topbar-search">
          <app-search-bar
            [(value)]="globalSearch"
            [placeholder]="auth.activeRole() === 'MEDECIN' ? 'Rechercher un patient, une demande, un rendez-vous...' : 'Rechercher un médecin, rendez-vous, document...'"
            [compact]="true"
            (keydown.enter)="onGlobalSearch()"
          />
        </div>
        <nav class="top-quick-nav" aria-label="Navigation rapide">
          @for (link of quickLinks(); track link.route) {
            @if (link.children?.length) {
              <div class="dropdown-wrap">
                <button
                  type="button"
                  class="top-nav-link"
                  [class.active]="isTopDossierActive(link.route)"
                  (click)="toggleDossierMenu()"
                >
                  <app-icon [name]="link.icon" [size]="15" />
                  <span>{{ link.label }}</span>
                  <app-icon name="chevron-down" [size]="13" />
                </button>
                @if (dossierMenuOpen()) {
                  <div class="dropdown-panel top-dossier-panel">
                    @for (sub of link.children; track sub.route) {
                      <a [routerLink]="sub.route" routerLinkActive="active" class="top-dossier-item" (click)="closeAll()">
                        <app-icon [name]="sub.icon" [size]="15" />
                        <span>{{ sub.label }}</span>
                      </a>
                    }
                  </div>
                }
              </div>
            } @else {
              <a [routerLink]="link.route" routerLinkActive="active" class="top-nav-link">
                <app-icon [name]="link.icon" [size]="15" />
                <span>{{ link.label }}</span>
              </a>
            }
          }
        </nav>
      </div>

      <div class="topbar-right">
        <span class="pro-badge">
          <app-icon [name]="auth.activeRole() === 'MEDECIN' ? 'stethoscope' : auth.activeRole() === 'ADMIN' ? 'shield' : 'user'" [size]="14" />
          {{ auth.activeRoleLabel() }}
        </span>

        @if (auth.isDemoMode()) {
          <div class="demo-role-switch" title="Changer le rôle en mode aperçu">
            <span class="demo-pill">Démo</span>
            <select
              [value]="auth.activeRole()"
              (change)="switchRole($event)"
              aria-label="Rôle de démonstration"
            >
              <option value="PATIENT">Patient</option>
              <option value="MEDECIN">Praticien</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>
        }

        <div class="dropdown-wrap">
          <button
            type="button"
            class="btn btn-ghost btn-icon notif-btn"
            (click)="toggleNotifs()"
            aria-label="Notifications"
          >
            <app-icon name="bell" [size]="19" />
            @if (notifications.unreadCount() > 0) {
              <span class="notif-dot">{{ notifications.unreadCount() }}</span>
            }
          </button>
          @if (notifOpen()) {
            <div class="dropdown-panel notif-panel">
              <div class="dropdown-head">
                <strong>Notifications</strong>
                <button type="button" class="link-btn" (click)="notifications.markAllRead()">
                  Tout marquer lu
                </button>
              </div>
              <div class="notif-list">
                @if (notifications.inbox().length === 0) {
                  <div class="notif-empty">Aucune notification récente.</div>
                } @else {
                  @for (n of notifications.inbox(); track n.id) {
                    <button type="button" class="notif-item" [class.unread]="!n.read" (click)="notifications.markRead(n.id)">
                      <span class="notif-badge" [class]="'t-' + n.type"></span>
                      <span class="notif-body">
                        <strong>{{ n.title }}</strong>
                        <span>{{ n.message }}</span>
                        <small>{{ n.timestamp }}</small>
                      </span>
                    </button>
                  }
                }
              </div>
            </div>
          }
        </div>

        <div class="dropdown-wrap">
          <button type="button" class="profile-trigger" (click)="toggleProfile()" aria-label="Menu utilisateur">
            @if (auth.currentUser()?.photoUrl) {
              <img [src]="auth.currentUser()!.photoUrl!" alt="Photo de profil" class="avatar-img" />
            } @else {
              <span class="avatar avatar-sm">{{ auth.initials() }}</span>
            }
            <span class="profile-meta">
              <strong class="truncate">{{ auth.displayName() }}</strong>
              <small>{{ auth.activeRoleLabel() }}</small>
            </span>
            <app-icon name="chevron-down" [size]="15" />
          </button>
          @if (profileOpen()) {
            <div class="dropdown-panel profile-panel">
              <div class="dropdown-user-head">
                <strong>{{ auth.displayName() }}</strong>
                <span>{{ auth.currentUser()?.email }}</span>
              </div>
              <div class="dropdown-links">
                <a [routerLink]="auth.activeRole() === 'MEDECIN' ? '/praticien/profil' : '/identite/profil'" (click)="closeAll()">
                  <app-icon name="user" [size]="16" /> {{ auth.activeRole() === 'MEDECIN' ? 'Mon profil professionnel' : 'Mon profil' }}
                </a>
                <a routerLink="/parametres" (click)="closeAll()">
                  <app-icon name="settings" [size]="16" /> Paramètres
                </a>
                <div class="divider" style="margin:6px 0"></div>
                <button type="button" class="logout-item" (click)="logout()">
                  <app-icon name="logout" [size]="16" /> Déconnexion
                </button>
              </div>
            </div>
          }
        </div>
      </div>
    </header>
  `,
  styles: `
    .topbar{position:sticky;top:0;z-index:30;height:var(--ml-navbar-height);background:rgba(255,255,255,.94);backdrop-filter:blur(8px);border-bottom:1px solid var(--ml-border);padding:0 24px;display:flex;align-items:center;justify-content:space-between;gap:16px}
    .topbar-left{display:flex;align-items:center;gap:12px;flex:1;min-width:0}
    .topbar-search{flex:1;max-width:340px;min-width:160px}
    .top-quick-nav{display:flex;align-items:center;gap:4px;margin-left:8px;padding:4px;border-radius:12px;background:#10264b;box-shadow:0 4px 12px rgba(16,38,75,.16)}
    .top-nav-link{display:inline-flex;align-items:center;gap:6px;padding:6px 11px;border-radius:8px;border:none;background:transparent;font:500 .82rem var(--ml-font-sans);color:#dce7f7;text-decoration:none;white-space:nowrap;cursor:pointer;transition:all var(--ml-transition)}
    .top-nav-link:hover{background:rgba(255,255,255,.12);color:#fff;text-decoration:none}
    .top-nav-link.active{background:#12b8b0;color:#fff;font-weight:600;box-shadow:0 2px 8px rgba(18,184,176,.35)}
    .top-dossier-panel{left:0;right:auto;min-width:230px;padding:6px;display:flex;flex-direction:column;gap:2px}
    .top-dossier-item{display:flex;align-items:center;gap:9px;padding:8px 10px;border-radius:8px;color:var(--ml-navy);font-size:.83rem;font-weight:500;text-decoration:none}
    .top-dossier-item:hover{background:var(--ml-bg);text-decoration:none}
    .top-dossier-item.active{background:var(--ml-turquoise-soft);color:var(--ml-turquoise-dark);font-weight:600}
    @media(max-width:1280px){.top-quick-nav{display:none}}
    .topbar-right{display:flex;align-items:center;gap:10px;flex-shrink:0}
    .mobile-menu-btn{display:none}
    .pro-badge{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:var(--ml-turquoise-soft);color:var(--ml-turquoise-dark);font-size:.75rem;font-weight:700}
    .demo-role-switch{display:inline-flex;align-items:center;gap:6px;padding:4px 8px 4px 6px;border-radius:999px;background:var(--ml-violet-soft);border:1px solid #d9d4fb}
    .demo-role-switch select{border:none;background:transparent;font:600 .78rem var(--ml-font-sans);color:var(--ml-navy);cursor:pointer}
    .demo-role-switch select:focus{outline:none}
    .dropdown-wrap{position:relative}
    .notif-btn{position:relative;color:var(--ml-navy)}
    .notif-dot{position:absolute;top:2px;right:2px;min-width:17px;height:17px;padding:0 4px;border-radius:999px;background:var(--ml-danger);color:#fff;font-size:.65rem;font-weight:700;display:flex;align-items:center;justify-content:center;border:2px solid #fff}
    .profile-trigger{display:flex;align-items:center;gap:9px;padding:5px 10px 5px 5px;border-radius:999px;border:1px solid var(--ml-border);background:var(--ml-surface);cursor:pointer;color:var(--ml-navy);transition:all var(--ml-transition)}
    .profile-trigger:hover{border-color:var(--ml-border-strong);background:var(--ml-surface-alt)}
    .avatar-img{width:30px;height:30px;border-radius:50%;object-fit:cover}
    .profile-meta{display:flex;flex-direction:column;align-items:flex-start;line-height:1.2;max-width:140px}
    .profile-meta strong{font-size:.82rem;font-weight:600}
    .profile-meta small{font-size:.7rem;color:var(--ml-text-muted)}
    .dropdown-panel{position:absolute;top:calc(100% + 8px);right:0;background:var(--ml-surface);border:1px solid var(--ml-border);border-radius:var(--ml-radius-md);box-shadow:var(--ml-shadow-md);z-index:50;animation:ml-fade-in .14s ease-out}
    .notif-panel{width:330px;max-width:calc(100vw - 24px)}.profile-panel{width:240px}
    .dropdown-head{display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid var(--ml-border);font-size:.88rem}
    .link-btn{background:none;border:none;color:var(--ml-turquoise-dark);font-size:.76rem;font-weight:600;cursor:pointer}
    .notif-list{max-height:300px;overflow-y:auto}
    .notif-empty{padding:20px;text-align:center;color:var(--ml-text-muted);font-size:.82rem}
    .notif-item{width:100%;text-align:left;background:none;border:none;display:flex;align-items:flex-start;gap:10px;padding:12px 16px;cursor:pointer;border-bottom:1px solid var(--ml-border)}
    .notif-item:last-child{border-bottom:none}.notif-item.unread{background:#f6fbff}.notif-item:hover{background:var(--ml-bg)}
    .notif-badge{width:8px;height:8px;border-radius:50%;margin-top:6px;flex-shrink:0;background:var(--ml-info)}
    .t-success{background:var(--ml-success)}.t-warning{background:var(--ml-warning)}.t-error{background:var(--ml-danger)}
    .notif-body{display:flex;flex-direction:column;gap:2px;font-size:.8rem}.notif-body strong{color:var(--ml-navy)}.notif-body span{color:var(--ml-text-secondary)}.notif-body small{color:var(--ml-text-muted);font-size:.72rem}
    .dropdown-user-head{padding:13px 16px;border-bottom:1px solid var(--ml-border);display:flex;flex-direction:column;gap:2px}.dropdown-user-head strong{font-size:.86rem}.dropdown-user-head span{font-size:.76rem;color:var(--ml-text-muted);overflow:hidden;text-overflow:ellipsis}
    .dropdown-links{padding:8px;display:flex;flex-direction:column;gap:2px}
    .dropdown-links a,.logout-item{display:flex;align-items:center;gap:9px;width:100%;padding:9px 10px;border-radius:8px;border:none;background:none;color:var(--ml-navy);font:500 .85rem var(--ml-font-sans);text-decoration:none;cursor:pointer;text-align:left}
    .dropdown-links a:hover{background:var(--ml-bg);text-decoration:none}.logout-item{color:var(--ml-danger)}.logout-item:hover{background:var(--ml-danger-soft)}
    @media(max-width:1024px){.mobile-menu-btn{display:inline-flex}.topbar{padding:0 14px}}
    @media(max-width:680px){.topbar-search,.profile-meta,.pro-badge{display:none}}
  `,
})
export class Navbar {
  readonly auth = inject(AuthService);
  readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly elRef = inject(ElementRef);

  readonly openMobileMenu = output<void>();

  readonly globalSearch = signal('');
  readonly notifOpen = signal(false);
  readonly profileOpen = signal(false);
  readonly dossierMenuOpen = signal(false);
  readonly quickLinks = computed(() => TOP_NAV_BY_ROLE[this.auth.activeRole()]);

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.elRef.nativeElement.contains(event.target)) {
      this.closeAll();
    }
  }

  toggleNotifs(): void {
    this.profileOpen.set(false);
    this.dossierMenuOpen.set(false);
    if (!this.notifOpen() && !this.auth.isDemoMode()) {
      this.notifications.refreshInbox();
    }
    this.notifOpen.update((v) => !v);
  }

  toggleProfile(): void {
    this.notifOpen.set(false);
    this.dossierMenuOpen.set(false);
    this.profileOpen.update((v) => !v);
  }

  toggleDossierMenu(): void {
    this.notifOpen.set(false);
    this.profileOpen.set(false);
    this.dossierMenuOpen.update((v) => !v);
  }

  isTopDossierActive(baseRoute: string): boolean {
    const url = this.router.url.split('?')[0];
    return url === baseRoute || url.startsWith(baseRoute + '/') || url.startsWith('/praticien/qr-scan');
  }

  closeAll(): void {
    this.notifOpen.set(false);
    this.profileOpen.set(false);
    this.dossierMenuOpen.set(false);
  }

  switchRole(event: Event): void {
    const role = (event.target as HTMLSelectElement).value as UserRole;
    this.auth.switchDemoRole(role);
    this.notifications.info(`Aperçu basculé sur le rôle ${this.auth.activeRoleLabel()}.`, 'Mode aperçu');
    this.router.navigate([role === 'MEDECIN' ? '/praticien/dashboard' : '/dashboard']);
  }

  onGlobalSearch(): void {
    const q = this.globalSearch().trim();
    if (!q) return;
    const target = this.auth.activeRole() === 'MEDECIN' ? '/praticien/rendezvous' : '/rendezvous';
    this.router.navigate([target], { queryParams: { q } });
  }

  logout(): void {
    this.closeAll();
    this.auth.logout();
    this.notifications.clearInbox();
    this.notifications.info('Vous avez été déconnecté.', 'Session terminée');
    this.router.navigate(['/auth/login']);
  }
}
