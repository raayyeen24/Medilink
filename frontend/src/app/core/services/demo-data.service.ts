import { Injectable, signal } from '@angular/core';
import {
  ActivityLog,
  Cabinet,
  DisponibilitePraticien,
  DocumentMedical,
  Facture,
  FichierMedical,
  Paiement,
  RendezVous,
  ServiceStatus,
  User,
} from '../../shared/models';

/**
 * Données de démonstration centralisées et clairement identifiées.
 * Utilisées uniquement lorsque les endpoints Backend ne sont pas encore disponibles
 * ou que l'utilisateur navigue en mode aperçu.
 */
@Injectable({ providedIn: 'root' })
export class DemoDataService {
  readonly users = signal<User[]>([
    { id: 101, prenom: 'Amira', nom: 'Ben Ali', email: 'amira.benali@medilink.demo', telephone: '+216 22 410 890', roles: ['PATIENT'], statut: 'ACTIF', dateCreation: '2026-01-12' },
    { id: 102, prenom: 'Youssef', nom: 'Gharbi', email: 'y.gharbi@medilink.demo', telephone: '+216 55 120 440', roles: ['PATIENT'], statut: 'ACTIF', dateCreation: '2026-02-04' },
    { id: 103, prenom: 'Ines', nom: 'Khelifi', email: 'ines.khelifi@medilink.demo', telephone: '+216 98 302 115', roles: ['PATIENT'], statut: 'ACTIF', dateCreation: '2026-03-18' },
    { id: 104, prenom: 'Mehdi', nom: 'Bouazizi', email: 'mehdi.b@medilink.demo', telephone: '+216 20 884 712', roles: ['PATIENT'], statut: 'INACTIF', dateCreation: '2025-11-29' },
    { id: 105, prenom: 'Sarra', nom: 'Jendoubi', email: 'sarra.j@medilink.demo', telephone: '+216 54 619 208', roles: ['PATIENT'], statut: 'ACTIF', dateCreation: '2026-04-09' },
    { id: 201, prenom: 'Dr. Karim', nom: 'Trabelsi', email: 'k.trabelsi@medilink.demo', telephone: '+216 71 845 320', roles: ['MEDECIN'], specialite: 'Cardiologie', cabinetNom: 'Clinique Les Jasmins', statut: 'ACTIF', dateCreation: '2025-09-03' },
    { id: 202, prenom: 'Dr. Nadia', nom: 'Haddad', email: 'n.haddad@medilink.demo', telephone: '+216 71 234 900', roles: ['MEDECIN'], specialite: 'Dermatologie', cabinetNom: 'Cabinet Médical El Manar', statut: 'ACTIF', dateCreation: '2025-10-14' },
    { id: 203, prenom: 'Dr. Sami', nom: 'Oueslati', email: 's.oueslati@medilink.demo', telephone: '+216 73 412 580', roles: ['MEDECIN'], specialite: 'Pédiatrie', cabinetNom: 'Centre Santé Carthage', statut: 'ACTIF', dateCreation: '2025-12-01' },
    { id: 204, prenom: 'Dr. Leila', nom: 'Chabbi', email: 'l.chabbi@medilink.demo', telephone: '+216 71 660 220', roles: ['MEDECIN'], specialite: 'Médecine générale', cabinetNom: 'Clinique Les Jasmins', statut: 'ACTIF', dateCreation: '2026-01-22' },
    { id: 1, prenom: 'Salma', nom: 'Mansouri', email: 'admin@medilink.demo', telephone: '+216 71 900 100', roles: ['ADMIN'], statut: 'ACTIF', dateCreation: '2025-06-01' },
  ]);

  readonly rendezvous = signal<RendezVous[]>([
    {
      id: 'RDV-1041', patientId: 101, patientNom: 'Amira Ben Ali', praticienId: 201, praticienNom: 'Dr. Karim Trabelsi',
      specialite: 'Cardiologie', cabinetNom: 'Clinique Les Jasmins', date: '2026-12-25', heure: '10:30', dureeMinutes: 30,
      type: 'CABINET', statut: 'CONFIRME', motif: 'Bilan cardiologique annuel',
    },
    {
      id: 'RDV-1042', patientId: 102, patientNom: 'Youssef Gharbi', praticienId: 201, praticienNom: 'Dr. Karim Trabelsi',
      specialite: 'Cardiologie', cabinetNom: 'Clinique Les Jasmins', date: '2026-12-24', heure: '15:00', dureeMinutes: 45,
      type: 'CABINET', statut: 'CONFIRME', motif: 'Électrocardiogramme de contrôle',
    },
    {
      id: 'RDV-1043', patientId: 103, patientNom: 'Ines Khelifi', praticienId: 202, praticienNom: 'Dr. Nadia Haddad',
      specialite: 'Dermatologie', cabinetNom: 'Cabinet Médical El Manar', date: '2026-12-24', heure: '16:15', dureeMinutes: 25,
      type: 'TELECONSULTATION', statut: 'EN_ATTENTE', motif: 'Suivi traitement cutané',
    },
    {
      id: 'RDV-1044', patientId: 101, patientNom: 'Amira Ben Ali', praticienId: 204, praticienNom: 'Dr. Leila Chabbi',
      specialite: 'Médecine générale', cabinetNom: 'Clinique Les Jasmins', date: '2026-12-28', heure: '09:00', dureeMinutes: 30,
      type: 'DOMICILE', statut: 'EN_ATTENTE', motif: 'Visite de suivi à domicile', adresseDomicile: '14 Rue de Marseille, Tunis',
    },
    {
      id: 'RDV-1045', patientId: 105, patientNom: 'Sarra Jendoubi', praticienId: 203, praticienNom: 'Dr. Sami Oueslati',
      specialite: 'Pédiatrie', cabinetNom: 'Centre Santé Carthage', date: '2026-12-26', heure: '11:00', dureeMinutes: 30,
      type: 'CABINET', statut: 'CONFIRME', motif: 'Consultation vaccinale',
    },
    {
      id: 'RDV-1039', patientId: 101, patientNom: 'Amira Ben Ali', praticienId: 202, praticienNom: 'Dr. Nadia Haddad',
      specialite: 'Dermatologie', cabinetNom: 'Cabinet Médical El Manar', date: '2026-12-12', heure: '14:00', dureeMinutes: 25,
      type: 'CABINET', statut: 'TERMINE', motif: 'Examen dermatologique',
    },
    {
      id: 'RDV-1037', patientId: 104, patientNom: 'Mehdi Bouazizi', praticienId: 201, praticienNom: 'Dr. Karim Trabelsi',
      specialite: 'Cardiologie', cabinetNom: 'Clinique Les Jasmins', date: '2026-12-10', heure: '09:30', dureeMinutes: 30,
      type: 'CABINET', statut: 'ANNULE', motif: 'Contrôle tension artérielle',
    },
    {
      id: 'RDV-1046', patientId: 102, patientNom: 'Youssef Gharbi', praticienId: 204, praticienNom: 'Dr. Leila Chabbi',
      specialite: 'Médecine générale', cabinetNom: 'Clinique Les Jasmins', date: '2026-12-24', heure: '17:30', dureeMinutes: 20,
      type: 'TELECONSULTATION', statut: 'CONFIRME', motif: 'Renouvellement ordonnance',
    },
  ]);

  readonly disponibilites = signal<DisponibilitePraticien[]>([
    { id: 'D1', praticienId: 201, jourSemaine: 'Lundi', debut: '08:30', fin: '16:30', type: 'CABINET', actif: true },
    { id: 'D2', praticienId: 201, jourSemaine: 'Mardi', debut: '09:00', fin: '17:00', type: 'CABINET', actif: true },
    { id: 'D3', praticienId: 201, jourSemaine: 'Mercredi', debut: '09:00', fin: '13:00', type: 'TELECONSULTATION', actif: true },
    { id: 'D4', praticienId: 201, jourSemaine: 'Jeudi', debut: '08:30', fin: '16:00', type: 'CABINET', actif: true },
    { id: 'D5', praticienId: 201, jourSemaine: 'Vendredi', debut: '09:00', fin: '14:00', type: 'DOMICILE', actif: true },
    { id: 'D6', praticienId: 201, jourSemaine: 'Samedi', debut: '09:00', fin: '12:00', type: 'CABINET', actif: false },
  ]);

  readonly documents = signal<DocumentMedical[]>([
    { id: 'doc-demo-1', patientId: 101, type: 'ANALYSE', titre: 'Bilan sanguin complet (NFS)', auteurId: 201, date: '2026-12-18', fichier: 'file-demo-1' },
    { id: 'doc-demo-2', patientId: 101, type: 'ORDONNANCE', titre: 'Ordonnance cardiologie — Décembre', auteurId: 201, date: '2026-12-14', fichier: 'file-demo-2' },
    { id: 'doc-demo-3', patientId: 101, type: 'COMPTE_RENDU', titre: 'Compte rendu consultation dermatologie', auteurId: 202, date: '2026-12-12', fichier: 'file-demo-3' },
    { id: 'doc-demo-4', patientId: 102, type: 'ANALYSE', titre: 'Électrocardiogramme (ECG) de repos', auteurId: 201, date: '2026-12-08', fichier: null },
  ]);

  readonly fichiers = signal<FichierMedical[]>([
    { id: 'file-demo-1', nomFichier: 'bilan_sanguin_dec2026.pdf', contentType: 'application/pdf', tailleOctets: 428600, patientId: 101, documentId: 'doc-demo-1', description: 'Résultats laboratoire Pasteur', dateUpload: '2026-12-18T10:22:00Z' },
    { id: 'file-demo-2', nomFichier: 'ordonnance_cardio.pdf', contentType: 'application/pdf', tailleOctets: 194200, patientId: 101, documentId: 'doc-demo-2', description: 'Traitement renouvelé pour 3 mois', dateUpload: '2026-12-14T15:05:00Z' },
    { id: 'file-demo-3', nomFichier: 'scanner_dermato_01.png', contentType: 'image/png', tailleOctets: 1245000, patientId: 101, documentId: 'doc-demo-3', description: 'Cliché comparatif de contrôle', dateUpload: '2026-12-12T16:40:00Z' },
  ]);

  readonly factures = signal<Facture[]>([
    {
      id: 'F-0142', numero: 'FAC-2026-0142', patientId: 101, patientNom: 'Amira Ben Ali', praticienNom: 'Dr. Karim Trabelsi',
      dateEmission: '2026-12-18', dateEcheance: '2026-12-30', montantHT: 100, tva: 7, montantTTC: 107, statut: 'EN_ATTENTE',
      lignes: [
        { libelle: 'Consultation spécialisée cardiologie', quantite: 1, prixUnitaire: 75 },
        { libelle: 'Électrocardiogramme de repos', quantite: 1, prixUnitaire: 25 },
      ],
    },
    {
      id: 'F-0139', numero: 'FAC-2026-0139', patientId: 101, patientNom: 'Amira Ben Ali', praticienNom: 'Dr. Nadia Haddad',
      dateEmission: '2026-12-12', dateEcheance: '2026-12-22', montantHT: 70, tva: 4.9, montantTTC: 74.9, statut: 'PAYEE', modePaiement: 'Carte bancaire',
      lignes: [{ libelle: 'Consultation dermatologie', quantite: 1, prixUnitaire: 70 }],
    },
    {
      id: 'F-0135', numero: 'FAC-2026-0135', patientId: 102, patientNom: 'Youssef Gharbi', praticienNom: 'Dr. Karim Trabelsi',
      dateEmission: '2026-11-28', dateEcheance: '2026-12-10', montantHT: 150, tva: 10.5, montantTTC: 160.5, statut: 'EN_RETARD',
      lignes: [
        { libelle: 'Bilan cardiologique complet', quantite: 1, prixUnitaire: 120 },
        { libelle: 'Interprétation Holter', quantite: 1, prixUnitaire: 30 },
      ],
    },
    {
      id: 'F-0132', numero: 'FAC-2026-0132', patientId: 105, patientNom: 'Sarra Jendoubi', praticienNom: 'Dr. Sami Oueslati',
      dateEmission: '2026-11-20', dateEcheance: '2026-11-30', montantHT: 65, tva: 4.55, montantTTC: 69.55, statut: 'PAYEE', modePaiement: 'Espèces',
      lignes: [{ libelle: 'Consultation pédiatrique', quantite: 1, prixUnitaire: 65 }],
    },
    {
      id: 'F-0129', numero: 'FAC-2026-0129', patientId: 104, patientNom: 'Mehdi Bouazizi', praticienNom: 'Dr. Leila Chabbi',
      dateEmission: '2026-11-12', dateEcheance: '2026-11-22', montantHT: 55, tva: 3.85, montantTTC: 58.85, statut: 'ANNULEE',
      lignes: [{ libelle: 'Consultation annulée', quantite: 1, prixUnitaire: 55 }],
    },
  ]);

  readonly paiements = signal<Paiement[]>([
    { id: 'P-901', factureId: 'F-0139', factureNumero: 'FAC-2026-0139', patientNom: 'Amira Ben Ali', date: '2026-12-12', montant: 74.9, methode: 'CARTE', reference: 'TXN-884120', statut: 'VALIDE' },
    { id: 'P-898', factureId: 'F-0132', factureNumero: 'FAC-2026-0132', patientNom: 'Sarra Jendoubi', date: '2026-11-20', montant: 69.55, methode: 'ESPECES', reference: 'REC-44109', statut: 'VALIDE' },
    { id: 'P-895', factureId: 'F-0142', factureNumero: 'FAC-2026-0142', patientNom: 'Amira Ben Ali', date: '2026-12-20', montant: 107, methode: 'VIREMENT', reference: 'VIR-99104', statut: 'EN_COURS' },
  ]);

  readonly cabinets = signal<Cabinet[]>([
    {
      id: 'CAB-1', nom: 'Clinique Les Jasmins', type: 'CLINIQUE',
      adresse: '42 Avenue Habib Bourguiba', ville: 'Tunis',
      telephone: '+216 71 845 300', email: 'contact@lesjasmins.medilink.demo',
      horaires: 'Lun–Sam · 08h00 – 19h00', nbPraticiens: 12, nbLocaux: 8, tauxOccupation: 84,
      statut: 'ACTIF', specialites: ['Cardiologie', 'Médecine générale', 'Imagerie', 'Biologie'],
      locaux: [
        { id: 'L-101', nom: 'Salle Consultation A1', type: 'CONSULTATION', etage: 'RDC', superficieM2: 28, statut: 'OCCUPE', equipements: ['ECG', 'Tensiomètre', 'Échographe portable'] },
        { id: 'L-102', nom: 'Salle Consultation A2', type: 'CONSULTATION', etage: 'RDC', superficieM2: 25, statut: 'DISPONIBLE', equipements: ['Poste médical', 'Tensiomètre'] },
        { id: 'L-103', nom: 'Plateau Imagerie IRM', type: 'IMAGERIE', etage: '1er étage', superficieM2: 64, statut: 'OCCUPE', equipements: ['IRM 1.5T', 'Station DICOM'] },
        { id: 'L-104', nom: 'Laboratoire prélèvements', type: 'ANALYSES', etage: '1er étage', superficieM2: 36, statut: 'DISPONIBLE', equipements: ['Centrifugeuse', 'Réfrigérateur médical'] },
      ],
    },
    {
      id: 'CAB-2', nom: 'Cabinet Médical El Manar', type: 'CABINET',
      adresse: '18 Rue des Entrepreneurs, El Manar II', ville: 'Tunis',
      telephone: '+216 71 234 900', email: 'elmanar@medilink.demo',
      horaires: 'Lun–Ven · 09h00 – 17h30', nbPraticiens: 4, nbLocaux: 4, tauxOccupation: 71,
      statut: 'ACTIF', specialites: ['Dermatologie', 'Allergologie', 'Esthétique'],
      locaux: [
        { id: 'L-201', nom: 'Box Dermatologie 1', type: 'CONSULTATION', etage: '2e étage', superficieM2: 24, statut: 'DISPONIBLE', equipements: ['Dermatoscope HD', 'Cryothérapie'] },
        { id: 'L-202', nom: 'Salle Soins Laser', type: 'SOINS', etage: '2e étage', superficieM2: 30, statut: 'MAINTENANCE', equipements: ['Laser médical', 'Ventilation HEPA'] },
      ],
    },
    {
      id: 'CAB-3', nom: 'Centre Santé Carthage', type: 'CENTRE_MEDICAL',
      adresse: '9 Avenue de la République', ville: 'Carthage',
      telephone: '+216 71 730 410', email: 'carthage@medilink.demo',
      horaires: 'Lun–Sam · 08h30 – 18h00', nbPraticiens: 7, nbLocaux: 6, tauxOccupation: 62,
      statut: 'EN_RENOVATION', specialites: ['Pédiatrie', 'Gynécologie', 'Kinésithérapie'],
      locaux: [
        { id: 'L-301', nom: 'Cabinet Pédiatrie', type: 'CONSULTATION', etage: 'RDC', superficieM2: 26, statut: 'DISPONIBLE', equipements: ['Toise pédiatrique', 'Balance bébé'] },
        { id: 'L-302', nom: 'Salle Kinésithérapie', type: 'SOINS', etage: '1er étage', superficieM2: 45, statut: 'OCCUPE', equipements: ['Tables de massage', 'Appareils électrothérapie'] },
      ],
    },
  ]);

  readonly servicesStatus = signal<ServiceStatus[]>([
    {
      nom: 'Eureka Server', cle: 'eureka', port: 8761, technologie: 'Spring Cloud Netflix Eureka', base: 'Registre en mémoire',
      statutApi: 'NON_TESTE', endpoints: ['/eureka/**', '/actuator/health'],
      note: 'Découverte dynamique des microservices Spring Boot.',
    },
    {
      nom: 'API Gateway', cle: 'gateway', port: 8080, technologie: 'Spring Cloud Gateway WebFlux', base: 'Aucune',
      statutApi: 'NON_TESTE', endpoints: ['/api/auth/**', '/api/users/**', '/api/rendezvous/**', '/api/documents/**', '/api/fichiers/**', '/api/factures/**', '/api/cabinets/**'],
      note: 'Point d’entrée unique du frontend Angular avec routage lb:// Eureka.',
    },
    {
      nom: 'Identité', cle: 'identite', port: 8081, technologie: 'FastAPI (Python 3.11 / Docker)', base: 'identite_db (PostgreSQL)',
      statutApi: 'NON_TESTE', endpoints: ['POST /api/auth/register', 'POST /api/auth/login', 'GET /api/users/me', 'GET /api/users/medecins'],
      note: 'Route HTTP explicite dans la Gateway.',
    },
    {
      nom: 'Rendez-vous', cle: 'rendezvous', port: 8082, technologie: 'Spring Boot + Eureka Client', base: 'rendezvous_db (PostgreSQL)',
      statutApi: 'NON_TESTE', endpoints: ['/api/rendezvous/**', '/api/disponibilites/**', '/api/consultations/**', '/api/notifications/**'],
      note: 'Enregistré sous RENDEZVOUS-SERVICE.',
    },
    {
      nom: 'Facturation', cle: 'facturation', port: 8083, technologie: 'Spring Boot + Eureka Client', base: 'facturation_db (PostgreSQL)',
      statutApi: 'NON_TESTE', endpoints: ['/api/factures/**', '/api/paiements/**', '/api/tarifs/**'],
      note: 'Enregistré sous FACTURATION-SERVICE.',
    },
    {
      nom: 'Cabinet', cle: 'cabinet', port: 8084, technologie: 'Spring Boot + Eureka Client', base: 'cabinet_db (PostgreSQL)',
      statutApi: 'NON_TESTE', endpoints: ['/api/cabinets/**'],
      note: 'Enregistré sous CABINET-SERVICE.',
    },
    {
      nom: 'Dossier médical', cle: 'dossier', port: 8085, technologie: 'Spring Boot + MongoDB GridFS + Eureka', base: 'dossiers_db (MongoDB)',
      statutApi: 'NON_TESTE', endpoints: ['/api/documents/**', '/api/fichiers/**'],
      note: 'Enregistré sous DOSSIER-SERVICE (bucket fichiers_medicaux).',
    },
  ]);

  readonly activityLogs = signal<ActivityLog[]>([
    { id: 'A1', acteur: 'Dr. Karim Trabelsi', role: 'MEDECIN', action: 'Ajout d’un bilan sanguin (PDF) au dossier #101', module: 'Dossier', date: '24/12/2026 · 11:42', niveau: 'success' },
    { id: 'A2', acteur: 'Amira Ben Ali', role: 'PATIENT', action: 'Demande de rendez-vous à domicile (RDV-1044)', module: 'Rendez-vous', date: '24/12/2026 · 10:15', niveau: 'info' },
    { id: 'A3', acteur: 'Système', role: 'ADMIN', action: 'Facture FAC-2026-0135 passée en retard', module: 'Facturation', date: '24/12/2026 · 08:00', niveau: 'warning' },
    { id: 'A4', acteur: 'Dr. Nadia Haddad', role: 'MEDECIN', action: 'Mise à jour du planning hebdomadaire', module: 'Rendez-vous', date: '23/12/2026 · 17:20', niveau: 'info' },
    { id: 'A5', acteur: 'Salma Mansouri', role: 'ADMIN', action: 'Passage de la Salle Soins Laser en maintenance', module: 'Cabinet', date: '23/12/2026 · 14:05', niveau: 'warning' },
  ]);
}
