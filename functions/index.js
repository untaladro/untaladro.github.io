// Función que manda los avisos al otro celu. La llama la app cuando pasa algo importante.
// Verifica que quien la llama sea una de las dos cuentas de la familia.
const functions = require('@google-cloud/functions-framework');
const admin = require('firebase-admin');
admin.initializeApp();
const ALLOWED = ['agroyffer@gmail.com', 'roel.camila@gmail.com'];
const ORIGIN = 'https://untaladro.github.io';
const APP = ORIGIN + '/luisa/';

functions.http('notify', async (req, res) => {
  res.set('Access-Control-Allow-Origin', ORIGIN);
  res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).send('');
  if (req.method !== 'POST') return res.status(405).send('');
  let u;
  try { u = await admin.auth().verifyIdToken(String(req.get('Authorization') || '').replace(/^Bearer /, '')); }
  catch (e) { return res.status(401).json({ error: 'login' }); }
  if (!u.email_verified || !ALLOWED.includes(u.email)) return res.status(403).json({ error: 'cuenta' });
  const b = req.body || {};
  const snap = await admin.firestore().collection('familia/luisa/push').get();
  const docs = snap.docs.filter(d => d.data().token && (b.toSelf ? d.data().uid === u.uid : d.data().uid !== u.uid));
  if (!docs.length) return res.json({ sent: 0 });
  const tokens = docs.map(d => d.data().token);
  const link = APP + (/^#[a-z]+$/.test(b.hash || '') ? b.hash : '');
  const r = await admin.messaging().sendEachForMulticast({
    tokens,
    webpush: {
      headers: { Urgency: 'high', TTL: '3600' },
      notification: {
        title: String(b.title || 'Llegada de Luisa').slice(0, 80),
        body: String(b.body || '').slice(0, 240),
        icon: APP + 'icon-192.png',
        badge: APP + 'favicon-32.png',
        tag: String(b.tag || 'luisa').slice(0, 40),
        renotify: true
      },
      fcmOptions: { link }
    }
  });
  // Los celus que ya no reciben avisos se borran solos
  const dead = [];
  r.responses.forEach((x, i) => { const c = x.error && x.error.code || ''; if (!x.success && /not-registered|invalid-registration|invalid-argument/.test(c)) dead.push(docs[i].ref); });
  await Promise.all(dead.map(ref => ref.delete()));
  res.json({ sent: r.successCount });
});
