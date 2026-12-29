'use strict';
// Noms, stats et images des objets du jeu, communs au Bestiaire et aux Ateliers. Utilise les outils d'equipe.js.
window.Objets = (() => {
  const IMAGES = 'https://mokaonline.com/assets/';
  const NOMS_STATS = { strength: 'Force', intelligence: 'Intelligence', agility: 'Agilité', luck: 'Chance', wisdom: 'Sagesse', health: 'PV', health_point: 'Vitalité', physical_defense: 'Déf. physique', magic_defense: 'Déf. magique', mana: 'Mana', energy: 'Énergie', initiative: 'Initiative', mana_regen: 'Régén. mana', energy_regen: 'Régén. énergie' };
  const TYPES = { helmet: 'Casque', chest: 'Plastron', boot: 'Bottes', ring: 'Anneau', amulet: 'Amulette', belt: 'Ceinture', physical: 'physique', magical: 'magique' };
  const stat = (s) => propre(NOMS_STATS, s) || lisible(s), nomObjet = (o) => (/_seal$/.test(o.id) && propre(window.DONJONS, o.id.slice(0, -5)) ? `Sceau de donjon, ${window.DONJONS[o.id.slice(0, -5)]}` : null) || propre(window.RESSOURCES, o.id)?.nom || propre(window.OBJETS, o.id) || o.nom || lisible(o.id);
  const sansAccent = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // Le jeu range les images de base dans « resources » ou « idle », sans le dire, et n'en donne pas pour ce qu'on n'a pas en stock.
  // Avec l'identifiant d'une ressource, on essaie donc les deux ; à défaut, une lettre.
  const EXCEPTIONS = { dusksteel_ore: 'idle/dusk_steel_ore.png' };
  const valide = (c) => typeof c === 'string' && /^[\w./-]+\.(webp|png|svg)$/.test(c) && !c.includes('..');
  function image(chemin, secours, cls, ressource) {
    const vide = () => h('span', { class: cls === 'trogne' ? '' : 'sans', 'aria-hidden': 'true' }, [...secours].slice(0, cls === 'trogne' ? 2 : 1).join(''));
    const nom = valide(chemin) ? chemin : /^[a-z0-9_]+$/.test(ressource || '') ? `${ressource}.png` : null, special = propre(EXCEPTIONS, ressource) || propre(window.IMAGES_RESSOURCES, ressource);
    const essais = [...(special ? [special] : []), ...(!nom ? [] : nom.includes('/') ? [nom] : [`resources/${nom}`, `idle/${nom}`])];
    if (!essais.length) return vide();
    const i = h('img', { alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }), suivant = () => { const e = essais.shift(); if (e) i.src = IMAGES + e; else i.replaceWith(vide()); };
    i.onerror = suivant;
    suivant();
    return i;
  }
  // Les premières runes arrivent avec leur image intégrée (plus de 100 Ko, écartée par l'extension) : la même existe dans « runes/legacy ».
  const imageRune = (r) => r.image || (propre(window.RUNES_BIOMES, r.id) ? `runes/${window.RUNES_BIOMES[r.id]}/${r.id}.webp` : null) || (/^[a-z0-9_]+$/.test(r.id || '') ? `runes/legacy/${r.id}.webp` : null);
  // Rangée « Casque, Plastron… » sous les genres : visible seulement pour l'équipement.
  const EMPLACEMENTS = ['helmet', 'chest', 'belt', 'boot', 'amulet', 'ring'];
  function filtreEmplacement(zone, changer) {
    let choix = 'tous';
    zone.append(...[['tous', 'Tout l’équipement'], ...EMPLACEMENTS.map((t) => [t, TYPES[t]])].map(([t, n]) => h('button', { type: 'button', 'data-t': t, 'data-nom': n, 'aria-pressed': S(t === choix), onclick: () => { choix = t; changer(); } }, n)));
    return {
      actif: (genre) => genre === 'equipement' && choix !== 'tous',
      remettre: () => { choix = 'tous'; },
      garde: (genre, type) => genre !== 'equipement' || choix === 'tous' || type === choix,
      dessiner: (genre, compter) => { zone.hidden = genre !== 'equipement'; for (const b of zone.children) { b.setAttribute('aria-pressed', S(b.dataset.t === choix)); if (compter) ecrire(b, `${b.dataset.nom} ${compter(b.dataset.t)}`); } },
    };
  }
  return { filtreEmplacement, imageRune, TYPES, stat, nomObjet, sansAccent, image };
})();
