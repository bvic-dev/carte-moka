'use strict';
// Sur la carte : les Mokas partis récolter, et leur chemin. Les données viennent de l'extension, les calculs d'equipe-calcul.js.
(() => {
  const C = window.EquipeCalcul, CLE = 'carte-moka-equipe', MIN = 6e4;
  let equipe = null, visages = {}, partis = [], relance;
  const heureJeu = () => Date.now() + (equipe?.decalage || 0);
  const duree = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)), m = Math.ceil(ms / MIN); return s < 120 ? `${s} s` : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
  const TITRES = { route: 'En route', file: 'En file d’attente', recolte: 'En récolte', retour: 'Rentre au camp' };

  // Part du chemin depuis le camp : 0 au camp, 1 au gisement. Le temps se répartit également entre les maps.
  const avancement = (e) => (e.code === 'route' ? e.p / 0.2 : e.code === 'retour' ? 1 - (e.p - 0.8) / 0.2 : 1);
  function placer(x) {
    const pts = x.pts, f = Math.min(1, Math.max(0, avancement(x.e))) * (pts.length - 1), i = Math.min(Math.floor(f), pts.length - 1), a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)];
    return { i, xy: [a[0] + (b[0] - a[0]) * (f - i), a[1] + (b[1] - a[1]) * (f - i)] };
  }
  function resume({ e, a }) {
    const nom = window.RESSOURCES[a.res]?.nom || nomDepuisCle(a.res);
    const nb = e.code === 'recolte' && e.total ? ` ${e.fait}/${e.total}` : e.total ? ` ×${e.total}` : '';
    return `${TITRES[e.code]} : ${nom}${nb}`;
  }
  const fin = ({ e }) => (e.fin == null ? 'Retour inconnu' : `${e.sure ? 'Libre à' : 'Libre vers'} ${heure(new Date(e.fin).toISOString()).replace(':', ' h ')}${e.sure ? '' : ', estimé'}, dans ${duree(e.fin - heureJeu())}`);

  function recevoir(brut, images) {
    const v = C.nettoyer(brut);
    if (images && typeof images === 'object') visages = images;
    if (!v || v.le < (equipe?.le || 0)) return;
    equipe = v;
    const prep = C.preparer(v, (id) => cellById.get(id));
    partis = prep.mokas.map((m) => ({ m, a: prep.activites.get(m.id) })).filter((x) => x.a.genre === 'carte' && cellById.has(x.a.site)).map((x) => {
      // Sans chemin connu (extension pas à jour), le Moka reste affiché au gisement.
      const route = x.a.route.length && x.a.route.every((id) => cellById.has(id)) ? x.a.route : [x.a.site];
      const src = Object.hasOwn(visages, x.m.portrait) && /^data:image\/(webp|png);base64,[A-Za-z0-9+/=]+$/.test(visages[x.m.portrait]) ? visages[x.m.portrait] : null;
      const bouton = el('button', { type: 'button', className: 'recolteur' }, src ? visage(src) : [...x.m.nom].slice(0, 2).join(''));
      bouton.style.setProperty('--c', teinteDe(x.m.id));
      const y = { ...x, pts: route.map((id) => cellById.get(id).c), bouton, l1: el('small'), l2: el('small') };
      y.ligne = el('li', {}, el('button', { type: 'button', title: 'Voir sur la carte' }, el('span', {}, x.m.nom), y.l1, y.l2));
      bouton.onclick = y.ligne.firstChild.onclick = () => voir(y);
      return y;
    });
    // Une relecture après la prochaine étape attendue, une seule fois.
    clearTimeout(relance);
    const suite = C.echeances(prep, heureJeu() + 1000)[0];
    if (suite && partis.length) relance = setTimeout(demanderEquipe, Math.min(suite.le - heureJeu() + 4000, 2 ** 31 - 1));
    signature = '';
    battre();
  }
  function voir(x) {
    const xs = x.pts.map((p) => p[0]), ys = x.pts.map((p) => p[1]);
    cadrer(Math.min(...xs) - 12, Math.min(...ys) - 12, Math.max(...xs) + 12, Math.max(...ys) + 12, 9);
  }
  let signature = '';
  function battre() {
    const t = heureJeu();
    for (const x of partis) x.e = C.etat(x.m, x.a, t);
    const la = partis.filter((x) => TITRES[x.e.code]).sort((x, y) => (x.e.fin ?? Infinity) - (y.e.fin ?? Infinity)), s = la.map((x) => x.m.id).join();
    if (s !== signature) {
      signature = s;
      $('recolteurs').replaceChildren(...la.map((x) => x.bouton));
      $('recoltes-liste').replaceChildren(...la.map((x) => x.ligne));
    }
    $('recoltes').hidden = !la.length;
    $('recoltes-n').textContent = `(${la.length})`;
    for (const x of la) {
      const l1 = resume(x), l2 = fin(x);
      if (x.l1.textContent !== l1) x.l1.textContent = l1;
      if (x.l2.textContent !== l2) x.l2.textContent = l2;
      x.bouton.title = `${x.m.nom} · ${l1} · ${l2}`;
      x.bouton.setAttribute('aria-label', x.bouton.title);
    }
    demander();
  }

  // Appelé par dessiner(), dans app.js.
  globalThis.dessinerRecolteurs = (px) => {
    const places = [];
    for (const x of partis) {
      if (!x.e || !TITRES[x.e.code]) continue;
      const p = placer(x), bouge = x.e.code === 'route' || x.e.code === 'retour';
      // Trait plein : fait ; pointillés : à faire. Pendant la récolte, le chemin du retour reste discret.
      const fait = x.e.code === 'retour' ? [p.xy, ...x.pts.slice(p.i + 1)] : [...x.pts.slice(0, p.i + 1), p.xy];
      const reste = x.e.code === 'retour' ? [...x.pts.slice(0, p.i + 1), p.xy] : [p.xy, ...x.pts.slice(p.i + 1)];
      ctx.globalAlpha = bouge ? 1 : 0.6;
      for (const [liste, tirets] of bouge ? [[fait, []], [reste, [7 * px, 6 * px]]] : [[x.pts, [3 * px, 6 * px]]]) {
        ctx.beginPath();
        liste.forEach((q, i) => (i ? ctx.lineTo(...q) : ctx.moveTo(...q)));
        ctx.setLineDash(tirets);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 6 * px; ctx.stroke();
        ctx.strokeStyle = '#14303a'; ctx.lineWidth = 3 * px; ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.setLineDash([]);
      // Deux Mokas trop proches à l'écran : le suivant se décale à droite.
      let sx = p.xy[0] * vue.k + vue.x;
      const sy = p.xy[1] * vue.k + vue.y;
      while (places.some(([u, v]) => Math.hypot(u - sx, v - sy) < 30)) sx += 8;
      places.push([sx, sy]);
      x.bouton.style.transform = `translate(${sx}px,${sy}px)`;
    }
  };

  const demanderEquipe = () => { if (document.visibilityState === 'visible') window.postMessage({ type: 'moka-equipe-demande' }, location.origin); };
  addEventListener('message', (e) => {
    if (e.source === window && e.origin === location.origin && e.data?.type === 'moka-equipe') recevoir(e.data.equipe, e.data.portraits);
  });
  document.addEventListener('visibilitychange', demanderEquipe);
  try { const g = JSON.parse(localStorage.getItem(CLE)); if (g) recevoir(g.equipe, g.portraits); } catch { /* pas de copie : attendre le jeu */ }
  setInterval(() => { if (partis.length && document.visibilityState === 'visible') battre(); }, 1000);
  setInterval(demanderEquipe, MIN);
  demanderEquipe();
})();
