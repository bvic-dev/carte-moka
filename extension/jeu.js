'use strict';
(() => {
  const hote = document.createElement('div');
  hote.style.cssText = 'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:2147483000';
  const ombre = hote.attachShadow({ mode: 'open' });
  ombre.innerHTML = `<style>
    :host{font:600 14px/1.3 system-ui,sans-serif}
    div{display:flex;flex-direction:column;align-items:center;gap:6px}
    button{font:inherit;color:#f4e6bd;background:#1c1a1ee6;border:1px solid #9a7b3f;border-radius:6px;padding:8px 14px;cursor:pointer}
    button:hover{background:#322c27}
    button:disabled{opacity:.6;cursor:wait}
    button:focus-visible{outline:2px solid #ffc53d;outline-offset:2px}
    label{display:flex;align-items:center;gap:6px;color:#f4e6bd;background:#1c1a1ee6;border-radius:6px;padding:8px 10px;cursor:pointer}
    input{margin:0;accent-color:#c9a04f}
    .ligne{flex-direction:row}
    p{margin:0;max-width:80vw;color:#fff;background:#1c1a1ee6;border-radius:6px;padding:6px 10px;font-weight:500}
    p:empty{display:none}
  </style><div><div class="ligne"><button type="button">Charger la map</button><label title="Charger la map à chaque changement"><input type="checkbox">Auto</label></div><p role="status"></p></div>`;
  const bouton = ombre.querySelector('button'), message = ombre.querySelector('p'), auto = ombre.querySelector('input');

  // Le jeu écoute aussi la souris : un clic sur le bouton ne doit pas déplacer le Moka.
  for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'touchstart', 'touchend']) {
    hote.addEventListener(type, (e) => e.stopPropagation());
  }

  let minuteur;
  function dire(texte) {
    clearTimeout(minuteur);
    message.textContent = texte;
    minuteur = setTimeout(() => { message.textContent = ''; }, 8000);
  }
  const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
  // L'API ignore les PNJ, mais le jeu met un bouton « Parler à … » dans la page quand il y en a un sur la map.
  const lirePnj = () => [...new Set([...document.querySelectorAll('button')]
    .map((b) => b.textContent.trim().match(/^(?:Parler à|Talk to) (.+)$/)?.[1]).filter(Boolean))];
  const ROLES_FAILLE = { source: 'source de la faille', miner: 'gisement bloqué', patrol: 'ronde', outpost: 'poste de garde', capture: 'prise en attente', convoy: 'convoi', withdrawal: 'retrait' };
  const direFailles = (r) => (r.failles || []).map((f) => `${ROLES_FAILLE[f.role] || 'faille'}${f.rompu ? ', fil rompu' : f.vers ? ', fil doré' : ''}`);
  function resume({ coord, releve, manques }) {
    const parts = [pluriel(releve.sites.length, 'ressource')];
    if (releve.zaaps?.local) parts.push('1 zaap');
    if (releve.village) parts.push('1 village');
    if (releve.pnj.length) parts.push(`PNJ ${releve.pnj.join(', ')}`);
    if (releve.portails?.length) parts.push(pluriel(releve.portails.length, 'donjon'));
    if (releve.berger) parts.unshift('le Berger est ici !');
    for (const m of releve.monstres.filter((x) => x.rare)) parts.unshift(`${m.rare} ici !`);
    parts.unshift(...direFailles(releve));
    return `${coord} : ${parts.join(', ')}${manques.length ? ` (non lus : ${manques.join(', ')})` : ''}`;
  }
  // La carte répond avec ce qui a changé ; sans réponse, c'est qu'elle est fermée.
  function attendreRecu({ cellId, serverTime }) {
    return new Promise((fin) => {
      const finir = (recu) => { clearTimeout(limite); chrome.storage.onChanged.removeListener(suivi); fin(recu); };
      const suivi = (c) => { const r = c.recu?.newValue; if (r?.cellId === cellId && r.serverTime === serverTime) finir(r); };
      const limite = setTimeout(() => finir(null), 2500);
      chrome.storage.onChanged.addListener(suivi);
    });
  }
  // Ce qui compte comme un changement : ni les quantités, ni l'heure du relevé.
  const signature = (r) => JSON.stringify([r.sites.map((s) => s.siteId).sort(), r.zaaps, r.village, r.pnj, !!r.berger, r.monstres?.filter((m) => m.rare).map((m) => m.id), (r.failles || []).map((f) => [f.role, f.vers, f.rompu]), (r.portails || []).map((p) => p.id).sort()]);

  let occupe = false, sitesIci = null;
  async function charger(automatique) {
    const lu = await collecterMap(), { releve } = lu;
    // Si l'écran affiche encore une autre map, ses PNJ ne sont pas ceux de ce relevé.
    releve.pnj = coordAffichee() === lu.coord ? lirePnj() : [];
    releve.auto = automatique;
    releve.coord = lu.coord;
    const vus = [releve.berger && 'le Berger', ...releve.monstres.map((m) => m.rare), ...direFailles(releve), releve.portails?.length && 'donjon ouvert'].filter(Boolean);
    guide.signaler(vus.join(', '), lu.coord);
    const cle = `releve:${releve.cellId}`;
    const enAttente = (await chrome.storage.local.get(cle))[cle];
    const reponse = attendreRecu(releve);
    await chrome.storage.local.set({ [cle]: releve });
    guide.noterVue(releve.cellId);
    sitesIci = { coord: lu.coord, sites: lu.sites };
    noterPrerequis(lu.sites);
    if (!automatique) dire(`${resume(lu)}. Envoi…`);
    relevee = lu.coord; // le pilote peut repartir, sans attendre la réponse de la carte
    const suite = reponse.then((recu) => montrerBilan(recu, lu, automatique, enAttente));
    if (!automatique) await suite;
    return lu.coord;
  }
  function montrerBilan(recu, lu, automatique, enAttente) {
    const { releve } = lu;
    if (recu?.erreur) dire(recu.erreur);
    else if (recu) {
      if (recu.bilan) dire(`${lu.coord} : ${recu.bilan}`);
      else if (!automatique) dire(`${resume(lu)}. Rien de nouveau.`);
    } else if (!automatique || !enAttente || signature(enAttente) !== signature(releve)) {
      dire(`${resume(lu)}. Gardé, il sera ajouté quand tu ouvriras ta carte.`);
    }
  }

  bouton.onclick = async () => {
    if (!chrome.runtime?.id) { dire('L’extension a été mise à jour. Recharge la page du jeu.'); return; }
    if (occupe) return;
    occupe = bouton.disabled = true;
    try { faite = await charger(false); } catch (e) { dire(e.message); } finally { occupe = bouton.disabled = false; }
  };

  /* Mode automatique : une lecture par changement de map, une fois l'affichage stable. */
  let faite = '', relevee = '', vue = '', essais = 0, reprise = 0;
  const lireSeul = () => auto.checked || guide.scanne(); // un scan lit chaque map, même sans « Auto »
  async function surveiller() {
    // Le jeu change de page sans recharger : le bouton ne sert que sur l'exploration.
    hote.style.display = location.pathname.startsWith('/explore') ? '' : 'none';
    if (!chrome.runtime?.id) { clearInterval(boucle); surArret(); message.textContent = 'L’extension a été mise à jour. Recharge la page du jeu.'; return; }
    const ici = coordAffichee(), stable = ici === vue;
    if (ici && sitesIci?.coord === ici && document.querySelector('.resource-site-panel')) noterPrerequis(sitesIci.sites); // le Moka joué est devant : le jeu répond à coup sûr
    if (!ici) faite = ''; // combat ou dialogue : relire la map au retour, elle a pu changer
    if (!stable) { vue = ici; essais = 0; reprise = 0; }
    if (!lireSeul() || !ici || !stable || ici === faite || occupe || essais >= 3 || Date.now() < reprise) return;
    occupe = true;
    try {
      const lue = await charger(true);
      if (lue === ici) faite = ici; else throw new Error('Map pas encore affichée');
    } catch (e) {
      essais++;
      reprise = Date.now() + 5000;
      if (essais === 3) {
        dire(`Chargement automatique : ${e.message}`);
        if (guide.position()?.coord === ici) guide.noterVue(guide.position().id); // ne pas bloquer un scan sur cette case
      }
    } finally { occupe = false; }
  }
  auto.onchange = () => { faite = ''; essais = 0; chrome.storage.local.set({ auto: auto.checked }); };
  let aChaqueTour = () => {}, surArret = () => {};
  // Le pilote laisse finir la lecture d'une nouvelle map avant de repartir.
  const mapEnLecture = () => lireSeul() && relevee !== coordAffichee() && essais < 3;
  const guide = creerGuide({ dire, mapEnLecture, relireMap: () => { if (lireSeul()) { faite = relevee = ''; essais = 0; } } });
  const boucle = setInterval(() => { surveiller(); if (chrome.runtime?.id) { guide.battre(); aChaqueTour(); } }, 250);
  chrome.storage.local.get('auto').then((v) => { auto.checked = v.auto !== false; });
  document.documentElement.append(hote);

  // Caravanes : une lecture par minute, quelle que soit la page du jeu, tous onglets confondus.
  async function suivreCaravanes() {
    if (!chrome.runtime?.id) { clearInterval(minute); return; }
    const { caravanes } = await chrome.storage.local.get('caravanes');
    if (Date.now() - (caravanes?.le || 0) < 55000) return;
    const liste = await lireCaravanes().catch(() => null);
    if (liste) await chrome.storage.local.set({ caravanes: { le: Date.now(), liste } });
  }
  const minute = setInterval(suivreCaravanes, 60000);
  suivreCaravanes();
})();
