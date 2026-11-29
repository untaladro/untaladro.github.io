# Llegada de Luisa

App web instalable (PWA) para el celular: tareas, monitor de contracciones, contactos, música y las notas de la carpeta de Drive. Funciona sin señal: la app queda guardada en el celu y los datos se sincronizan con Firebase cuando vuelve la conexión.

- `index.html`: la app.
- `fb.js`: entrada con Google, Firestore con caché offline y descarga de las notas desde Drive.
- `config.js`: datos del proyecto de Firebase.
- `sw.js`: service worker que guarda la app para usarla sin señal.

El acceso a los datos lo controlan las reglas de Firestore, no este código.
