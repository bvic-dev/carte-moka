'use strict';
// Plus court trajet entre une case et la plus proche des cibles. Un changement de map compte 1, un zaap 2.
// À distance égale, note(id) départage les cibles : la plus petite gagne.
// sorties : vraies sorties déjà lues en jeu ({ id: [ids] }), prioritaires sur le voisinage de la carte.
globalThis.trouverTrajet = function trouverTrajet(depart, cibles, sorties = {}, zaaps = [], note = null) {
  const { ids, voisins } = globalThis.GRAPHE_MOKA;
  const index = trouverTrajet.index ||= new Map(ids.map((id, i) => [id, i]));
  if (!index.has(depart)) return null;
  const buts = new Set(cibles), avant = new Map([[depart, null]]), couts = new Map([[depart, 0]]), niveaux = [[depart]];
  for (let d = 0; d < niveaux.length; d++) {
    const niveau = (niveaux[d] || []).filter((id) => couts.get(id) === d); // les autres ont un chemin plus court
    const atteints = niveau.filter((id) => buts.has(id));
    if (atteints.length) {
      const but = note ? atteints.reduce((a, b) => (note(b) < note(a) ? b : a)) : atteints[0];
      const etapes = [];
      for (let x = but; avant.get(x); x = avant.get(x).id) etapes.unshift({ id: x, zaap: avant.get(x).zaap });
      return etapes;
    }
    for (const id of niveau) {
      const suivre = (vers, cout, zaap) => {
        if (vers === id || !index.has(vers) || couts.get(vers) <= d + cout) return;
        couts.set(vers, d + cout);
        avant.set(vers, { id, zaap });
        (niveaux[d + cout] ||= []).push(vers);
      };
      for (const v of sorties[id] || voisins[index.get(id)].map((i) => ids[i])) suivre(v, 1, false);
      if (zaaps.includes(id)) for (const z of zaaps) suivre(z, 2, true);
    }
  }
  return null;
};

// Parcours complet d'un scan, sous forme d'indices de cases : la même règle, répétée jusqu'à épuisement.
globalThis.planifierFouille = function planifierFouille(depart, restantes, sorties = {}) {
  const { ids } = globalThis.GRAPHE_MOKA, index = trouverTrajet.index ||= new Map(ids.map((id, i) => [id, i]));
  const reste = new Set(restantes), parcours = [index.get(depart)];
  for (let ici = depart; reste.size;) {
    const etapes = trouverFouille(ici, [...reste], sorties);
    if (!etapes?.length) break;
    for (const e of etapes) { reste.delete(e.id); parcours.push(index.get(e.id)); }
    ici = etapes.at(-1).id;
  }
  return parcours;
};

// Prochaine case à fouiller : la plus proche, en finissant d'abord les recoins pour ne pas devoir y revenir.
globalThis.trouverFouille = function trouverFouille(depart, restantes, sorties = {}, zaaps = []) {
  const { ids, voisins } = globalThis.GRAPHE_MOKA, reste = new Set(restantes);
  const index = trouverFouille.index ||= new Map(ids.map((id, i) => [id, i]));
  const autour = (id) => (sorties[id] || (voisins[index.get(id)] || []).map((i) => ids[i])).filter((v) => reste.has(v)).length;
  return trouverTrajet(depart, restantes, sorties, zaaps, autour);
};
