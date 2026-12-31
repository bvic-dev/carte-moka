'use strict';
(() => {
  // Un relevé par map attend dans le stockage de l'extension jusqu'à ce que la carte confirme sa réception.
  async function envoyer() {
    const releves = Object.entries(await chrome.storage.local.get(null)).filter(([k]) => k.startsWith('releve:')).map(([, v]) => v);
    if (releves.length) window.postMessage({ type: 'moka-releves', releves }, location.origin);
  }
  // GPS : la carte choisit la destination, le jeu renvoie le trajet à dessiner.
  const montrerTrajet = async () => {
    const { trajet = null, arrete = null } = await chrome.storage.local.get(['trajet', 'arrete']);
    window.postMessage({ type: 'moka-trajet', trajet, arrete: arrete && { nom: arrete.nom, faites: arrete.faites, total: arrete.cells.length } }, location.origin);
  };
  const montrerPosition = async () => {
    const { position = null } = await chrome.storage.local.get('position');
    window.postMessage({ type: 'moka-position', id: position }, location.origin);
  };
  window.addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== location.origin || e.data?.type !== 'moka-guider') return;
    if (e.data.reprendre) {
      chrome.storage.local.get('arrete').then(({ arrete }) => { if (arrete) chrome.storage.local.set({ dest: arrete, trajet: null, arrete: null }); });
      return;
    }
    if (e.data.oublier) { chrome.storage.local.set({ arrete: null }); return; }
    const d = e.data.dest;
    if (d === null) chrome.storage.local.set({ dest: null, trajet: null });
    else if (Array.isArray(d?.cells) && d.cells.length) chrome.storage.local.set({ dest: { cells: d.cells.map(String), nom: String(d.nom).slice(0, 60), mode: d.mode === 'scan' ? 'scan' : 'aller', le: Date.now() }, trajet: null });
  });
  window.addEventListener('message', async (e) => {
    if (e.source !== window || e.origin !== location.origin || e.data?.type !== 'moka-recus' || !Array.isArray(e.data.recus)) return;
    for (const recu of e.data.recus) {
      const cle = `releve:${recu.cellId}`;
      const v = (await chrome.storage.local.get(cle))[cle];
      if (v?.serverTime !== recu.serverTime) continue; // un relevé plus récent reste en file
      await chrome.storage.local.set({ recu }); // ce qui a changé, à afficher dans le jeu
      await chrome.storage.local.remove(cle);
    }
  });
  // Sauvegarde de la carte : réglages et avancée des scans. Un scan en cours est sauvegardé comme un scan arrêté.
  window.addEventListener('message', async (e) => {
    if (e.source !== window || e.origin !== location.origin) return;
    if (e.data?.type === 'moka-sauver') {
      const { vues = {}, arrete = null, dest = null, bandeau = null, auto = true, sorties = {} } = await chrome.storage.local.get(['vues', 'arrete', 'dest', 'bandeau', 'auto', 'sorties']);
      const scan = dest?.mode === 'scan' ? { ...dest, faites: dest.cells.filter((id) => (vues[id] || 0) >= dest.le).length } : arrete;
      const etat = { vues, arrete: scan, bandeau, auto, sorties };
      window.postMessage({ type: 'moka-sauvegarde', etat }, location.origin);
    } else if (e.data?.type === 'moka-restaurer' && e.data.etat && typeof e.data.etat === 'object') {
      const { vues, arrete, bandeau, auto, sorties } = e.data.etat, actuel = await chrome.storage.local.get(['vues', 'sorties', 'arrete']), n = {};
      if (vues && typeof vues === 'object') { n.vues = { ...actuel.vues }; for (const [id, le] of Object.entries(vues)) if (Number.isFinite(le) && le > (n.vues[id] || 0)) n.vues[id] = le; }
      if (sorties && typeof sorties === 'object') n.sorties = { ...sorties, ...actuel.sorties };
      if (!actuel.arrete && Array.isArray(arrete?.cells) && Number.isFinite(arrete.le)) n.arrete = arrete;
      if (Number.isFinite(bandeau?.x) && Number.isFinite(bandeau?.y)) n.bandeau = bandeau;
      if (typeof auto === 'boolean') n.auto = auto;
      await chrome.storage.local.set(n);
    }
  });
  const montrerCaravanes = async () => {
    const { caravanes = null } = await chrome.storage.local.get('caravanes');
    window.postMessage({ type: 'moka-caravanes', liste: caravanes?.liste || [] }, location.origin);
  };
  // Écran Équipe : la page demande, un onglet du jeu lit, et le résultat revient ici. La réponse immédiate donne les dernières données connues.
  const montrerEquipe = async () => {
    const { equipe = null, portraits = {} } = await chrome.storage.local.get(['equipe', 'portraits']);
    window.postMessage({ type: 'moka-equipe', equipe, portraits }, location.origin);
  };
  window.addEventListener('message', async (e) => {
    if (e.source !== window || e.origin !== location.origin || e.data?.type !== 'moka-equipe-demande') return;
    // Après un ↻ de l'extension, cette page garde l'ancien script, qui n'a plus accès au stockage.
    if (!chrome.runtime?.id) { window.postMessage({ type: 'moka-equipe', recharger: true }, location.origin); return; }
    await chrome.storage.local.set({ equipeDemande: Date.now() });
    await montrerEquipe();
  });
  const montrerBestiaire = async () => {
    const { bestiaire = null } = await chrome.storage.local.get('bestiaire');
    window.postMessage({ type: 'moka-bestiaire', bestiaire }, location.origin);
  };
  const montrerOpti = async () => {
    const { opti = null } = await chrome.storage.local.get('opti');
    window.postMessage({ type: 'moka-opti', opti }, location.origin);
  };
  const montrerAteliers = async () => {
    const { ateliers = null } = await chrome.storage.local.get('ateliers');
    window.postMessage({ type: 'moka-ateliers', ateliers }, location.origin);
  };
  const montrerInventaire = async () => {
    const { inventaire = null } = await chrome.storage.local.get('inventaire');
    window.postMessage({ type: 'moka-inventaire', inventaire }, location.origin);
  };
  const montrerQuetes = async () => {
    const { quetes = null } = await chrome.storage.local.get('quetes');
    window.postMessage({ type: 'moka-quetes', quetes }, location.origin);
  };
  const montrerPrerequis = async () => {
    const { prerequis = {} } = await chrome.storage.local.get('prerequis');
    window.postMessage({ type: 'moka-prerequis', prerequis }, location.origin);
  };
  // Demandé seulement par la page « Aider le site ».
  const montrerPseudo = async () => {
    const { pseudo = null } = await chrome.storage.local.get('pseudo');
    window.postMessage({ type: 'moka-pseudo', pseudo: pseudo?.nom || null }, location.origin);
  };
  montrerPrerequis();
  let tour = Promise.resolve();
  window.addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== location.origin || !chrome.runtime?.id) return;
    if (e.data?.type === 'moka-opti-demande') chrome.storage.local.set({ optiDemande: Date.now() }).then(montrerOpti);
    else if (e.data?.type === 'moka-pseudo-demande') chrome.storage.local.set({ pseudoDemande: Date.now() }).then(montrerPseudo);
    else if (e.data?.type === 'moka-quetes-demande') chrome.storage.local.set({ quetesDemande: Date.now() }).then(montrerQuetes);
    else if (e.data?.type === 'moka-inventaire-demande') chrome.storage.local.set({ inventaireDemande: Date.now() }).then(montrerInventaire);
    else if (e.data?.type === 'moka-ateliers-demande') chrome.storage.local.set({ ateliersDemande: Date.now() }).then(montrerAteliers);
    else if (e.data?.type === 'moka-bestiaire-demande') chrome.storage.local.set({ bestiaireDemande: Date.now() }).then(montrerBestiaire);
  });
  chrome.storage.onChanged.addListener((c) => {
    if (c.equipe || c.portraits) montrerEquipe();
    if (c.bestiaire) montrerBestiaire();
    if (c.ateliers) montrerAteliers();
    if (c.opti) montrerOpti();
    if (c.inventaire) montrerInventaire();
    if (c.quetes) montrerQuetes();
    if (c.pseudo) montrerPseudo();
    if (c.prerequis) montrerPrerequis();
    if (c.caravanes) montrerCaravanes();
    if (c.trajet || c.dest || c.arrete) montrerTrajet();
    if (c.position) montrerPosition();
    if (Object.entries(c).some(([k, v]) => k.startsWith('releve:') && v.newValue)) envoyer();
  });
  envoyer();
  montrerTrajet();
  montrerPosition();
  montrerCaravanes();
  montrerEquipe();
})();
