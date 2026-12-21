// Botón "Instalar la app": en Android abre el aviso de instalación de Chrome; en iPhone muestra los pasos,
// porque Safari no deja que una página se instale sola (solo desde Compartir > Agregar a inicio).
(function () {
  const ua = navigator.userAgent;
  const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua);
  const iosChrome = ios && /CriOS/.test(ua);
  const iosOther = ios && !iosChrome && /FxiOS|EdgiOS|GSA\/|FBAN|FBAV|Instagram|Line\//.test(ua);
  const LATER = 'luisa3:installLater';
  let deferred = null;

  addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; });
  addEventListener('appinstalled', () => { deferred = null; api.needed = false; document.querySelectorAll('[data-install]').forEach(x => x.remove()); close(); });

  const SHARE = '<svg class="ii" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="Compartir"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
  const PLUS = '<svg class="ii" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
  const DOTS = '<b class="ik">•••</b>';
  const KEBAB = '<b class="ik">⋮</b>';
  const URL_APP = location.origin + location.pathname;

  function steps(list) { return '<ol class="isteps">' + list.map(s => '<li><span>' + s + '</span></li>').join('') + '</ol>'; }
  const after = '<p class="small muted">Después abrila desde el ícono nuevo y tocá "Entrar con Google". En iPhone la app instalada y Safari guardan sesiones separadas, así que hay que entrar de nuevo una vez.</p>';
  const copyBtn = '<button class="btn block" data-icopy>Copiar el link de la app</button>';

  function content() {
    if (iosOther) return '<h2 id="instT">Instalarla en el iPhone</h2><p>Este navegador no deja instalar apps. Hay que abrir la app en <b>Safari</b>:</p>' +
      steps(['Copiá el link con el botón de abajo.', 'Abrí Safari, pegalo arriba y entrá.', 'Ahí tocá <b>Instalar la app</b> otra vez y seguí los pasos.']) + copyBtn;
    if (iosChrome) return '<h2 id="instT">Instalarla en el iPhone</h2>' +
      steps(['Tocá ' + SHARE + ' <b>Compartir</b>, arriba a la derecha, al lado de la dirección.',
        'Bajá y tocá ' + PLUS + ' <b>Agregar a inicio</b> (si no aparece, tocá <b>Más</b> o <b>Editar acciones</b>).',
        'Tocá <b>Agregar</b>. Aparece el ícono de Luisa en la pantalla de inicio.']) +
      '<p class="small muted">Si no te aparece la opción, abrí la app en Safari y hacelo desde ahí.</p>' + copyBtn + after;
    if (ios) return '<h2 id="instT">Instalarla en el iPhone</h2><p class="small muted">Apple no deja que la app se instale sola con un botón: son tres toques en Safari.</p>' +
      steps(['Tocá ' + SHARE + ' <b>Compartir</b>. Según cómo tengas Safari, está abajo en el medio, o primero tocás ' + DOTS + ' abajo a la derecha y después Compartir.',
        'Bajá y tocá ' + PLUS + ' <b>Agregar a inicio</b>. Si no aparece, tocá <b>Ver más</b> o <b>Editar acciones</b> al final de la lista.',
        'Dejá prendido <b>Abrir como app web</b> (si aparece) y tocá <b>Agregar</b>, arriba a la derecha.']) +
      '<p class="small muted">Si no ves Compartir o no aparece Agregar a inicio, la abriste desde otra app (WhatsApp, Gmail). Tocá el ícono de la brújula o "Abrir en Safari", o copiá el link y pegalo en Safari.</p>' + copyBtn + after;
    if (android) return '<h2 id="instT">Instalarla en el celu</h2>' +
      steps(['En Chrome, tocá ' + KEBAB + ' arriba a la derecha.', 'Tocá <b>Instalar app</b> (o <b>Agregar a la pantalla principal</b>).', 'Confirmá con <b>Instalar</b>.']) +
      '<p class="small muted">Si no aparece, abrí el link en Chrome.</p>' + copyBtn;
    return '<h2 id="instT">Instalarla en el celu</h2><p>Abrí este link en el celular:</p><p><b>' + URL_APP + '</b></p>' + copyBtn +
      '<p class="small muted">En iPhone, con Safari: Compartir > Agregar a inicio. En Android, con Chrome: menú ⋮ > Instalar app.</p>';
  }

  let box = null;
  function ensureBox() {
    if (box) return box;
    const css = document.createElement('style');
    css.textContent = '.ibg{position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.45);display:none;align-items:flex-end;justify-content:center}' +
      '.ibg.open{display:flex}.ibox{background:var(--card);color:var(--fg);width:100%;max-width:560px;border-radius:20px 20px 0 0;padding:18px max(16px,env(safe-area-inset-right,0px)) calc(18px + env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px));max-height:90%;overflow:auto;display:grid;gap:12px;text-align:left}' +
      '.ibox h2{font-family:var(--display);margin:0;font-size:1.25rem}.ibox p{margin:0}' +
      '.isteps{margin:0;padding:0;list-style:none;counter-reset:s;display:grid;gap:12px}.isteps li{counter-increment:s;display:grid;grid-template-columns:32px 1fr;gap:10px;align-items:start}' +
      '.isteps li::before{content:counter(s);width:32px;height:32px;border-radius:50%;background:var(--accent);color:var(--on-accent);display:grid;place-items:center;font-weight:700}' +
      '.ii{width:22px;height:22px;vertical-align:-5px;color:var(--accent)}.ik{color:var(--accent);letter-spacing:.05em}' +
      '.icard{display:grid;gap:10px;border-left:6px solid var(--accent)}.icard .row{display:flex;gap:8px;flex-wrap:wrap}';
    document.head.appendChild(css);
    box = document.createElement('div');
    box.className = 'ibg';
    box.innerHTML = '<div class="ibox" role="dialog" aria-modal="true" aria-labelledby="instT"></div>';
    box.addEventListener('click', e => { if (e.target === box || e.target.closest('[data-iclose]')) close(); });
    document.body.appendChild(box);
    return box;
  }
  function close() { if (box) box.classList.remove('open'); }

  async function open() {
    if (deferred) {
      const d = deferred; deferred = null;
      try { d.prompt(); await d.userChoice; } catch (e) {}
      return;
    }
    const b = ensureBox();
    b.firstChild.innerHTML = content() + '<button class="btn ghost block" data-iclose>Cerrar</button>';
    b.classList.add('open');
    b.firstChild.scrollTop = 0; b.querySelector('[data-iclose]').focus({ preventScroll: true });
  }

  document.addEventListener('click', async e => {
    if (e.target.closest('[data-icopy]')) {
      const btn = e.target.closest('[data-icopy]');
      try { await navigator.clipboard.writeText(URL_APP); btn.textContent = 'Copiado. Pegalo en Safari'; }
      catch (x) { prompt('Copiá este link', URL_APP); }
      return;
    }
    if (e.target.closest('[data-install-open]')) { e.preventDefault(); e.stopPropagation(); open(); return; }
    if (e.target.closest('[data-install-later]')) {
      e.stopPropagation();
      try { localStorage.setItem(LATER, String(Date.now())); } catch (x) {}
      e.target.closest('[data-install]').remove();
    }
  }, true);

  const later = () => { try { return Date.now() - Number(localStorage.getItem(LATER) || 0) < 3 * 864e5; } catch (e) { return false; } };

  const api = {
    needed: !standalone,
    open,
    // Tarjeta para Hoy: se puede posponer 3 días
    card() {
      if (!api.needed || later()) return '';
      return '<section class="card icard" data-install><h2>Instalala en el celu</h2><p class="small muted" style="margin:0">Así abre desde un ícono, como cualquier app, y anda sin señal.' + (ios ? ' En iPhone, además, Safari no borra los datos.' : '') + '</p>' +
        '<div class="row"><button class="btn primary" data-install-open>Instalar la app</button><button class="btn ghost" data-install-later>Ahora no</button></div></section>';
    },
    // Botón para Ajustes (siempre, mientras no esté instalada)
    button() { return api.needed ? '<button class="btn primary block" data-install data-install-open>Instalar la app en este celu</button>' : ''; }
  };
  window.__install = api;

  // También en la pantalla de entrada, antes de iniciar sesión
  function addToGate() {
    const g = document.querySelector('#gate .box');
    if (!g || !api.needed || g.querySelector('[data-install]')) return;
    const b = document.createElement('button');
    b.className = 'btn block'; b.setAttribute('data-install', ''); b.setAttribute('data-install-open', '');
    b.textContent = 'Instalar la app en el celu';
    g.appendChild(b);
    if (ios) {
      const p = document.createElement('p');
      p.className = 'small muted'; p.setAttribute('data-install', ''); p.style.margin = '0';
      p.textContent = 'En iPhone conviene instalarla primero y entrar con Google desde el ícono.';
      g.appendChild(p);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addToGate); else addToGate();
})();
