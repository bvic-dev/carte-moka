'use strict';
// « Tu as découvert quelque chose que le site ignore » : bandeau discret, et page « Aider le site » avec le fichier à envoyer. Rien n'est envoyé tout seul.
(() => {
  const CLE = 'carte-moka-trouvailles', C = window.Commun, bandeau = document.getElementById('trouvailles'), page = document.getElementById('aider');
  if (!C) return;
  const e = (t, x = {}, ...enfants) => { const n = Object.assign(document.createElement(t), x); n.append(...enfants.filter((y) => y != null && y !== '')); return n; };
  const nom = (id) => window.MONSTRES?.[id] || window.MONSTRES_RARES?.[id] || { armored_sheep: 'Mouton Maillé', black_sheep: 'Mouton noir' }[id] || window.RESSOURCES?.[id]?.nom || window.OBJETS?.[id] || String(id).replace(/_/g, ' ');
  const cases = new Map((window.CARTE?.cells || []).map((c) => [c.id, c])), ou = (x) => { const c = cases.get(x); return c ? `map ${c.c.map(Math.round).join(', ')}` : 'une map'; };
  const TITRES = { butin: 'Butin', monstre: 'Monstre', recette: 'Recette', rune: 'Rune', equipement: 'Équipement', zaap: 'Zaap', village: 'Village', pnj: 'Personnage', lieu: 'Monstre dans un nouveau biome', prerequis: 'Conditions de récolte' };
  const dire = (x) => ({ butin: () => `${nom(x.id)}, sur ${nom(x.monstre)}`, zaap: () => ou(x.cell), village: () => ou(x.cell), pnj: () => `${x.nom}, ${ou(x.cell)}`, lieu: () => `${nom(x.monstre)}, ${window.BIOMES?.[x.biome]?.[0] || x.biome}` }[x.quoi] || (() => nom(x.id)))();
  const signature = (l) => l.map((x) => JSON.stringify(x)).sort().join();
  const empreinte = (s) => { let k = 5381; for (let i = 0; i < s.length; i++) k = (k * 33 ^ s.charCodeAt(i)) >>> 0; return String(k); }; // assez pour savoir si la liste a changé
  // Case facultative : pré-remplie par l'extension, jamais remise après un changement du joueur.
  const champ = e('input', { type: 'text', className: 'champ', id: 'mon-pseudo', maxLength: 40, autocomplete: 'off', placeholder: 'Laisse vide pour rester anonyme' });
  let touche = false; champ.oninput = () => { touche = true; };
  function telecharger(donnees) {
    const pseudo = champ.value.trim(), moi = pseudo ? { ...donnees, pseudo } : donnees;
    const a = e('a', { href: URL.createObjectURL(new Blob([JSON.stringify(moi)], { type: 'application/json' })), download: `decouvertes-moka-${new Date().toISOString().slice(0, 10)}.json` });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  let vu = null; try { vu = localStorage.getItem(CLE); } catch { /* stockage bloqué */ }
  function montrerBandeau() {
    if (!bandeau) return;
    let t; try { t = C.trouvailles(); } catch { return; }
    const k = empreinte(signature(t.liste)), cache = !t.liste.length || vu === k;
    bandeau.hidden = cache;
    if (cache || bandeau.dataset.k === k) return;
    bandeau.dataset.k = k; bandeau.className = 'trouvailles';
    const n = t.liste.length;
    bandeau.replaceChildren(e('div', {}, e('strong', {}, n > 1 ? `Tu as découvert ${n} choses que le site ne connaît pas !` : 'Tu as découvert quelque chose que le site ne connaît pas !'), e('span', {}, `${TITRES[t.liste[0].quoi]} : ${dire(t.liste[0])}${n > 1 ? `, et ${n - 1} autre${n > 2 ? 's' : ''}` : ''}. Envoie ton fichier au créateur pour en faire profiter tout le monde.`)),
      e('a', { className: 'btn p', href: 'aider.html' }, 'Voir et envoyer'), e('button', { type: 'button', className: 'btn d', onclick: () => { vu = k; try { localStorage.setItem(CLE, k); } catch { /* il reviendra */ } bandeau.hidden = true; } }, 'Plus tard'));
  }
  function montrerPage() {
    const t = C.trouvailles(), c = C.donnees, groupes = {}, aMoi = t.moi.bestiaire.length || t.moi.recettes.length || t.moi.lieux.gisements.length;
    for (const x of t.liste) (groupes[x.quoi] ||= []).push(dire(x));
    const n = t.liste.length, l = [];
    l.push(e('section', { className: 'feuille' }, e('h2', {}, 'Tes découvertes'),
      e('p', {}, n ? `Tu connais ${n} chose${n > 1 ? 's' : ''} que le site ignore.` : aMoi ? `Le site connaît déjà tout ce que tu as découvert${t.gisements ? '. Tu peux quand même envoyer ton fichier : tes gisements nous aident aussi' : ''}. Merci !` : 'Rien à montrer pour l’instant : il faut l’extension, et avoir ouvert le jeu, le Bestiaire et les Recettes.'),
      ...Object.entries(groupes).map(([q, x]) => e('details', { open: x.length < 12 }, e('summary', {}, `${TITRES[q]} (${x.length})`), e('ul', {}, ...x.map((y) => e('li', {}, y))))),
      n || (aMoi && t.gisements) ? e('div', { className: 'envoyer' }, e('h3', {}, 'Comment envoyer'), e('ol', { className: 'pas' }, e('li', {}, e('label', { htmlFor: 'mon-pseudo' }, 'Ton pseudo pour le mur des découvertes (facultatif)'), champ, e('small', {}, 'Il sera affiché sur le site, visible par tout le monde. Efface-le si tu ne veux pas.')), e('li', {}, e('button', { type: 'button', className: 'btn p', onclick: () => telecharger(t.moi) }, 'Télécharger mon fichier')), e('li', {}, 'Envoie-le au créateur du site, là où tu as trouvé le lien, ou ', e('a', { href: 'https://github.com/bvic-dev/carte-moka/issues/new?title=D%C3%A9couvertes', target: '_blank', rel: 'noopener' }, 'dépose-le sur GitHub'), '.'), e('li', {}, 'Il le vérifie, puis l’ajoute au site pour tout le monde.')), e('p', { className: 'sous-texte' }, 'Le fichier contient des monstres, du butin, des recettes et des lieux. Ni tes Mokas, ni ton sac. Ton pseudo y est seulement si tu le laisses dans la case.')) : ''));
    const manque = c.bestiaire.map((p) => [nom(p.id), p.butin.filter((o) => !o).length]).filter(([, k]) => k).sort((a, b) => b[1] - a[1]), rec = c.inconnus.map((r) => nom(r.id));
    l.push(e('section', { className: 'feuille' }, e('h2', {}, 'Ce que le site cherche encore'), manque.length ? e('p', {}, `${manque.reduce((s, [, k]) => s + k, 0)} butins sont encore inconnus. Tu en as trouvé un ? Il nous intéresse.`) : e('p', {}, 'Tous les butins sont connus.'),
      manque.length ? e('ul', { className: 'manques' }, ...manque.map(([x, k]) => e('li', {}, e('b', {}, x), ` ${k} butin${k > 1 ? 's' : ''}`))) : '', rec.length ? e('p', {}, `Recettes sans ingrédients connus : ${rec.join(', ')}.`) : ''));
    page.replaceChildren(...l);
  }
  if (page) {
    montrerPage();
    addEventListener('message', (m) => { if (m.source === window && m.origin === location.origin && m.data?.type === 'moka-pseudo' && typeof m.data.pseudo === 'string' && !touche) champ.value = m.data.pseudo.slice(0, 40); });
    for (const ms of [0, 1500]) setTimeout(() => { if (!champ.value && !touche) window.postMessage({ type: 'moka-pseudo-demande' }, location.origin); }, ms);
  }
  // Après l'arrivée des lectures de l'extension, puis de temps en temps.
  if (bandeau) { setTimeout(montrerBandeau, 2500); setInterval(() => { if (!document.hidden) montrerBandeau(); }, 20000); }
})();
