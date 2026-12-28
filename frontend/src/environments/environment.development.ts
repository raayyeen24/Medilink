export const environment = {
  production: false,
  appName: 'MediLink',
  version: '1.0.0',
  apiUrl: 'http://localhost:8080/api',
  keycloak: {
    url: 'http://localhost:8086',
    realm: 'medilink',
    clientId: 'medilink-frontend',
  },
  maxUploadSizeBytes: 10 * 1024 * 1024,
  allowedUploadTypes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
};
