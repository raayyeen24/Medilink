# MediLink — Plateforme Santé Microservices

Architecture microservices médicale complète intégrant **Eureka Service Discovery**, **Spring Cloud Gateway**, un microservice d'**Identité FastAPI**, quatre microservices métier **Spring Boot**, **PostgreSQL**, **MongoDB + GridFS**, et un frontend **Angular 22**.

---

## 1. Architecture & Ports

```
                     ┌──────────────────────────┐
                     │  Frontend Angular (:4200)│
                     └────────────┬─────────────┘
                                  │ HTTP (uniquement)
                                  ▼
                     ┌──────────────────────────┐
                     │  API Gateway (:8080)     │◄────► Eureka Server (:8761)
                     │  Spring Cloud WebFlux    │
                     └──┬────┬─────┬─────┬────┬─┘
                        │    │     │     │    │
       ┌────────────────┘    │     │     │    └──────────────────┐
       ▼ (HTTP explicite)    ▼     ▼     ▼ (lb:// via Eureka)    ▼
┌─────────────┐      ┌──────────┐ ┌──────────┐ ┌─────────┐ ┌───────────┐
│ identite    │      │rendezvous│ │facturat. │ │ cabinet │ │  dossier  │
│ FastAPI     │      │  :8082   │ │  :8083   │ │  :8084  │ │   :8085   │
│ :8081       │      └────┬─────┘ └────┬─────┘ └────┬────┘ └─────┬─────┘
└──────┬──────┘           │            │            │            │
       ▼                  ▼            ▼            ▼            ▼
  PostgreSQL 15      PostgreSQL 17 (Windows local :5432)     MongoDB 9.0
  (Docker :5433)     rendezvous_db / facturation_db /        (:27017)
  identite_db        cabinet_db                              dossiers_db
                                                             + GridFS
```

| Service | `spring.application.name` / Service | Technologie | Port | Base de données | Enregistrement Eureka |
|---|---|---|---:|---|---|
| **Eureka Server** | `eureka-server` | Spring Cloud Netflix Eureka | `8761` | — | Serveur (`EUREKA-SERVER`) |
| **API Gateway** | `gateway` | Spring Cloud Gateway WebFlux | `8080` | — | Oui (`GATEWAY`) |
| **Identité** | `identite-service` | FastAPI / Python 3.11 (Docker) | `8081` | PostgreSQL 15 (`identite_db`, Docker) | Route HTTP explicite dans Gateway |
| **Rendez-vous** | `rendezvous-service` | Spring Boot 4.2.1 / JPA | `8082` | PostgreSQL 17 (`rendezvous_db`, local) | Oui (`RENDEZVOUS-SERVICE`) |
| **Facturation** | `facturation-service` | Spring Boot 4.2.1 / JPA | `8083` | PostgreSQL 17 (`facturation_db`, local) | Oui (`FACTURATION-SERVICE`) |
| **Cabinet** | `cabinet-service` | Spring Boot 4.2.1 / JPA | `8084` | PostgreSQL 17 (`cabinet_db`, local) | Oui (`CABINET-SERVICE`) |
| **Dossier médical** | `dossier-service` | Spring Boot 4.2.1 / MongoDB + GridFS | `8085` | MongoDB 9.0 (`dossiers_db`, bucket `fichiers_medicaux`) | Oui (`DOSSIER-SERVICE`) |
| **Frontend** | `frontend` | Angular 22.3 / Leaflet | `4200` | — (via `:8080/api` uniquement) | — |

---

## 2. Versions & Technologies

- **Java** : cible `17` (`<java.version>17</java.version>`, compatible JDK 17 / 21 / 26)
- **Spring Boot** : `4.2.1`
- **Spring Cloud** : `2026.0.1` (`spring-cloud-netflix` `5.1.1`, `spring-cloud-gateway` `5.1.1`)
- **SpringDoc OpenAPI / Swagger UI** : `3.3.0`
- **Python / FastAPI** : `python:3.11-slim`, FastAPI, SQLAlchemy, `python-jose`, `passlib[bcrypt]`
- **Frontend** : Angular `22.3.x`, Node `v22`, TypeScript `6.0`, Leaflet `1.9.4`
- **Bases de données** :
  - PostgreSQL `15` (Docker `identite-postgres`, volume `identite_pgdata`, port hôte `5433` → conteneur `5432`) pour `identite_db`.
  - PostgreSQL `17` (service Windows local `postgresql-x64-17`, port `5432`) pour `rendezvous_db`, `facturation_db`, `cabinet_db`.
  - MongoDB `9.0` (service Windows local `MongoDB`, port `27017`) pour `dossiers_db` et GridFS (`fichiers_medicaux`).

---

## 3. Choix d'architecture Eureka & Bases de données

### Intégration Eureka pour FastAPI (`identite-service`)
Le service `identite-service` est écrit en Python/FastAPI et s'exécute dans Docker (`8081`). Aucun client Eureka Python officiel Spring Cloud n'existant (les bibliothèques tierces comme `py_eureka_client` posent des instabilités de heartbeat et de résolution d'hôte entre Docker et l'hôte Windows), `gateway` conserve une route HTTP explicite fiable vers `identite-service` (`${IDENTITE_SERVICE_URL:http://localhost:8081}`), tandis que tous les microservices Spring Boot utilisent le routage dynamique `lb://RENDEZVOUS-SERVICE`, `lb://FACTURATION-SERVICE`, `lb://CABINET-SERVICE` et `lb://DOSSIER-SERVICE`.

### Séparation des instances PostgreSQL et MongoDB (Protection des données)
- **PostgreSQL** : `identite-postgres` (Docker) est mappé sur le port hôte `5433:5432` pour éviter toute collision avec l'instance locale Windows PostgreSQL 17 sur `5432`. Les données de `identite_db` restent dans le volume Docker `medilink_identite_pgdata` et les données métier dans PostgreSQL 17 local.
- **MongoDB** : les collections réelles (`documents`, `fichiers_medicaux.files`, `fichiers_medicaux.chunks`) se trouvent dans le service Windows MongoDB (`127.0.0.1:27017`). `docker-compose.yml` ne lance donc pas un conteneur MongoDB concurrent sur `27017`.

---

## 4. Variables d'environnement

Copiez `.env.example` vers `.env` si vous souhaitez personnaliser la configuration (ne commitez jamais `.env`) :

| Variable | Rôle | Défaut |
|---|---|---|
| `JWT_SECRET` | Clé HMAC-SHA256 partagée entre Identité et services Spring Boot | `change-moi-avec-la-meme-cle-que-la-gateway-medilink` |
| `JWT_ALGORITHM` | Algorithme JWT | `HS256` |
| `JWT_EXPIRE_MINUTES` | Durée de validité JWT (minutes) | `1440` |
| `IDENTITE_PG_PORT` | Port hôte de `identite-postgres` | `5433` |
| `DB_USERNAME` / `DB_PASSWORD` | Identifiants PostgreSQL local | `postgres` / `postgres` |
| `MONGODB_URI` | URI MongoDB pour `dossier-service` | `mongodb://localhost:27017/dossiers_db` |
| `EUREKA_URI` | URL du registre Eureka | `http://localhost:8761/eureka/` |
| `IDENTITE_SERVICE_URL` | URL explicite d'`identite-service` | `http://localhost:8081` |
| `RENDEZVOUS_SERVICE_URL` | URL utilisée par `dossier-service` | `http://RENDEZVOUS-SERVICE` |

---

## 5. Démarrage & Arrêt du projet

### Option A — Scripts PowerShell (recommandé)

```powershell
# Démarrer toutes les dépendances et tous les services dans le bon ordre
.\scripts\start-medilink.ps1

# Forcer la recompilation des JARs ou la reconstruction de l'image Docker identite
.\scripts\start-medilink.ps1 -Rebuild -BuildDocker

# Vérifier l'état de tous les services, d'Eureka et des routes Gateway
.\scripts\check-medilink.ps1

# Arrêter proprement uniquement les processus lancés par le script (sans supprimer aucun volume/donnée)
.\scripts\stop-medilink.ps1
```

### Option B — IntelliJ IDEA (Compound Run Configuration)

1. Rechargez les projets Maven dans IntelliJ (**Maven → Reload All Maven Projects** — inclut désormais `eureka-server`).
2. Démarrez `identite-service` et `identite-postgres` via Docker :
   ```powershell
   docker compose up -d
   ```
3. Sélectionnez la configuration composée **`MediLink - All Backend Services`** (`.idea/runConfigurations/MediLink_All_Backend.run.xml`) qui lance :
   - `EurekaServerApplication` (`8761`)
   - `GatewayApplication` (`8080`)
   - `RendezvousApplication` (`8082`)
   - `FacturationApplication` (`8083`)
   - `CabinetApplication` (`8084`)
   - `DossierApplication` (`8085`)
4. Lancez le frontend Angular :
   ```powershell
   cd frontend
   npm start
   ```

---

## 6. URLs des interfaces & Swagger

| Ressource | URL |
|---|---|
| **Frontend Angular** | `http://localhost:4200` |
| **API Gateway** | `http://localhost:8080` |
| **Eureka Dashboard** | `http://localhost:8761` |
| **Swagger Identité (FastAPI)** | `http://localhost:8081/docs` |
| **Swagger Rendez-vous** | `http://localhost:8082/swagger-ui/index.html` |
| **Swagger Facturation** | `http://localhost:8083/swagger-ui/index.html` |
| **Swagger Cabinet** | `http://localhost:8084/swagger-ui/index.html` |
| **Swagger Dossier médical** | `http://localhost:8085/swagger-ui/index.html` |

---

## 7. Tests

### Backend (Maven)
```powershell
foreach ($svc in @("eureka-server","gateway","rendezvous-service","facturation-service","cabinet-service","dossier-service")) {
    Push-Location "backend\$svc"; .\mvnw.cmd test; Pop-Location
}
```

### Frontend (Angular / Vitest)
```powershell
cd frontend
npx ng test --watch=false
npm run build
```

---

## 8. Problèmes connus & Solutions

1. **Conflit de port `5432` entre PostgreSQL local et Docker** :
   - *Symptôme* : `identite-postgres` et `postgresql-x64-17` écoutaient tous deux sur `5432`, provoquant des connexions ambiguës (`identite_db n'existe pas` ou tables absentes).
   - *Solution* : `docker-compose.yml` mappe désormais `identite-postgres` sur `5433:5432` côté hôte tout en conservant `identite-postgres:5432` dans le réseau interne Docker.
2. **Deux instances MongoDB présentes sur la machine** :
   - *Symptôme* : un conteneur `medilink-mongodb` vide existait parallèlement à MongoDB Server 9.0 local qui contient `dossiers_db` et GridFS.
   - *Solution* : ne jamais démarrer le conteneur vide sur `27017`; laisser `dossier-service` pointer sur `mongodb://localhost:27017/dossiers_db`.
3. **Secret JWT désynchronisé** :
   - *Symptôme* : erreurs `401 Unauthorized` entre services si `JWT_SECRET` diffère.
   - *Solution* : tous les services et `docker-compose.yml` utilisent la même variable `JWT_SECRET` (avec valeur par défaut cohérente en dev local).
4. **Anciens processus lancés depuis un autre dossier (`Medilink-develop`)** :
   - *Solution* : `scripts/start-medilink.ps1` détecte si un port est occupé par un processus externe au dépôt courant et avertit explicitement avant démarrage.
