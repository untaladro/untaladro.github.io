// Datos del proyecto de Firebase. No son secretos: el acceso lo controlan las reglas de Firestore
// y la lista de usuarios de prueba de Google, que solo dejan entrar a las cuentas de la familia.
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyASA-ETakvmSCj-4jn8MKfqxZDg1SEqGlM',
  // En GitHub Pages el login usa el mismo dominio de la app (helper en /__/auth/), así funciona en iPhone.
  authDomain: location.hostname.endsWith('github.io') ? location.hostname : 'llegada-de-luisa.firebaseapp.com',
  projectId: 'llegada-de-luisa',
  appId: '1:583602813162:web:8861810f533be0b7b1ff93'
};
// Carpeta "Luisa" de Google Drive, de donde se bajan las notas.
export const DRIVE_FOLDER_ID = '1oX940qofL6m0iswXZgPNMGr_rttLmTaV';
