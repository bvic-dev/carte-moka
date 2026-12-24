'use strict';
// GPS et pilote auto. Le pilote clique sur la flèche de sortie, comme le ferait le joueur : il marche, rien d'autre.
// Il est toujours éteint au départ, et s'arrête dès que quelque chose sort de l'ordinaire.
globalThis.creerGuide = function creerGuide({ dire, mapEnLecture, relireMap }) {
  const NOMS = {
    north: '↑ nord', north_east: '↗ nord-est', east_north_east: '→ est, en haut', east: '→ est', east_south_east: '→ est, en bas', south_east: '↘ sud-est',
    south: '↓ sud', south_west: '↙ sud-ouest', west_south_west: '← ouest, en bas', west: '← ouest', west_north_west: '← ouest, en haut', north_west: '↖ nord-ouest',
  };
  const DELAI_MARCHE = 25000, PAUSE_ARRIVEE = 250, RECLIC = 1000, DELAI_CONTROLE = 5000, DELAI_EVEIL = 25000, DELAI_ZAAP = 25000;
  const stock = chrome.storage.local;

  // Tout ce qui clique à la place du joueur est entre balises « perso » : outils/public.mjs l'enlève de la version publique.
  let boutonPilote = '';
  const hote = document.createElement('div');
  hote.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147482000;display:none';
  const ombre = hote.attachShadow({ mode: 'open' });
  ombre.innerHTML = `<style>
    section{pointer-events:auto;position:absolute;bottom:8px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:8px;max-width:min(720px,92vw);cursor:grab;user-select:none;touch-action:none;
      font:600 14px/1.3 system-ui,sans-serif;color:#fff;background:#1c1a1ee6;border:1px solid #9a7b3f;border-radius:8px;padding:8px 10px}
    section.tire{cursor:grabbing}
    #poignee{background:none;padding:6px 2px;cursor:inherit;color:#c9a04f}
    button{font:inherit;color:#f4e6bd;background:#3a322a;border:0;border-radius:6px;padding:6px 10px;cursor:pointer;white-space:nowrap}
    button:hover{background:#4b4035}
    button:focus-visible{outline:2px solid #ffc53d;outline-offset:2px}
    button[aria-pressed=true]{background:#ffc53d;color:#1c1a1e}
    i{position:absolute;width:76px;height:76px;margin:-38px 0 0 -38px;border:4px solid #ffc53d;border-radius:50%;box-shadow:0 0 0 2px #1c1a1e,inset 0 0 0 2px #1c1a1e;animation:p 1.2s ease-in-out infinite alternate}
    @keyframes p{to{transform:scale(1.18)}}
    @media(prefers-reduced-motion:reduce){i{animation:none}}
  </style><i hidden></i><section><button type="button" id="poignee" aria-label="Déplacer le bandeau (glisser, ou flèches du clavier)" title="Glisse pour déplacer">⠿</button><span role="status"></span>${boutonPilote}<button type="button" id="stop">Arrêter</button></section>`;
  const texte = ombre.querySelector('span'), rond = ombre.querySelector('i');
  for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'touchstart', 'touchend']) hote.addEventListener(type, (e) => e.stopPropagation());

  let dest = null, ici = null, etapes = null, sorties = {}, zaaps = [];
  // Cases relevées : { id: heure }. Seules celles vues depuis le début du scan comptent : un nouveau scan repart de zéro,
  // et un scan repris garde sa date de départ.
  let vues = {}, fin = '', trouvaille = null; // { quoi, coord, le }
  const indices = new Map(GRAPHE_MOKA.ids.map((id, i) => [id, i]));
  let position = null;
  function publierPosition(id) { if (id !== position) { position = id; stock.set({ position: id }); } }
  const vueRecente = (id) => (vues[id] || 0) >= dest.le;
  const scanne = () => dest?.mode === 'scan';
  const restantes = () => dest.cells.filter((id) => !vueRecente(id));
  const faites = () => dest.cells.length - restantes().length;
  let voyage = null, sansZaap = false; // voyage par zaap en cours, et repli à pied s'il échoue
  let eveil = null; // éveil en cours du zaap de la case : { le, clic }
  let pilote = false, allume = 0, raison = '', clic = null, arrivee = 0, vue = '', lecture = false, reprise = 0;

  const canevas = () => [...document.querySelectorAll('canvas')].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
  const prochaine = () => etapes?.[0];
  const sortie = () => ici?.sorties.find((s) => s.id === prochaine()?.id);
  // Le canevas couvre exactement la map : une position 0-1 se convertit directement en pixels.
  function pointEcran(s) {
    const r = canevas()?.getBoundingClientRect();
    return r && { x: r.left + s.x * r.width, y: r.top + s.y * r.height };
  }
  // La carte dessine le trajet, et signale la pause quand le jeu est masqué (Chrome fige alors son affichage).
  let publie = null;
  function publier({ trajet }) {
    publie = trajet;
    stock.set({ trajet: trajet && { ...trajet, pause: pilote && document.hidden } });
  }
  document.addEventListener('visibilitychange', () => {
    if (!dest || !publie || !chrome.runtime?.id) return;
    publier({ trajet: publie });
    if (!document.hidden) battre();
  });
  function couperPilote(pourquoi) {
    if (!pilote) return;
    pilote = false; clic = eveil = voyage = null; raison = pourquoi || '';
    if (dest && ici && etapes?.length === 0) recalculer(); // coupé pendant l'éveil, déjà à destination
    afficher();
  }
  function afficher() {
    const surMap = ici && coordAffichee() === ici.coord;
    hote.style.display = dest && location.pathname.startsWith('/explore') ? '' : 'none';
    rond.hidden = true;
    if (!dest) return;
    let t = 'lecture de la position…';
    if (surMap && pilote && ici.zaapAEveiller) t = 'éveil du zaap…';
    else if (surMap && !etapes) t = 'aucun chemin connu';
    else if (surMap) {
      const p = prochaine(), s = sortie(), n = etapes.length;
      if (!p) t = 'lecture de la map…';
      else if (p.zaap) t = `prends le zaap vers ${zaaps.find((z) => z.id === p.id)?.coord}`;
      else if (s) {
        t = `sortie ${NOMS[s.ancre] || s.ancre}`;
        const e = pointEcran(s);
        if (e) { rond.hidden = false; rond.style.left = `${e.x}px`; rond.style.top = `${e.y}px`; }
      }
      t += scanne() ? ` (${faites()}/${dest.cells.length} scannées)` : ` (encore ${n} map${n > 1 ? 's' : ''})`;
    }
    const etat = raison || (pilote && surMap && voyage ? 'le pilote s’en occupe…' : pilote && surMap && clic ? 'en marche…' : pilote && mapEnLecture() ? 'lecture de la map…' : '');
    const complet = `🧭 ${dest.nom} : ${t}${etat ? ` · ${etat}` : ''}${trouvaille && Date.now() - trouvaille.le < 60000 ? ` · vu : ${trouvaille.quoi} en ${trouvaille.coord}` : ''}`;
    if (texte.textContent !== complet) texte.textContent = complet;
    if (!prise) poser();
  }
  function terminer(message) {
    fin = message || '';
    dest = etapes = publie = null; pilote = false; raison = ''; clic = eveil = voyage = null;
    stock.set({ dest: null, trajet: null });
    afficher();
    if (message) dire(message);
  }
  // Scan d'une zone : visiter chaque case, de proche en proche. Les zaaps servent à rejoindre la zone, pas à y circuler.
  function recalculerScan() {
    const dedans = dest.cells.includes(ici.id), reste = restantes().filter((id) => id !== ici.id);
    // La dernière case compte aussi : attendre qu'elle soit lue, et son zaap éveillé.
    if (!reste.length && dedans && (!vueRecente(ici.id) || (pilote && ici.zaapAEveiller))) etapes = [];
    else etapes = reste.length ? trouverFouille(ici.id, reste, sorties, dedans ? [] : idsZaaps()) : null;
    if (!etapes) {
      terminer(`Scan terminé : ${dest.nom}.${reste.length ? ` Maps inaccessibles à pied : ${reste.length}.` : ''}`);
      return;
    }
    // Indices plutôt qu'identifiants : la carte range ses cases dans le même ordre, et un scan peut en compter des milliers.
    const aFaire = restantes(), manquantes = new Set(aFaire);
    const parcours = planifierFouille(etapes.at(-1)?.id || ici.id, aFaire.filter((id) => id !== ici.id && !etapes.some((e) => e.id === id)), sorties);
    publier({ trajet: { nom: dest.nom, etapes: [{ id: ici.id }, ...etapes], scan: {
      faites: faites(), total: dest.cells.length, parcours,
      vues: dest.cells.filter((id) => !manquantes.has(id)).map((id) => indices.get(id)), aFaire: aFaire.map((id) => indices.get(id)),
    } } });
    afficher();
  }
  // Appelé quand le relevé d'une case est enregistré.
  function noterVue(id) {
    vues[id] = Date.now();
    stock.set({ vues });
    publierPosition(id);
    if (scanne() && ici?.id === id) recalculer(); else afficher();
  }
  const idsZaaps = () => (sansZaap ? [] : zaaps.map((z) => z.id));
  function recalculer() {
    if (scanne()) { recalculerScan(); return; }
    if (dest.cells.includes(ici.id)) {
      if (pilote && ici.zaapAEveiller) { etapes = []; afficher(); return; } // terminé juste après l'éveil
      terminer(dest.nom === ici.coord ? `Arrivé : ${ici.coord}` : `Arrivé : ${dest.nom} (${ici.coord})`);
      return;
    }
    etapes = trouverTrajet(ici.id, dest.cells, sorties, idsZaaps());
    if (!etapes) couperPilote('pilote arrêté');
    publier({ trajet: etapes && { nom: dest.nom, etapes: [{ id: ici.id }, ...etapes] } });
    afficher();
  }
  async function situer(coord) {
    lecture = true;
    try {
      const [p, z] = await Promise.all([lirePosition(), lireZaaps().catch(() => null)]);
      if (!dest || p?.coord !== coord) { reprise = Date.now() + 750; return; } // au-delà de la mémoire de lireJeu
      ici = p; clic = eveil = voyage = null; arrivee = Date.now();
      if (z) {
        zaaps = z.zaaps;
        ici.zaapAEveiller = z.aEveiller === p.id;
        ici.zaap = z.ici?.id === p.id ? z.ici : null;
      }
      publierPosition(p.id);
      sorties[p.id] = p.sorties.map((s) => s.id);
      stock.set({ sorties });
      recalculer();
    } catch (e) { reprise = Date.now() + 5000; couperPilote(e.message); } finally { lecture = false; }
  }
  /* Bandeau déplaçable : sa place est gardée en proportion de la fenêtre. */
  const bandeau = ombre.querySelector('section');
  let place = null, prise = null;
  function poser() {
    if (!place) return;
    const { offsetWidth: l, offsetHeight: h } = bandeau;
    const x = Math.max(4, Math.min(innerWidth - l - 4, place.x * innerWidth - l / 2)), y = Math.max(4, Math.min(innerHeight - h - 4, place.y * innerHeight - h / 2));
    Object.assign(bandeau.style, { left: `${x}px`, top: `${y}px`, bottom: 'auto', transform: 'none' });
  }
  const centre = () => { const r = bandeau.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  function deplacer(x, y) { place = { x: Math.min(1, Math.max(0, x / innerWidth)), y: Math.min(1, Math.max(0, y / innerHeight)) }; poser(); }
  bandeau.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button:not(#poignee)')) return;
    const [x, y] = centre();
    prise = { dx: e.clientX - x, dy: e.clientY - y };
    bandeau.setPointerCapture(e.pointerId);
    bandeau.classList.add('tire');
  });
  bandeau.addEventListener('pointermove', (e) => { if (prise) deplacer(e.clientX - prise.dx, e.clientY - prise.dy); });
  for (const type of ['pointerup', 'pointercancel']) {
    bandeau.addEventListener(type, () => { if (!prise) return; prise = null; bandeau.classList.remove('tire'); if (place) stock.set({ bandeau: place }); });
  }
  ombre.querySelector('#poignee').addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
    if (!d) return;
    e.preventDefault(); e.stopPropagation();
    const [x, y] = centre();
    deplacer(x + d[0], y + d[1]);
    stock.set({ bandeau: place });
  });
  addEventListener('resize', poser);

  function battre() {
    if (!dest) return;
    const c = coordAffichee();
    // Même règle que pour les relevés : attendre que l'affichage soit stable.
    if (c && c === vue && c !== ici?.coord && !lecture && Date.now() > reprise) situer(c);
    vue = c;
    afficher();
  }
  // Un scan interrompu reste disponible pour « Reprendre » sur la carte.
  function garderScan() {
    if (scanne() && restantes().length) stock.set({ arrete: { ...dest, faites: faites() } });
  }
  function nouvelleDest(d) {
    garderScan();
    dest = d; trouvaille = null; ici = etapes = null; pilote = sansZaap = false; raison = ''; clic = eveil = voyage = null; reprise = 0; vue = '';
    afficher();
    if (scanne()) relireMap(); // la case de départ fait aussi partie du scan
  }

  ombre.querySelector('#stop').onclick = () => { garderScan(); terminer(scanne() ? 'Scan arrêté. Tu peux le reprendre depuis la carte.' : 'Guidage arrêté.'); };
  chrome.storage.onChanged.addListener((c) => {
    if (c.dest && c.dest.newValue?.le !== dest?.le) nouvelleDest(c.dest.newValue || null); // sans effet pour partir(), déjà à jour
  });
  document.documentElement.append(hote);
  (async () => {
    sorties = (await stock.get('sorties')).sorties || {};
    place = (await stock.get('bandeau')).bandeau || null;
    vues = (await stock.get('vues')).vues || {};
    chrome.storage.local.remove('fouillees'); // ancien mode « chercher son zaap »
    const v = (await stock.get('dest')).dest;
    if (v && !dest) nouvelleDest(v);
  })();
  // Rare, Berger ou donjon croisé : rappelé une minute dans le bandeau, la carte garde le repère.
  // Une map relue sans rien (monstre battu, donjon fermé) efface son rappel.
  function signaler(quoi, coord) {
    if (quoi) trouvaille = { quoi, coord, le: Date.now() };
    else if (trouvaille?.coord === coord) trouvaille = null;
    if (dest) afficher();
  }
  const arreter = () => { if (dest) terminer(''); };
  const etat = () => ({ enRoute: !!dest, le: dest?.le ?? null, pilote, raison, ici });
  const outils = { battre, signaler, scanne, noterVue, position: () => ici, vues: () => vues, arreter, etat };
  return outils;
};
