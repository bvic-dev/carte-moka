'use strict';
// Écran Inventaire : le sac, les ventes et ce qui manque. Calculs dans inventaire-calcul.js. Rien n'est envoyé au jeu.
(() => {
  const I = window.InventaireCalcul, CLE_I = 'carte-moka-inventaire', CLE_C = 'carte-moka-collection', CLE_B = 'carte-moka-objectifs', { TYPES, stat, nomObjet, sansAccent, image, filtreEmplacement } = window.Objets;
  const GENRES = [['tous', 'Tout'], ['ressource', 'Ressources'], ['equipement', 'Équipement'], ['rune', 'Runes'], ['plat', 'Plats'], ['sceau', 'Sceaux']];
  const GROUPES_I = { fabriquer: 'Fabricable maintenant', marche: 'À acheter au marché', recolte: 'À récolter', butin: 'Butin de monstre', manque: 'Il manque des ingrédients', combat: 'Au combat', chercher: 'Gisement à découvrir', apprendre: 'Recette à apprendre', inconnu: 'Origine inconnue' };
  const MONNAIES = { hornmark: 'Marque-Corne', cubit: 'Cubit', obol: 'Obole', eyemark: 'Marque-Œil', rootseed: 'Graine-Racine' }, RARETES = { uncommon: 'Peu commun', rare: 'Rare', epic: 'Épique', legendary: 'Légendaire' };
  const ETATS = { active: 'En vente', ordered: 'Vendue', cancelled: 'Annulée', expired: 'Expirée' };
  const PARTIES_I = { ressources: 'les ressources', plats: 'les plats', sceaux: 'les sceaux', monnaies: 'les monnaies', ventes: 'tes offres', marche: 'le marché', caravanes: 'tes caravanes' };
  const fermes = new Set(), ouverts = new Set(['fabriquer', 'marche', 'recolte']), entiers = new Set();
  let choisi = null, inv = null, genre = GENRES.some(([g]) => g === sessionStorage.getItem('moka-genre')) ? sessionStorage.getItem('moka-genre') : 'tous', demande = 0, demandeB = 0, contactI = false, collection = {}, objectifs = [], tout = null;
  const lireLocal = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const ecrireLocal = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { annoncer('Réglage non enregistré : le stockage du navigateur est plein.'); } };
  // { "genre:id": [date, "vu" | "main"] } : le jeu ne garde pas la trace de ce qu'on n'a plus, la page si.
  const c0 = lireLocal(CLE_C); if (c0 && typeof c0 === 'object' && !Array.isArray(c0)) collection = c0;
  const b0 = lireLocal(CLE_B); if (Array.isArray(b0)) objectifs = b0.filter((x) => typeof x === 'string');

  function preparer() {
    // Preuves de ce que j'ai eu : mes lectures seulement. Façons de l'obtenir : tout le savoir commun.
    const mesAteliers = lireLocal('carte-moka-ateliers'), monLivre = lireLocal('carte-moka-bestiaire'), livreLu = Array.isArray(monLivre?.pages) ? { stocks: {}, usages: {}, ...monLivre } : null;
    const ateliers = window.Commun ? window.Commun.ateliers(Array.isArray(mesAteliers?.recettes) ? mesAteliers : null) : mesAteliers, bestiaire = window.Commun ? window.Commun.bestiaire(livreLu) : monLivre, opti = window.OptiDonnees?.lire() || null;
    const gisements = window.Commun?.gisements() || {}, biomes = {};
    for (const [b, v] of Object.entries(window.RESSOURCES_BIOMES || {})) for (const r of new Set(Object.values(v).flat())) (biomes[r] ||= []).push(b);
    const objets = I.rassembler({ inv, ateliers, opti, catalogue: window.CATALOGUE_RESSOURCES, runes: window.CATALOGUE_RUNES });
    let neuf = false;
    for (const k of I.preuves(objets, inv, monLivre)) if (!Object.hasOwn(collection, k)) { collection[k] = [Date.now(), 'vu']; neuf = true; }
    if (neuf) ecrireLocal(CLE_C, collection);
    tout = { objets, contexte: { ateliers, inv, bestiaire, gisements, biomes, zones: window.RUNES_BIOMES }, complet: !!(inv?.ressources && opti && mesAteliers), sans: !inv && !opti };
    dispatchEvent(new Event('inventaire-maj'));
  }
  const eu = (o) => Object.hasOwn(collection, o.cle);
  const imageDe = (o) => image((o.genre === 'rune' ? window.Objets.imageRune(o) : o.image) || (o.genre === 'plat' ? `recipes/${o.id}.png` : o.id === 'silent_pastures_seal' ? 'dungeon-portals/silent-pastures-seal.webp' : o.id === 'runic_maul_seal' ? 'runes/legacy/windy_slap.webp' : null), nomObjet(o), '', o.genre === 'ressource' ? o.id : null);
  const nomMonstre = (id) => propre(window.MONSTRES, id) || { black_sheep: 'Mouton noir', armored_sheep: 'Mouton Maillé' }[id] || lisible(id);
  const nomMonnaie = (c) => propre(MONNAIES, c) || lisible(c);
  function resume(o) {
    if (o.genre === 'equipement') return [propre(TYPES, o.type), o.niveau > 1 && `niveau ${o.niveau}`, o.portes && `${o.portes} porté${o.portes > 1 ? 's' : ''}`].filter(Boolean).join(', ');
    if (o.genre === 'rune') return [`Rune ${propre(TYPES, o.type) || ''}`.trim(), o.portes && `${o.portes} portée${o.portes > 1 ? 's' : ''}`].filter(Boolean).join(', ');
    return o.genre === 'plat' ? 'Plat' : o.genre === 'sceau' ? 'Sceau' : propre(RARETES, o.rarete) || '';
  }
  const biomesDe = (l) => (l.length > 2 ? `${l.length} biomes` : enumerer(l.map((b) => window.BIOMES[b]?.[0] || lisible(b))));
  function direPiste(p) {
    if (p.quoi === 'fabriquer') return `Tu as de quoi en faire ${p.nb}`;
    if (p.quoi === 'marche') return `Au marché : ${p.prix.n} ${nomMonnaie(p.prix.code)}, tu en as ${p.prix.a}${p.trajet ? `, trajet d’environ ${minutes(p.trajet * 1000)}` : ''}`;
    if (p.quoi === 'manque' && tout.sans) return `${p.fonderie ? 'À la fonderie' : 'À fabriquer'} avec ${enumerer(p.manques.map(([r, , n]) => `${n} ${nomObjet({ id: r })}`))}`;
    if (p.quoi === 'manque' && p.pasApprise) return `Recette pas encore apprise, connue du site${p.manques.length ? `. Il manque ${enumerer(p.manques.map(([r, n]) => `${n} ${nomObjet({ id: r })}`))}` : ''}`;
    if (p.quoi === 'manque') return p.verrou && !p.manques.length ? 'Demande un niveau de fonderie plus haut' : `${p.fonderie ? 'Fonderie : il' : 'Il'} manque ${enumerer(p.manques.map(([r, n]) => `${n} ${nomObjet({ id: r })}`))}${p.verrou ? ', et un niveau de fonderie plus haut' : ''}`;
    if (p.quoi === 'recolte') return `${p.nb} gisement${p.nb > 1 ? 's' : ''} connu${p.nb > 1 ? 's' : ''} sur ta carte`;
    if (p.quoi === 'chercher') return `${tout.sans ? 'À récolter' : 'Gisement à découvrir'} : ${biomesDe(p.biomes)}`;
    if (p.quoi === 'combat' && p.biome) return `Butin d’un monstre du biome ${biomesDe([p.biome])}. On ne sait pas encore lequel`;
    if (p.quoi === 'combat') return `Sans doute sur ${enumerer(p.monstres.map(nomMonstre))}${p.monstres.length > 1 ? ', qui ont' : ', qui a'} encore du butin caché`;
    if (p.quoi === 'butin') return `Déjà trouvé sur ${enumerer(p.monstres.map(nomMonstre))}`;
    return p.quoi === 'apprendre' ? 'Recette pas encore apprise' : p.rune ? 'Ne se fabrique pas à l’atelier. Peut-être un butin de monstre : le jeu ne le dit pas' : 'Le jeu ne dit pas où le trouver';
  }
  function viser(o) { const i = objectifs.indexOf(o.cle); if (i < 0) objectifs.push(o.cle); else objectifs.splice(i, 1); ecrireLocal(CLE_B, objectifs); annoncer(`${nomObjet(o)} ${i < 0 ? 'ajouté à' : 'retiré de'} tes objectifs.`); dessiner(); }
  function marquer(o) { if (eu(o)) delete collection[o.cle]; else collection[o.cle] = [Date.now(), 'main']; ecrireLocal(CLE_C, collection); annoncer(eu(o) ? `${nomObjet(o)} : noté comme déjà eu.` : `${nomObjet(o)} : remis dans ce qui te manque.`); dessiner(); }
  const enBref = (o) => { const p = !tout.sans && !o.nb && !eu(o) && I.pistes(o, tout.contexte)[0]; return !p ? '' : p.quoi === 'fabriquer' ? `×${p.nb} possible${p.nb > 1 ? 's' : ''}` : p.quoi === 'manque' && p.manques.length ? `manque ${p.manques.reduce((t, [, n]) => t + n, 0)}` : ''; };
  // Une case : image, nom, quantité. Le détail s'ouvre à côté.
  const caseObjet = (o) => { const nom = nomObjet(o), vise = objectifs.includes(o.cle), fait = vise && eu(o), bref = enBref(o); return h('li', {}, h('button', { type: 'button', class: `${o.nb || tout.sans ? '' : 'absent'} ${fait ? 'vise fait' : vise ? 'vise' : ''}`, 'aria-pressed': choisi === o.cle ? 'true' : 'false', 'aria-label': `${nom}${o.nb ? `, ${o.nb} dans ton sac` : ''}${bref ? `, ${bref}` : ''}${fait ? ', objectif trouvé' : vise ? ', dans tes objectifs' : ''}`, 'data-f': `case:${o.cle}`, onclick: () => ouvrir(o.cle) }, imageDe(o), h('span', {}, nom, bref && h('small', {}, bref)), o.nb > 0 && h('b', { class: 'nb' }, S(o.nb)))); };
  const vueI = () => (['#trouver', '#marche'].includes(location.hash) ? location.hash.slice(1) : 'sac');
  function ouvrir(cle) { choisi = cle; dessiner(); $('i-volet').querySelector('h2')?.focus({ preventScroll: true }); }
  function fermer() { const c = choisi; choisi = null; dessiner(); [...document.querySelectorAll('#i-corps [data-f]')].find((e) => e.dataset.f === `case:${c}`)?.focus(); }
  function versAtelier(o) { location.hash = '#ateliers'; $('a-faisable').checked = false; document.querySelector('#a-genres [data-g=tous]').click(); $('a-q').value = nomObjet(o); $('a-q').dispatchEvent(new Event('input')); }
  // Où cliquer pour l'obtenir : la carte, la recette, le monstre.
  function lien(o, p) {
    if (p.quoi === 'recolte') return ['Voir sur la carte', `index.html#ressource=${o.id}`];
    if (p.biome) return ['Voir les monstres', '#bestiaire'];
    if (['combat', 'butin'].includes(p.quoi) && propre(window.MONSTRES_DONJON, p.monstres[0])) return ['Voir le monstre', '#bestiaire'];
    if (['combat', 'butin'].includes(p.quoi)) return ['Voir le monstre', `index.html#monstre=${p.monstres[0] === 'black_sheep' ? 'cursed_sheep' : p.monstres[0]}`];
    if (p.quoi === 'marche') return ['Voir le marché', '#marche'];
    if (p.quoi === 'chercher') return ['Voir où chercher', `index.html#ressource=${o.id}`];
    return ['fabriquer', 'manque'].includes(p.quoi) ? ['Voir la recette', '#ateliers', () => versAtelier(o)] : null;
  }
  function volet() {
    const o = choisi && tout.objets.get(choisi), v = $('i-volet');
    $('i-avec').classList.toggle('ouvert', !!o);
    if (!o) { if (v.open) v.close(); return; }
    const nom = nomObjet(o), l = I.pistes(o, tout.contexte), vise = objectifs.includes(o.cle), usages = (tout.contexte.ateliers?.recettes || []).filter((r) => Array.isArray(r.cout) && r.cout.some(([x]) => x === o.id));
    const go = l.map((p) => lien(o, p)).find(Boolean), k = o.genre === 'ressource' && (tout.contexte.gisements[o.id] || tout.contexte.biomes[o.id]) ? prep.mokas.map((m) => [m, window.Prerequis?.manques(m, o.id)]) : null, peuvent = k?.filter(([, x]) => x && !x.length);
    refaire(v, [h('button', { type: 'button', class: 'btn d fermer', 'data-f': 'volet:fermer', onclick: fermer }, 'Fermer'), h('div', { class: `grande ${o.nb || tout.sans ? '' : 'absent'}` }, imageDe(o)), h('h2', { tabindex: '-1', 'data-f': 'volet:titre' }, nom), h('p', { class: 'sous-texte' }, resume(o)), o.effet ? h('p', {}, o.effet) : '',
      (o.stats || []).length ? h('p', {}, o.stats.map(([s, a, b]) => `${stat(s)} ${a} à ${b}`).join(', ')) : '',
      tout.sans ? '' : h('p', { class: 'etat-objet' }, o.nb ? `Tu en as ${o.nb}.` : eu(o) ? 'Tu en as déjà eu, tu n’en as plus.' : 'Tu n’en as jamais eu.'),
      h('h3', {}, 'Comment en avoir'), h('ul', {}, l.map((p) => h('li', {}, `${direPiste(p)}.`)), k?.some(([, x]) => x) ? h('li', {}, !peuvent.length ? 'D’après nos relevés, aucun de tes Mokas ne remplit les conditions.' : peuvent.length === k.length ? 'Tous tes Mokas peuvent le récolter.' : `Peuvent le récolter : ${enumerer(peuvent.map(([m]) => m.nom))}.`) : ''),
      usages.length ? h('h3', {}, 'À quoi ça sert') : '', usages.length ? h('p', {}, `${usages.slice(0, 4).map((r) => nomObjet(r)).join(', ')}${usages.length > 4 ? ` et ${usages.length - 4} autres recettes` : ''}.`) : '',
      h('div', { class: 'gestes' }, go ? h('a', { class: 'btn p', href: go[1], 'data-f': 'volet:aller', onclick: go[2] ? (e) => { e.preventDefault(); go[2](); } : null }, go[0]) : '',
        h('button', { type: 'button', class: 'btn', 'aria-pressed': vise ? 'true' : 'false', 'data-f': 'volet:viser', onclick: () => viser(o) }, vise ? 'Dans tes objectifs' : 'Viser cet objet'),
        o.nb || tout.sans ? '' : !eu(o) ? h('button', { type: 'button', class: 'btn d', 'data-f': 'volet:eu', onclick: () => marquer(o) }, 'J’en ai déjà eu') : collection[o.cle][1] === 'main' ? h('button', { type: 'button', class: 'btn d', 'data-f': 'volet:eu', onclick: () => marquer(o) }, 'Finalement, jamais eu') : '')]);
    if (!v.open) { if (matchMedia('(max-width:1000px)').matches) v.showModal(); else v.show(); }
  }
  const emplacement = filtreEmplacement($('i-types'), () => dessiner());
  const garde = (o) => { const q = sansAccent($('i-q').value.trim()); return (genre === 'tous' || (o.genre === genre && emplacement.garde(genre, o.type))) && (!q || [nomObjet(o), resume(o), o.effet || '', ...(o.stats || []).map(([s]) => stat(s))].some((x) => sansAccent(x).includes(q))); };
  const parNom = (a, b) => nomObjet(a).localeCompare(nomObjet(b), 'fr');

  const grille = (l) => h('ul', { class: 'cases' }, l.map(caseObjet));
  function vueSac() {
    const l = [...tout.objets.values()].filter((o) => garde(o)), ici = l.filter((o) => o.nb > 0).sort((a, b) => b.nb - a.nb || parNom(a, b)), finis = l.filter((o) => !o.nb && eu(o)).sort(parNom);
    const m = genre === 'tous' && !$('i-q').value.trim() && inv?.monnaies?.length ? [h('ul', { class: 'i-monnaies', 'aria-label': 'Monnaies' }, [...inv.monnaies].sort((a, b) => b.nb - a.nb).map((x) => h('li', {}, image(`currencies/${x.code}.png`, nomMonnaie(x.code)), nomMonnaie(x.code), ' ', h('b', { class: 'num' }, S(x.nb)))))] : [];
    return [...m, ...GENRES.slice(1).flatMap(([g, n]) => { const x = ici.filter((o) => o.genre === g); return x.length ? [h('h2', {}, `${n}, ${x.length}`), grille(x)] : []; }), ...(ici.length || m.length ? [] : [h('p', { class: 'message' }, 'Rien dans ton sac ne correspond.')]),
      ...(finis.length ? [h('h2', {}, `Déjà eus, plus en stock, ${finis.length}`), grille(finis)] : [])];
  }
  const bien = (x) => { const g = I.GENRE[x.genre] || x.genre, id = x.id || 'inconnu'; return { ...tout.objets.get(I.cle(g, id)) || { cle: I.cle(g, id), genre: g, id }, ...(x.image ? { image: x.image } : {}) }; };
  function vueVentes() {
    const miennes = new Set((inv?.ventes || []).map((v) => v.ref)), autres = (inv?.marche?.offres || []).filter((v) => !miennes.has(v.ref)), route = (inv?.caravanes || []).filter((c) => !['delivered', 'cancelled', 'lost', 'failed'].includes(c.etat));
    const dire = (l) => (l || []).map(([c, n]) => `${n} ${nomMonnaie(c)}`).join(' ou ');
    const ligne = (v, texte, etat, oui) => { const o = bien(v); return !garde(o) ? null : h('li', { class: oui ? 'oui' : '' }, imageDe(o), h('div', {}, h('strong', {}, `${nomObjet(o)}${v.nb > 1 ? ` ×${v.nb}` : ''}`), h('small', {}, resume({ ...o, portes: 0 }))), h('div', { class: 'i-pistes' }, h('p', {}, texte)), h('span', { class: 'i-etiquette' }, etat)); };
    const bloc = (titre, l, vide) => { const x = l.filter(Boolean); return [h('h2', {}, titre), x.length ? h('ul', { class: 'i-buts' }, x) : h('p', { class: 'note' }, vide)]; };
    const actives = (inv?.ventes || []).filter((v) => v.etat === 'active'), passees = (inv?.ventes || []).filter((v) => v.etat !== 'active');
    const filtre = genre !== 'tous' || !!$('i-q').value.trim(), illisible = (p) => (!inv?.[p] ? 'Pas encore lu. Réessaie dans une minute.' : filtre ? 'Aucun objet ne correspond.' : null);
    return [...bloc('Tes offres', actives.map((v) => ligne(v, dire(v.prix), 'En vente', true)), illisible('ventes') || 'Tu n’as rien en vente.'),
      ...(route.length ? bloc('En route', route.map((c) => ligne(c, c.sens === 'buyer' ? 'Ton achat arrive par caravane' : 'Ta vente part par caravane', 'En route')), 'Rien ne correspond.') : []),
      ...(passees.length ? bloc('Offres terminées', passees.map((v) => ligne(v, dire(v.prix), propre(ETATS, v.etat) || lisible(v.etat || 'inconnu'))), 'Rien ne correspond.') : []),
      ...bloc('Offres des autres joueurs', autres.map((v) => { const o = bien(v); return ligne(v, `${dire(v.prix)}${v.trajet ? `. Trajet d’environ ${minutes(v.trajet * 1000)}` : ''}`, eu(o) ? 'Déjà eu' : 'Jamais eu', !eu(o)); }), illisible('marche') || 'Personne d’autre ne vend rien pour le moment.'), inv?.marche && !inv.marche.tout ? h('p', { class: 'note' }, 'Seules les 200 premières offres sont lues.') : ''];
  }
  function manquants() {
    return [...tout.objets.values()].filter((o) => (o.dansLeJeu || o.auMarche) && !eu(o)).map((o) => ({ o, l: I.pistes(o, tout.contexte) })).sort((a, b) => I.RANGS[a.l[0].quoi] - I.RANGS[b.l[0].quoi] || (a.l[0].manques?.length || 0) - (b.l[0].manques?.length || 0) || (a.o.niveau || 0) - (b.o.niveau || 0) || parNom(a.o, b.o));
  }
  function vueTrouver() {
    const tous = manquants().filter(({ o }) => garde(o)), vises = [...tout.objets.values()].filter((o) => objectifs.includes(o.cle) && garde(o)), cherche = !!$('i-q').value.trim() || emplacement.actif(genre);
    const x = Object.entries(GROUPES_I).flatMap(([q, titre]) => {
      const l = tous.filter((v) => v.l[0].quoi === q).map((v) => v.o), entier = entiers.has(q) || cherche || l.length <= 14;
      if (!l.length) return [];
      const d = h('details', { class: 'groupe', open: ouverts.has(q) || cherche || (tout.sans && q === 'chercher' && !fermes.has(q)) ? '' : null }, h('summary', { 'data-f': `groupe:${q}` }, tout.sans && q === 'manque' ? 'À fabriquer' : tout.sans && q === 'chercher' ? 'À récolter' : titre, h('span', {}, S(l.length))), grille(entier ? l : l.slice(0, 12)), entier ? '' : h('button', { type: 'button', class: 'btn d', 'data-f': `entier:${q}`, onclick: () => { entiers.add(q); dessiner(); } }, `Voir les ${l.length}`));
      d.addEventListener('toggle', () => { if (cherche) return; if (d.open) { ouverts.add(q); fermes.delete(q); } else { ouverts.delete(q); fermes.add(q); } });
      return [d];
    });
    return [...(vises.length ? [h('h2', {}, `Tes objectifs, ${vises.length}`), grille(vises)] : []), ...(x.length ? x : [h('p', { class: 'message' }, cherche || genre !== 'tous' ? 'Aucun objet ne correspond.' : 'Rien ne te manque ici.')])];
  }
  function dessiner() {
    const vue = vueI();
    emplacement.dessiner(genre);
    for (const b of $('i-genres').children) b.setAttribute('aria-pressed', S(b.dataset.g === genre));
    ecrire($('t-inventaire'), { sac: 'Sac', trouver: 'À trouver', marche: 'Marché' }[vue]);
    if (!tout || (tout.sans && (vue !== 'trouver' || !tout.contexte.ateliers))) { ecrire($('i-resume'), ATTENTE_JEU); $('i-avance').replaceChildren(); $('i-corps').replaceChildren(); if ($('i-volet').open) $('i-volet').close(); ageI(); return; }
    const jeu = [...tout.objets.values()].filter((o) => o.dansLeJeu), manque = jeu.filter((o) => !eu(o)).length, sortes = [...tout.objets.values()].filter((o) => o.nb > 0).length, actives = (inv?.ventes || []).filter((v) => v.etat === 'active').length;
    if (vue === 'trouver') ecrire($('t-inventaire'), tout.sans ? 'Tous les objets' : manque ? `${manque} objets à trouver` : 'Tu as tout trouvé !');
    ecrire($('i-resume'), tout.sans ? `${jeu.length} objets. Clique sur l’un d’eux pour savoir comment l’avoir.` : !tout.complet && vue !== 'marche' ? 'Une partie du jeu n’a pas encore été lue : les totaux vont bouger.' : vue === 'sac' ? `${sortes} sortes d’objets. Clique sur un objet pour voir son détail.` : vue === 'trouver' ? `Tu en as déjà eu ${jeu.length - manque} sur ${jeu.length}.` : actives ? `${actives} offre${actives > 1 ? 's' : ''} en cours.` : inv?.ventes ? 'Tu n’as rien en vente.' : 'Tes offres n’ont pas encore été lues.');
    refaire($('i-avance'), vue !== 'trouver' || tout.sans ? [] : GENRES.slice(1).map(([g, n]) => { const l = jeu.filter((o) => o.genre === g), a = l.filter(eu).length; return l.length ? h('li', {}, h('span', {}, n), h('b', { class: 'num' }, `${a} / ${l.length}`), h('div', { class: 'barre', 'aria-hidden': 'true' }, h('i', { style: { width: `${100 * a / l.length}%` } }))) : null; }).filter(Boolean));
    refaire($('i-corps'), (vue === 'sac' ? vueSac() : vue === 'marche' ? vueVentes() : vueTrouver()).filter(Boolean));
    if (vue === 'marche') choisi = null;
    volet();
    ecrire($('i-note'), vue === 'trouver' && !tout.sans ? 'Calculé d’après ton sac, tes offres, tes achats et ton Bestiaire. Tu as déjà eu un de ces objets ? Ouvre-le et clique sur « J’en ai déjà eu ». Chaque recette est calculée comme si tout ton sac y passait.' : '');
    ageI();
  }
  // Pour l'Accueil : ce qu'on peut fabriquer sans l'avoir jamais eu, et les objectifs avec leur prochaine étape.
  const pourAccueil = (o, l) => { const go = l.map((p) => lien(o, p)).find(Boolean); return { cle: o.cle, nom: nomObjet(o), nb: l[0]?.nb || 0, texte: eu(o) ? 'Trouvé !' : direPiste(l[0]), image: () => imageDe(o), href: eu(o) ? null : go?.[1], bouton: go?.[0], geste: go?.[2] || null }; };
  window.InventaireDonnees = {
    fabricables: () => (tout ? manquants().filter(({ l }) => l[0].quoi === 'fabriquer').map(({ o, l }) => pourAccueil(o, l)) : []),
    pretes: () => !!tout?.contexte.ateliers,
    plat: () => { const o = tout && [...tout.objets.values()].find((x) => x.genre === 'plat' && x.nb > 0); return o ? nomObjet(o) : ''; },
    objectifs: () => (tout ? objectifs.map((c) => tout.objets.get(c)).filter(Boolean).map((o) => pourAccueil(o, I.pistes(o, tout.contexte))) : []),
  };
  function ageI() {
    if (!inv) return ecrire($('i-age'), '');
    ecrire($('i-age'), `${direAge(inv.le, inv.erreur)}${!inv.erreur && inv.manques?.length ? `, sauf ${enumerer(inv.manques.map((m) => propre(PARTIES_I, m) || m))}` : ''}`);
  }
  const surAccueil = () => ['', '#accueil'].includes(location.hash), visibleI = () => ['#sac', '#trouver', '#marche'].includes(location.hash);
  const maj = () => { if (visibleI() || surAccueil()) { preparer(); if (visibleI()) dessiner(); } };
  function demander(force) {
    if (!(visibleI() || surAccueil()) || document.hidden || (!force && Date.now() - demande < 2 * MIN)) return;
    demande = Date.now();
    window.postMessage({ type: 'moka-inventaire-demande' }, location.origin);
    window.postMessage({ type: 'moka-ateliers-demande' }, location.origin); // recettes, pour « fabricable »
    if (Date.now() - demandeB > 10 * MIN) { demandeB = Date.now(); window.postMessage({ type: 'moka-bestiaire-demande' }, location.origin); } // lourd : 0,5 Mo
  }
  function recevoir(o, garder) {
    if (!o || typeof o !== 'object' || (inv && o.le < inv.le)) return;
    const l = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : null), avecId = (v) => l(v)?.filter((x) => typeof x.id === 'string') || null;
    inv = { le: Number(o.le) || 0, erreur: o.erreur || null, manques: Array.isArray(o.manques) ? o.manques : [], ressources: avecId(o.ressources), plats: avecId(o.plats), sceaux: avecId(o.sceaux), monnaies: l(o.monnaies), ventes: avecId(o.ventes), caravanes: avecId(o.caravanes), marche: o.marche ? { tout: o.marche.tout !== false, offres: avecId(o.marche.offres) || [] } : null };
    if (garder) ecrireLocal(CLE_I, o);
    maj();
  }
  addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== location.origin) return;
    if (['moka-ateliers', 'moka-bestiaire'].includes(e.data?.type) && (e.data.ateliers || e.data.bestiaire)) setTimeout(maj, 0); // après l'enregistrement de leur copie
    if (e.data?.type !== 'moka-inventaire') return;
    contactI = true;
    if (e.data.inventaire) recevoir(e.data.inventaire, true); else if (!inv) maj();
  });
  $('i-genres').append(...GENRES.map(([g, n]) => h('button', { type: 'button', 'data-g': g, onclick: () => { genre = g; emplacement.remettre(); sessionStorage.setItem('moka-genre', g); dessiner(); } }, n)));
  $('i-q').oninput = dessiner;
  // Lien partagé : equipe.html?q=mobilite#trouver ouvre la page sur cette recherche.
  { const q = new URLSearchParams(location.search).get('q'); if (q) { $('i-q').value = q.slice(0, 60); genre = 'tous'; } }
  $('i-actualiser').onclick = () => { demander(true); annoncer(inv && Date.now() - inv.le < MIN ? 'Déjà à jour. L’inventaire est relu au plus une fois par minute.' : 'Lecture demandée au jeu, quelques secondes.'); };
  addEventListener('opti-maj', maj);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && choisi && visibleI() && !$('i-volet').matches(':modal')) fermer(); });
  $('i-volet').addEventListener('cancel', (e) => { e.preventDefault(); fermer(); });
  $('i-volet').addEventListener('click', (e) => { if (e.target !== $('i-volet')) return; const r = $('i-volet').getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) fermer(); });
  addEventListener('hashchange', () => { if (choisi) { choisi = null; if ($('i-volet').open) $('i-volet').close(); } maj(); demander(); });
  document.addEventListener('visibilitychange', () => demander());
  setInterval(() => { ageI(); demander(); }, 15000);
  recevoir(lireLocal(CLE_I));
  maj();
  for (const ms of [0, 1500]) setTimeout(() => { if (!contactI) { demande = 0; demander(); } }, ms);
})();
