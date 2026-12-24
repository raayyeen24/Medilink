# MediLink — Frontend Angular

Interface SaaS médicale commune pour l'ensemble des microservices **MediLink**.

## Stack technique

- **Angular 22.3** (standalone components, signals, control flow `@if`/`@for`, lazy loading)
- **TypeScript 6.0**
- **Vitest 5.0** (tests unitaires)
- **Design System** custom (`src/styles.css`) — Navy `#10264B`, Turquoise `#12B8B0`, Background `#F4F7FC`, Violet `#7767E8`, Blanc `#FFFFFF`
- **Icônes SVG inline** (`app-icon`) sans dépendance CDN externe

## Installation & Lancement

```bash
cd frontend
npm install
npm start        # http://localhost:4200
```

Autres commandes :

```bash
npm run build    # Build production (dist/frontend)
npm test         # Tests unitaires Vitest
```

## Architecture des dossiers

```text
frontend/src/app/
├── core/
│   ├── constants.ts                 # Endpoints API Gateway, labels rôles, constantes
│   ├── guards/
│   │   ├── auth.guard.ts            # Protection des routes authentifiées
│   │   └── role.guard.ts            # Contrôle d'accès par rôle (PATIENT/MEDECIN/ADMIN)
│   ├── interceptors/
│   │   ├── auth.interceptor.ts      # Injection du Bearer JWT vers l'API Gateway
│   │   └── error.interceptor.ts     # Gestion centralisée des erreurs HTTP (support X-Silent-Error)
│   └── services/
│       ├── api.service.ts           # Wrapper HttpClient vers http://localhost:8080/api
│       ├── auth.service.ts          # Auth réelle (/api/auth/*) + mode aperçu UI séparé
│       ├── demo-data.service.ts     # Données fictives clairement identifiées
│       └── notification.service.ts  # Toasts et centre de notifications
├── shared/
│   ├── layout/
│   │   ├── main-layout/             # Layout commun Sidebar + Navbar + Footer
│   │   ├── sidebar/                 # Navigation rétractable & filtrée par rôle
│   │   └── navbar/                  # Recherche, notifications, profil, déconnexion
│   ├── components/
│   │   ├── icon/                    # Icônes SVG réutilisables
│   │   ├── stat-card/               # Cartes KPI
│   │   ├── data-table/              # Tableau réutilisable avec pagination
│   │   ├── status-badge/            # Badges sémantiques
│   │   ├── search-bar/              # Barre de recherche avec reset
│   │   ├── page-header/             # Titre, description, breadcrumb, actions
│   │   ├── confirmation-dialog/     # Modale de confirmation
│   │   └── toast-container/         # Notifications flottantes
│   └── models/index.ts              # Types TypeScript alignés sur les DTO Backend
└── features/
    ├── auth/                        # Login, Register, Mot de passe oublié
    ├── dashboard/                   # 3 dashboards distincts : Patient, Praticien, Admin
    ├── identite/                    # Gestion des utilisateurs, rôles et profil
    ├── rendezvous/                  # Liste, calendrier, réservation, disponibilités
    ├── dossier/                     # Documents médicaux & upload GridFS (drag & drop, aperçu)
    ├── facturation/                 # Factures, détails, historique des paiements
    ├── cabinets/                    # Cabinets, locaux, équipements
    ├── administration/              # Supervision microservices, matrice rôles, journal
    └── parametres/                  # Préférences et infos Gateway
```

## Configuration API Gateway

Toutes les communications passent exclusivement par l'API Gateway (`src/environments/environment.ts` et `environment.development.ts`) :

```ts
apiUrl: 'http://localhost:8080/api'
```

Aucun composant n'appelle directement les ports `8081` à `8085`.

## Routes disponibles

| Route | Accès | Description |
|---|---|---|
| `/auth/login` (alias `/connexion`) | Public | Connexion réelle + mode aperçu UI |
| `/auth/register` | Public | Inscription (`PATIENT` ou `MEDECIN`) |
| `/auth/mot-de-passe-oublie` | Public | Demande de réinitialisation |
| `/dashboard` | Connecté | Dashboard Patient / Praticien / Administrateur |
| `/identite` | `ADMIN`, `MEDECIN` | Liste, filtres, détails, gestion utilisateurs |
| `/identite/profil` | Connecté | Profil utilisateur |
| `/rendezvous` | Connecté | Liste, calendrier, réservation, disponibilités |
| `/dossier` | Connecté | Documents MongoDB & fichiers GridFS |
| `/facturation` | Connecté | Factures & historique paiements |
| `/cabinets` | Connecté | Cabinets, cliniques & locaux |
| `/administration` | `ADMIN` | Supervision microservices & matrice des rôles |
| `/parametres` | Connecté | Préférences & configuration Gateway |

## État d'intégration des APIs Backend

| Microservice | Port | Intégration frontend | Endpoints disponibles |
|---|---|---|---|
| **API Gateway** | 8080 | Configuré | Routes `/api/*` |
| **Dossier médical** | 8085 | **Connecté** (avec fallback démo si hors-ligne) | `GET/POST/PUT/DELETE /api/documents`, `GET /api/documents/patient/{patientId}`, `POST /api/fichiers/upload`, `GET /api/fichiers`, `GET /api/fichiers/{id}/download`, `DELETE /api/fichiers/{id}` |
| **Identité** | 8081 | **Auth branchée** sur contrat `origin/develop` | `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/users/me`, `GET /api/users/{id}/exists` (CRUD admin en attente) |
| **Rendez-vous** | 8082 | Service prêt, données démo | `GET /api/rendezvous/ping` uniquement |
| **Facturation** | 8083 | Service prêt, données démo | `GET /api/factures/ping` uniquement |
| **Cabinet** | 8084 | Service prêt, données démo | `GET /api/cabinets/ping` uniquement |

> **Note importante sur le Gateway / Git :** Sur `origin/develop`, `identite-service` (FastAPI) expose `/api/users/me` alors que `backend/gateway/src/main/resources/application.yml` (local) route `/api/utilisateurs/**`. Pensez à ajouter `/api/users/**` lors de la fusion de `origin/develop` dans `develop`.

## Sécurité

- Aucun mot de passe ni secret n'est stocké côté frontend.
- Le mode aperçu UI (`medilink_demo_role`) n'écrit **jamais** de faux jeton JWT dans `localStorage['token']`.
- Les guards Angular améliorent l'expérience utilisateur mais ne remplacent pas la sécurité côté Backend.
