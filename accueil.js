'use strict';
// Accueil : ce qui revient, ce qu'il y a à faire, ce qu'on peut fabriquer. Ne lit rien lui-même : il réunit ce que les autres écrans savent déjà.
(() => {
  const A = window.AccueilCalcul, lireLocal = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  let file = null, tout = false, signature = '', joue = null;
  try { joue = localStorage.getItem('carte-moka-joue'); } catch { /* inconnu jusqu'à la prochaine lecture */ }
  const visible = () => !$('v-accueil').hidden;
  addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== location.origin || e.data?.type !== 'moka-file') return;
    const x = e.data.etat, f = e.data.file;
    if (x?.incarne) { joue = x.incarne; try { localStorage.setItem('carte-moka-joue', joue); } catch { /* simple confort */ } }
    const l = f && Array.isArray(f.taches) ? (x?.lignes || []).filter((v) => v.statut !== 'faite' && f.taches.some((t) => t.id === v.id)) : null;
    file = l && { mode: f.mode, marche: f.marche === true, erreur: x?.erreur || '', prevus: l.filter((v) => v.statut !== 'bloquee').map((v) => v.moka), bloques: l.filter((v) => v.statut === 'bloquee').map((v) => ({ id: v.moka, nom: v.nom, raison: v.raison })) };
    if (visible()) afficherAccueil();
  });
  function quetes() {
    const q = lireLocal('carte-moka-quetes')?.journal;
    if (!q || !window.QuetesCalcul) return {};
    const t = QuetesCalcul.classer(q, Object.keys(window.QUETES), Object.keys(window.QUETES_HISTOIRE)), titre = (c) => propre(window.QUETES, c)?.[0] || lisible(c.replace(/^q_/, ''));
    return { pretes: t.actives.filter(QuetesCalcul.prete).map((x) => titre(x.code)), histoire: t.aDemander.map((c) => ({ qui: window.QUETES_HISTOIRE[c].qui, titre: titre(c) })) };
  }
  // Ceux qui reviendront à une heure connue : la piste mène au camp, le plus proche rentre le premier.
  function piste(t) {
    const l = etats(t).filter(({ e }) => e.fin > t).sort((a, b) => a.e.fin - b.e.fin);
    if (!l.length) return { l, el: '' };
    const x = A.placer(l.map(({ e }) => e.fin - t)), couleur = (e) => (e.a.lieu ? biomeDe(e.a.lieu.biome)[1] : '#c5d6d9');
    const bandes = l.map(({ e }, i) => { const g = i ? (x[i - 1] + x[i]) / 2 : 8, d = i < l.length - 1 ? (x[i] + x[i + 1]) / 2 : 100; return h('i', { style: { left: `${g}%`, width: `${d - g + 0.2}%`, background: couleur(e) } }); });
    const res = (e) => (e.a.res ? nomRes(e.a.res) : nomEtat(e));
    return { l, el: h('div', { class: 'retours' }, h('div', { class: 'chemin', 'aria-hidden': 'true' }, bandes), h('span', { class: 'camp', 'aria-hidden': 'true' }, 'Camp'),
      h('ul', { 'aria-label': 'Prochains retours' }, l.map(({ m, e }, i) => h('li', { style: { left: `${x[i]}%` } }, boutonNom(m), h('span', { class: 'num' }, `${e.sure ? '' : '≈ '}${minutes(e.fin - t)}`), med(m), h('span', { class: 'res' }, res(e)))))) };
  }
  function ligneFaire(x) {
    const m = x.moka && prep.mokas.find((v) => v.id === x.moka);
    return h('li', { class: 'ligne agir' }, m ? med(m) : h('span', { class: 'rond', 'aria-hidden': 'true' }, sym(x.symbole === 'quete' ? 'rare' : 'atelier', '#ffc53d')), h('div', {}, h('strong', {}, x.titre), h('span', {}, x.texte)),
      h('a', { class: 'btn', href: x.href, 'data-f': `faire:${x.cle}`, onclick: () => { if (x.opti) window.OptiDonnees?.choisir(x.opti); if (x.choisir) preparerTravail(x.choisir); } }, x.bouton));
  }
  // Sans extension : ce que le site sait déjà, et ce qu'elle ajoute.
  function bienvenue() {
    const c = window.Commun.donnees, butins = c.bestiaire.reduce((t, p) => t + p.butin.filter(Boolean).length, 0), nbGis = Object.values(window.Commun.gisements()).reduce((t, x) => t + x, 0);
    const l = [['zaap', '#5b86f0', 'La carte du monde', `${(window.ZAAPS || []).length} zaaps, ${(window.VILLAGES || []).length} villages${nbGis ? ` et ${nbGis} gisements repérés` : ', les monstres et les ressources de chaque biome'}.`, 'index.html', 'Ouvrir la carte'],
      ['patte', '#8fd6a4', 'Le bestiaire', `${c.bestiaire.length} monstres, où les trouver et ${butins} butins connus.`, '#bestiaire', 'Voir les monstres'],
      ['atelier', '#ffc53d', 'Les recettes', `${c.recettes.length} recettes : runes, équipement, plats et fonderie.`, '#ateliers', 'Voir les recettes'],
      ['sac', '#e0a458', 'Tous les objets', 'Leurs stats, leur effet et comment les avoir.', '#trouver', 'Chercher un objet'],
      ['parchemin', '#ecd58a', 'Les quêtes', `${Object.keys(window.QUETES).length} quêtes et leurs récompenses.`, '#quetes', 'Voir les quêtes'],
      ['bouclier', '#f0b9a4', 'Les builds', 'Monte un Moka imaginaire, compare l’équipement, partage-le.', '#builds', 'Créer un build']];
    refaire($('ac-corps'), [h('h2', {}, 'Tout ce qu’on sait du jeu'), h('ul', { class: 'sans-puce' }, l.map(([code, coul, titre, texte, href, bouton]) => h('li', { class: 'ligne' }, h('span', { class: 'rond', 'aria-hidden': 'true' }, sym(code, coul)), h('div', {}, h('strong', {}, titre), h('span', { class: 'sous-texte' }, texte)), h('a', { class: 'btn', href, 'data-f': `bienvenue:${href}` }, bouton))))]);
  }
  function afficherAccueil() {
    const t = maintenant(), p = piste(t), I = window.InventaireDonnees, O = window.OptiDonnees;
    const lignes = etats(t).map(({ m, e }) => ({ id: m.id, nom: m.nom, code: e.code, faim: m.faim ?? 0, meilleur: meilleurs(m) }));
    const faire = A.aFaire({ mokas: lignes, conseils: O?.conseils() || [], quetes: quetes(), file, joue, doute: doute(), plat: I?.plat() || '', avecFile: AVEC_FILE }), fab = I?.fabricables() || [], but = I?.objectifs() || [];
    const s = JSON.stringify([p.l.map(({ m, e }) => [m.id, minutes(e.fin - t), e.sure]), faire, fab.length, fab.slice(0, 4).map((x) => x.nb), but.map((x) => [x.cle, x.texte]), tout, I?.pretes(), doute(), Object.keys(portraits).length, prep.mokas.length, contact]);
    ecrire($('ac-age'), $('age').textContent);
    if (s === signature) return;
    signature = s;
    ecrire($('t-accueil'), A.titre(etats(t).filter(({ e }) => ACTIFS.has(e.code)).length, prep.mokas.length));
    refaire($('ac-piste'), p.el ? [p.el] : []);
    if (!prep.mokas.length && !contact && window.Commun) { bienvenue(); return; }
    if (!prep.mokas.length) { refaire($('ac-corps'), [h('div', { class: 'message' }, h('strong', {}, eq && !prep.manque('mokas') ? 'Le jeu n’indique aucun Moka sur ton compte.' : 'Ton équipe n’a pas encore été lue.'), AVEC_FILE || contact ? 'Ouvre le jeu et connecte-toi. Toujours rien ? Mets l’extension à jour. En attendant, tu peux ouvrir la Carte.' : 'Le site se remplit avec l’extension Chrome, sur ordinateur. Sans elle, tu peux déjà regarder la Carte.', !AVEC_FILE && !contact && h('p', {}, h('a', { class: 'btn p', href: 'installer.html' }, 'Installer l’extension')))]); return; }
    const vus = tout ? faire : faire.slice(0, 5), objet = (x) => h('li', { class: 'ligne' }, x.image(), h('div', {}, h('strong', {}, x.nom), h('span', { class: 'sous-texte' }, x.texte)), x.href ? h('a', { class: 'btn', href: x.href, 'data-f': `but:${x.cle}`, 'aria-label': `${x.bouton} : ${x.nom}`, onclick: x.geste ? (e) => { e.preventDefault(); x.geste(); } : null }, x.bouton) : '');
    refaire($('ac-corps'), [h('h2', {}, 'À toi de jouer'), vus.length ? h('ul', { class: 'sans-puce' }, vus.map(ligneFaire)) : h('p', { class: 'message' }, h('strong', {}, 'Rien ne presse.'), 'Rien à signaler dans ce qui a été lu.'),
      faire.length > 5 ? h('button', { type: 'button', class: 'btn d', 'data-f': 'faire:tout', onclick: () => { tout = !tout; afficherAccueil(); } }, tout ? 'Voir moins' : `Voir les ${faire.length}`) : '',
      h('div', { class: 'duo' },
        h('section', {}, h('h2', {}, 'Tu peux fabriquer'), fab.length ? h('ul', { class: 'sans-puce' }, fab.slice(0, 4).map(objet)) : h('p', { class: 'message' }, I?.pretes() ? 'Rien de nouveau avec ton sac pour l’instant.' : 'Tes recettes n’ont pas encore été lues.'), h('a', { class: 'btn d', href: '#ateliers', 'data-f': 'lien:recettes' }, 'Toutes les recettes')),
        h('section', {}, h('h2', {}, 'Tes objectifs'), but.length ? h('ul', { class: 'sans-puce' }, but.slice(0, 4).map(objet)) : h('p', { class: 'message' }, 'Aucun objectif. Choisis un objet dans « À trouver » et clique sur « Viser cet objet ».'), h('a', { class: 'btn d', href: '#trouver', 'data-f': 'lien:trouver' }, but.length ? 'Tous les objets à trouver' : 'Choisir un objectif')))]);
  }
  window.Accueil = { afficher: () => { if (visible()) afficherAccueil(); } };
  $('ac-actualiser').onclick = () => $('actualiser').click();
  for (const x of ['opti-maj', 'inventaire-maj']) addEventListener(x, window.Accueil.afficher);
  addEventListener('hashchange', () => { signature = ''; window.Accueil.afficher(); });
  setInterval(window.Accueil.afficher, 2000);
  window.Accueil.afficher();
})();
