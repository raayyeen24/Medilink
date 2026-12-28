param(
    [string]$Email = "Rayenadmin@gmail.com",
    [string]$FirstName = "Rayen",
    [string]$LastName = "Admin",
    [switch]$ForcePasswordUpdateOnFirstLogin = $true
)

$ErrorActionPreference = "Stop"

Write-Host "=== Initialisation securisee du compte ADMIN MediLink ===" -ForegroundColor Cyan
Write-Host "Email cible : $Email"

# 1. Lecture securisee du mot de passe (variable d'environnement ou saisie masquee)
$plainPassword = $env:MEDILINK_ADMIN_PASSWORD
if ([string]::IsNullOrWhiteSpace($plainPassword)) {
    $sec = Read-Host -Prompt "Mot de passe initial pour $Email" -AsSecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
    try {
        $plainPassword = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
    } finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
}

if ([string]::IsNullOrWhiteSpace($plainPassword) -or $plainPassword.Length -lt 8) {
    throw "Le mot de passe initial doit contenir au moins 8 caracteres."
}

# 2. Recuperation des identifiants bootstrap Keycloak depuis l'environnement du conteneur (sans les afficher)
$kcAuthScript = @'
set -e
KCADM=/opt/keycloak/bin/kcadm.sh
$KCADM config credentials \
  --server http://localhost:8086 \
  --realm master \
  --user "${KC_BOOTSTRAP_ADMIN_USERNAME:-admin}" \
  --password "${KC_BOOTSTRAP_ADMIN_PASSWORD:-admin}" > /dev/null

EMAIL="$1"
FIRST="$2"
LAST="$3"
PASS="$4"
REQ_UPDATE="$5"

# Verifier si le role ADMIN existe dans le realm medilink
$KCADM get roles/ADMIN -r medilink > /dev/null

# Creer ou retrouver l'utilisateur (idempotent)
USER_ID=$($KCADM get users -r medilink -q email="$EMAIL" -q exact=true --fields id --format csv --noquotes | tr -d '\r' | head -n 1)
if [ -z "$USER_ID" ]; then
  if [ "$REQ_UPDATE" = "true" ]; then
    $KCADM create users -r medilink \
      -s username="$EMAIL" \
      -s email="$EMAIL" \
      -s firstName="$FIRST" \
      -s lastName="$LAST" \
      -s enabled=true \
      -s emailVerified=true \
      -s 'requiredActions=["UPDATE_PASSWORD"]' > /dev/null
  else
    $KCADM create users -r medilink \
      -s username="$EMAIL" \
      -s email="$EMAIL" \
      -s firstName="$FIRST" \
      -s lastName="$LAST" \
      -s enabled=true \
      -s emailVerified=true > /dev/null
  fi
  USER_ID=$($KCADM get users -r medilink -q email="$EMAIL" -q exact=true --fields id --format csv --noquotes | tr -d '\r' | head -n 1)
fi

if [ -z "$USER_ID" ]; then
  echo "ERREUR: impossible de determiner l'ID Keycloak." >&2
  exit 1
fi

# Definir le mot de passe via l'API officielle Keycloak (stockage hache uniquement dans Keycloak)
if [ "$REQ_UPDATE" = "true" ]; then
  $KCADM set-password -r medilink --userid "$USER_ID" --new-password "$PASS" --temporary > /dev/null
else
  $KCADM set-password -r medilink --userid "$USER_ID" --new-password "$PASS" > /dev/null
fi

# Attribuer EXCLUSIVEMENT le role ADMIN (retirer PATIENT / MEDECIN si attribues par defaut)
$KCADM add-roles -r medilink --uid "$USER_ID" --rolename ADMIN > /dev/null
$KCADM remove-roles -r medilink --uid "$USER_ID" --rolename PATIENT > /dev/null 2>&1 || true
$KCADM remove-roles -r medilink --uid "$USER_ID" --rolename MEDECIN > /dev/null 2>&1 || true

echo "KC_USER_ID=$USER_ID"
echo "KC_ROLES=$($KCADM get-roles -r medilink --uid "$USER_ID" --effective --fields name --format csv --noquotes | tr '\n' ',' | sed 's/,$//')"
'@

$reqUpdateFlag = if ($ForcePasswordUpdateOnFirstLogin) { "true" } else { "false" }
$result = $kcAuthScript | docker exec -i medilink-keycloak sh -s -- "$Email" "$FirstName" "$LastName" "$plainPassword" "$reqUpdateFlag"
if ($LASTEXITCODE -ne 0) {
    throw "Echec de la creation du compte ADMIN dans Keycloak."
}

$kcSub = ($result | Where-Object { $_ -like "KC_USER_ID=*" } | Select-Object -First 1) -replace "^KC_USER_ID=", ""
$kcRoles = ($result | Where-Object { $_ -like "KC_ROLES=*" } | Select-Object -First 1) -replace "^KC_ROLES=", ""

if ([string]::IsNullOrWhiteSpace($kcSub)) {
    throw "Impossible de lire keycloak_sub depuis la sortie Keycloak."
}

# 3. Synchronisation dans identite_db SANS mot de passe en clair (!KEYCLOAK_MANAGED!) et avec EXCLUSIVEMENT le role ADMIN
$safeEmail = $Email.Replace("'", "''")
$safeFirst = $FirstName.Replace("'", "''")
$safeLast = $LastName.Replace("'", "''")
$safeSub = $kcSub.Trim().Replace("'", "''")

$sql = @"
BEGIN;
INSERT INTO roles (nom)
SELECT 'ADMIN'
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE nom = 'ADMIN');

INSERT INTO utilisateurs (nom, prenom, email, mot_de_passe_hash, statut, keycloak_sub)
VALUES ('$safeLast', '$safeFirst', '$safeEmail', '!KEYCLOAK_MANAGED!', 'ACTIF', '$safeSub')
ON CONFLICT (email) DO UPDATE
SET keycloak_sub = EXCLUDED.keycloak_sub,
    statut = 'ACTIF';

DELETE FROM utilisateur_roles
WHERE utilisateur_id = (SELECT id FROM utilisateurs WHERE lower(email) = lower('$safeEmail'));

INSERT INTO utilisateur_roles (utilisateur_id, role_id)
SELECT u.id, r.id
FROM utilisateurs u, roles r
WHERE lower(u.email) = lower('$safeEmail') AND r.nom = 'ADMIN';
COMMIT;

SELECT u.id, u.email, u.statut, u.keycloak_sub, r.nom AS role
FROM utilisateurs u
JOIN utilisateur_roles ur ON u.id = ur.utilisateur_id
JOIN roles r ON ur.role_id = r.id
WHERE lower(u.email) = lower('$safeEmail');
"@

$sql | docker exec -i identite-postgres psql -U postgres -d identite_db -v ON_ERROR_STOP=1
if ($LASTEXITCODE -ne 0) {
    throw "Echec de la synchronisation du compte ADMIN dans identite_db."
}

# Nettoyage variable en memoire
$plainPassword = $null
Remove-Item Env:MEDILINK_ADMIN_PASSWORD -ErrorAction SilentlyContinue

Write-Host "`n=== Compte ADMIN cree avec succes ===" -ForegroundColor Green
Write-Host "  Email        : $Email"
Write-Host "  Keycloak sub : $kcSub"
Write-Host "  Roles KC     : $kcRoles"
Write-Host "  Mot de passe : stocke uniquement hache dans Keycloak (changement requis a la 1re connexion : $reqUpdateFlag)"
Write-Host "  URL Login    : http://localhost:4200/auth/login (bouton 'Connexion securisee Keycloak (SSO)')"
