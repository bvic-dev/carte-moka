'use strict';
// Le savoir commun dans les pages : lieux ajoutés à la carte, et vues « commun + à toi » pour les écrans. Calculs dans commun-calcul.js, données dans data/commun.js.
(() => {
  const C = window.CommunCalcul, commun = window.COMMUN || C.VIDE();
  const lire = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  // Les lieux rejoignent ceux des fichiers de la carte, sans doublon.
  const unir = (nom, l, cle) => { const vus = new Set((window[nom] || []).map(cle)); window[nom] = [...(window[nom] || []), ...l.filter((x) => !vus.has(cle(x)))]; };
  unir('ZAAPS', commun.lieux.zaaps, (z) => z.cell); unir('VILLAGES', commun.lieux.villages, (v) => v.cell); unir('PNJ', commun.lieux.pnj, (p) => p.nom); unir('GISEMENTS', commun.lieux.gisements, (g) => g.id);
  for (const [r, p] of Object.entries(commun.prerequis)) if (window.PREREQUIS) window.PREREQUIS[r] ||= p;
  const CLES = { carte: 'carte-moka-v1', bestiaire: 'carte-moka-bestiaire', ateliers: 'carte-moka-ateliers', opti: 'carte-moka-opti', quetes: 'carte-moka-quetes', prerequis: 'carte-moka-prerequis' };
  // Mes découvertes : les lieux déjà publiés sont comptés aussi, la page les a retirés de ma copie.
  function miennes() { return C.extraire(Object.fromEntries(Object.entries(CLES).map(([k, v]) => [k, lire(v)])), new Date().toISOString()); }
  const connus = { faune: (b, m) => ((window.FAUNE || {})[b] || window.FAUNE_PAR_DEFAUT || []).includes(m) || (b === window.BIOME_BERGER && m === 'pasture_shepherd'), prerequis: (r) => !!window.PREREQUIS?.[r] };
  window.Commun = {
    donnees: commun, lire,
    bestiaire: (p) => C.vueBestiaire(commun, p), ateliers: (p) => C.vueAteliers(commun, p), opti: (p) => C.vueOpti(commun, p),
    // Quantité de gisements connus, par ressource : ceux de tout le monde et les miens.
    gisements() {
      const v = lire(CLES.carte) || {}, m = new Map((window.GISEMENTS || []).map((g) => [g.id, g])), l = {};
      for (const g of Array.isArray(v.ajouts) ? v.ajouts : []) m.set(g.id, g);
      for (const g of m.values()) if (!(v.epuises?.[g.id] >= (g.vu || ''))) l[g.resource] = (l[g.resource] || 0) + 1;
      return l;
    },
    niveaux(b, m) { return commun.faune[b]?.[m] || null; },
    trouvailles() {
      const moi = miennes(), pnj = new Set((window.PNJ || []).map((p) => p.nom)), zaaps = new Set((window.ZAAPS || []).map((z) => z.cell)), x = C.trouvailles(commun, moi, connus);
      return { ...x, liste: x.liste.filter((t) => !(t.quoi === 'pnj' && pnj.has(t.nom)) && !(t.quoi === 'zaap' && zaaps.has(t.cell))), moi };
    },
  };
})();
