'use strict';
// « Ajouté récemment » : les dernières découvertes entrées sur le site (data/ajouts.js), sur l'Accueil et la page Nouveautés. Sert aussi au mur et à la marque « Nouveau » du Bestiaire.
window.Ajouts = (() => {
  const JOURS = 7, liste = window.AJOUTS || [], e = (t, x = {}, ...enfants) => { const n = Object.assign(document.createElement(t), x); n.append(...enfants.filter((y) => y)); return n; };
  const nom = (id) => window.MONSTRES?.[id] || { black_sheep: 'Mouton noir', armored_sheep: 'Mouton Maillé' }[id] || window.RESSOURCES?.[id]?.nom || window.OBJETS?.[id] || id.replace(/_/g, ' '), cases = new Map((window.CARTE?.cells || []).map((x) => [x.id, x]));
  const majuscule = (s) => s[0].toUpperCase() + s.slice(1), chercher = (id) => `equipe.html?q=${encodeURIComponent(nom(id))}#trouver`;
  // Une clé comme « butin:cactrogne:briar_hook » → { nom, ou, href }.
  function lire(cle) {
    const [quoi, ...reste] = cle.split(':'), x = reste.at(-1), k = cases.get(x);
    if (k) return { nom: { zaap: 'un zaap', village: 'un village' }[quoi] || 'un lieu', ou: window.BIOMES[k.b][0], href: `index.html#${k.c.map(Math.round).join(',')}` };
    if (quoi === 'butin') return { nom: nom(x), ou: `sur ${nom(reste[0])}`, href: chercher(x) };
    if (quoi === 'lieu') return { nom: nom(x), ou: window.BIOMES[reste[0]]?.[0] || reste[0], href: `index.html#monstre=${x}` };
    if (quoi === 'rune') return { nom: nom(x), ou: 'fiche de la rune', href: chercher(x) };
    return { nom: nom(x), ou: { recette: 'recette', monstre: 'monstre', prerequis: 'conditions de récolte' }[quoi] || '', href: quoi === 'pnj' ? 'index.html' : chercher(x) };
  }
  const jour = (d) => new Date(`${d}T12:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  const recent = (d) => (Date.now() - new Date(`${d}T00:00`)) / 864e5 < JOURS, neufs = new Set(liste.filter((a) => recent(a.le)).flatMap((a) => a.cles));
  // La même rune trouvée sur un monstre et décrite le même jour ne compte qu'une fois.
  const sansDouble = (cles) => cles.filter((c) => !c.startsWith('rune:') || !cles.some((b) => b.startsWith('butin:') && b.endsWith(c.slice(4))));
  const boite = document.getElementById('derniers');
  if (boite && liste.length) {
    const max = Number(boite.dataset.max) || Infinity, tous = liste.flatMap((a) => sansDouble(a.cles).map((c) => ({ ...lire(c), le: a.le, de: a.de }))), l = tous.slice(0, max);
    boite.replaceChildren(e('h2', {}, 'Ajouté récemment'), e('ul', { className: 'derniers' }, ...l.map((x) => e('li', {}, e('a', { href: x.href }, majuscule(x.nom)), e('span', {}, x.ou), e('small', {}, `${jour(x.le)}${x.de ? `, par ${x.de}` : ''}`)))),
      max < Infinity ? e('p', {}, e('a', { href: 'nouveautes.html' }, tous.length > max ? `Voir les ${tous.length} ajouts et les nouveautés du site` : 'Voir les nouveautés du site')) : '');
  }
  return { lire, estNeuf: (cle) => neufs.has(cle) };
})();
