// Conexión con Firebase: entrada con Google, datos compartidos con caché sin señal y notas de la carpeta de Drive.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut, reauthenticateWithPopup, reauthenticateWithRedirect } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, setDoc, deleteDoc, onSnapshot, query, orderBy, limit, getDoc } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { getMessaging, getToken, isSupported } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging.js';
import { FIREBASE_CONFIG, DRIVE_FOLDER_ID, VAPID_KEY, PUSH_URL } from './config.js';

const SCOPE = 'https://www.googleapis.com/auth/drive.readonly';
// En iPhone, con la app instalada, las ventanas emergentes no vuelven: ahí se entra por redirección.
const IOS_APP = navigator.standalone === true || (/iPhone|iPad|iPod/.test(navigator.userAgent) && matchMedia('(display-mode: standalone)').matches) || /[?&]redirect\b/.test(location.search);
const PENDING = 'luisa:pendingSync';
const BASE = ['familia', 'luisa'];
const gate = document.getElementById('gate');
const gateMsg = document.getElementById('gateMsg');
const gateBtn = document.getElementById('gateBtn');
const gateOut = document.getElementById('gateOut');
function showGate(msg, btn, out) {
  gate.classList.add('open');
  gateMsg.textContent = msg;
  gateBtn.hidden = !btn;
  gateOut.hidden = !out;
}
function hideGate() { gate.classList.remove('open'); }

if (!FIREBASE_CONFIG || !FIREBASE_CONFIG.apiKey) {
  showGate('Falta configurar Firebase en config.js. Mientras tanto, lo que marques queda solo en este celu.', false, false);
  setTimeout(hideGate, 2500);
  window.__onDocs && window.__onDocs({});
  window.__fbResolve(null);
} else {
  const app = initializeApp(FIREBASE_CONFIG);
  const auth = getAuth(app);
  auth.languageCode = 'es';
  const fs = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    ignoreUndefinedProperties: true
  });
  let token = null, tokenExp = 0;
  const provider = () => { const p = new GoogleAuthProvider(); p.addScope(SCOPE); return p; };
  const keepToken = r => {
    const c = r && GoogleAuthProvider.credentialFromResult(r);
    if (c && c.accessToken) { token = c.accessToken; tokenExp = Date.now() + 50 * 60e3; }
  };
  const col = c => collection(fs, ...BASE, c);
  const ref = (c, id) => doc(fs, ...BASE, c, String(id));
  const mapErr = e => ({ code: e && e.code === 'permission-denied' ? 'permission_denied' : (e && e.code) || 'error', message: e && e.message });
  // Escrituras: sin señal quedan en el celu y se mandan al volver; no se espera la confirmación del servidor.
  let pending = 0;
  const bump = n => { pending = Math.max(0, pending + n); window.__onPending && window.__onPending(pending); };
  const write = p => { bump(1); p.then(() => bump(-1), e => { bump(-1); window.__fbWriteErr ? window.__fbWriteErr(mapErr(e)) : console.warn(e); }); return Promise.resolve(); };
  function wrap(q, c) {
    return {
      orderBy: (f, d) => wrap(query(q, orderBy(f, d)), c),
      limit: n => wrap(query(q, limit(n)), c),
      doc: id => ({ set: data => write(setDoc(ref(c, id), JSON.parse(JSON.stringify(data)))), delete: () => write(deleteDoc(ref(c, id))) }),
      onSnapshot: (ok, err) => onSnapshot(q, s => ok({
        docs: s.docs.map(d => ({ id: d.id, exists: true, data: () => d.data() })),
        metadata: { fromCache: s.metadata.fromCache }
      }), e => err && err(mapErr(e)))
    };
  }
  const db = { collection: c => wrap(col(c), c) };
  let me = null;
  const user = {
    id: async () => me.uid,
    can: async () => true,
    profiles: async ids => {
      const out = {};
      await Promise.all(ids.map(async id => { try { const d = await getDoc(ref('profiles', id)); if (d.exists()) out[id] = d.data(); } catch (e) {} }));
      return out;
    }
  };

  async function driveToken() {
    if (token && Date.now() < tokenExp) return token;
    const p = provider();
    p.setCustomParameters({ login_hint: auth.currentUser.email });
    if (IOS_APP) {
      try { localStorage.setItem(PENDING, '1'); } catch (e) {}
      await reauthenticateWithRedirect(auth.currentUser, p);
      return new Promise(() => {});
    }
    keepToken(await reauthenticateWithPopup(auth.currentUser, p));
    if (!token) throw new Error('Google no dio permiso para leer Drive');
    return token;
  }
  async function syncDrive() {
    const t = await driveToken();
    const h = { Authorization: 'Bearer ' + t };
    const q = encodeURIComponent("'" + DRIVE_FOLDER_ID + "' in parents and trashed=false");
    const r = await fetch('https://www.googleapis.com/drive/v3/files?q=' + q + '&fields=files(id,name,modifiedTime)&pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true', { headers: h });
    if (r.status === 401) { token = null; throw new Error('el permiso venció, probá de nuevo'); }
    if (!r.ok) throw new Error('Drive respondió ' + r.status);
    const files = ((await r.json()).files || []).filter(f => /\.md$/i.test(f.name));
    const latest = {};
    files.forEach(f => { if (!latest[f.name] || f.modifiedTime > latest[f.name].modifiedTime) latest[f.name] = f; });
    const now = new Date().toISOString();
    let n = 0;
    for (const f of Object.values(latest)) {
      const x = await fetch('https://www.googleapis.com/drive/v3/files/' + f.id + '?alt=media&supportsAllDrives=true', { headers: h });
      if (!x.ok) continue;
      const text = await x.text();
      await setDoc(ref('docs', f.name), { name: f.name, text, modifiedTime: f.modifiedTime, syncedAt: now, by: me.uid });
      n++;
    }
    Object.keys(currentDocs).forEach(name => { if (!latest[name]) deleteDoc(ref('docs', name)).catch(() => {}); });
    return n;
  }
  let currentDocs = {};

  async function login() {
    gateBtn.disabled = true;
    try {
      if (IOS_APP) { await signInWithRedirect(auth, provider()); return; }
      keepToken(await signInWithPopup(auth, provider()));
    }
    catch (e) {
      if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) await signInWithRedirect(auth, provider());
      else if (e && e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') showGate('No se pudo entrar: ' + (e.message || e.code), true, false);
    } finally { gateBtn.disabled = false; }
  }
  gateBtn.addEventListener('click', login);
  gateOut.addEventListener('click', () => signOut(auth));
  const redirectDone = getRedirectResult(auth).then(keepToken).catch(e => {
    if (e && e.code && e.code !== 'auth/no-auth-event') showGate('No se pudo entrar: ' + (e.message || e.code), true, false);
  });

  let started = false;
  onAuthStateChanged(auth, async u => {
    if (!u) {
      if (started) { location.reload(); return; }
      showGate(navigator.onLine ? 'Entrá con la cuenta de Google que tiene la carpeta Luisa.' : 'Para entrar la primera vez hace falta señal.', navigator.onLine, false);
      return;
    }
    if (started) return;
    me = u;
    // Chequeo de acceso: las reglas de Firestore solo dejan entrar a las cuentas de la familia.
    // Sin señal la escritura queda pendiente y no se espera: se sigue con lo guardado en el celu.
    const res = await Promise.race([
      setDoc(ref('profiles', u.uid), { name: u.displayName || u.email, email: u.email, at: new Date().toISOString() }).then(() => 'ok', e => e),
      new Promise(r => setTimeout(() => r('timeout'), 4000))
    ]);
    if (res && res.code === 'permission-denied') { showGate('La cuenta ' + u.email + ' no tiene acceso a esta app.', false, true); return; }
    started = true;
    hideGate();
    // Avisos: registrar este celu y mandar avisos al otro
    async function pushSupported() { try { return !!PUSH_URL && 'Notification' in window && 'serviceWorker' in navigator && await isSupported(); } catch (e) { return false; } }
    async function pushEnable() {
      if (Notification.permission !== 'granted') throw new Error('No hay permiso para mostrar avisos');
      const reg = await navigator.serviceWorker.ready;
      const token = await getToken(getMessaging(app), { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
      if (!token) throw new Error('No se pudo registrar este celu');
      let h = 0; for (let i = 0; i < token.length; i++) h = (h * 31 + token.charCodeAt(i)) | 0;
      await setDoc(ref('push', u.uid + '_' + (h >>> 0).toString(36)), { uid: u.uid, token, ua: navigator.userAgent.slice(0, 140), at: new Date().toISOString() });
      try { localStorage.setItem('luisa:push', '1'); } catch (e) {}
      return true;
    }
    async function notify(p) {
      if (!PUSH_URL) return { sent: 0 };
      const t = await auth.currentUser.getIdToken();
      const r = await fetch(PUSH_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, body: JSON.stringify(p) });
      if (!r.ok) throw new Error('aviso ' + r.status);
      return r.json();
    }
    window.__fb = { email: u.email, syncDrive, logout: () => signOut(auth), pushSupported, pushEnable, notify, folderId: DRIVE_FOLDER_ID,
      driveReady: () => !!(token && Date.now() < tokenExp), driveToken, driveDrop: () => { token = null; } };
    // Si el permiso ya estaba dado, se renueva el registro de este celu en silencio
    pushSupported().then(ok => { if (ok && Notification.permission === 'granted') pushEnable().catch(() => {}); window.__onPush && window.__onPush(ok); });
    onSnapshot(col('docs'), s => {
      const m = {};
      s.docs.forEach(d => { const x = d.data(); m[x.name || d.id] = x; });
      currentDocs = m;
      window.__onDocs && window.__onDocs(m);
    }, () => window.__onDocs && window.__onDocs(currentDocs));
    window.__fbResolve({ db, user });
    // Si se volvió de Google para dar permiso a Drive, se bajan las notas solas.
    redirectDone.then(() => {
      let pend = false; try { pend = localStorage.getItem(PENDING) === '1'; localStorage.removeItem(PENDING); } catch (e) {}
      if (pend && token) syncDrive().then(n => window.__toast && window.__toast(n + ' archivos actualizados desde Drive')).catch(e => window.__toast && window.__toast('No se pudo actualizar: ' + e.message));
    });
  });
  // Sin señal, Firebase igual recuerda la sesión: si en 4 s no respondió, se muestra la pantalla de entrada.
  setTimeout(() => { if (!started && !auth.currentUser) showGate(navigator.onLine ? 'Entrá con la cuenta de Google que tiene la carpeta Luisa.' : 'Para entrar la primera vez hace falta señal.', navigator.onLine, false); }, 4000);
}
