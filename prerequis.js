'use strict';
// Métiers : ce que demande chaque ressource du monde, et qui peut la récolter. Relevés : data/prerequis.js, puis l'extension.
(() => {
  const P = window.PrerequisCalcul, CLE_R = 'carte-moka-prerequis', nb = (v) => Number(v) || 0;
  let releves = {}, signature = '';
  const nettoyer = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([r, v]) => Object.hasOwn(window.RESSOURCES, r) && Array.isArray(v?.vus) && v.vus.length).map(([r, v]) => [r, v.vus.filter((x) => x && typeof x === 'object').map((x) => ({ metier: nb(x.metier), stat1: S(x.stat1 || ''), min1: nb(x.min1), stat2: S(x.stat2 || ''), min2: nb(x.min2), endurance: nb(x.endurance) }))]));
  try { releves = nettoyer(JSON.parse(localStorage.getItem(CLE_R))); } catch { /* aucun relevé gardé */ }
  // Le plus exigeant des gisements vus : mieux vaut un refus annoncé qu'un trajet pour rien.
  const de = (r) => releves[r]?.at(-1) || propre(window.PREREQUIS, r) || null;
  // Un métier jamais pratiqué n'est pas dans la liste du jeu : il commence au niveau 1.
  window.Prerequis = { manques: (m, r) => { const p = de(r); return p && m ? P.manques(m.stats, m.metiers[window.RESSOURCES[r]?.metier]?.niv ?? 1, p) : null; } };
  const dire = (l) => l.map(([n, a, min]) => `${n} ${Math.floor(a)} sur ${min}`).join(', ');
  window.Prerequis.dire = dire;
  const dur = (r) => { const p = de(r); return p ? p.metier * 100 + p.min1 + p.min2 + p.endurance : 0; };
  function afficher() {
    const s = JSON.stringify([releves, prep.mokas.map((m) => [m.id, m.stats, m.metiers])]);
    if (s === signature) return;
    signature = s;
    const res = Object.keys(window.RESSOURCES).sort((a, b) => !!de(b) - !!de(a) || dur(b) - dur(a) || nomRes(a).localeCompare(nomRes(b), 'fr')), n = res.filter(de).length;
    $('prerequis').dataset.resume = (n === res.length ? `Les ${n} ressources du monde sont relevées, les plus exigeantes en premier.` : `${n} ressources relevées sur ${res.length}. Les autres se notent quand tu ouvres le panneau d’un gisement dans le jeu.`);
    if (location.hash === '#gisements') resumeTravail();
    refaire($('prerequis'), [h('thead', {}, h('tr', {}, ['Ressource', 'Métier', 'Stats', 'Endurance', ...(prep.mokas.length ? ['Qui peut y aller'] : [])].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, res.map((r) => {
        const p = de(r), i = window.RESSOURCES[r], tete = h('th', { scope: 'row' }, h('span', { class: 'quoi-t' }, sym(i.metier, i.couleur), prep.mokas.length ? nomRes(r) : h('a', { href: `index.html#ressource=${r}` }, nomRes(r))));
        if (!p) return h('tr', { class: 'inconnu' }, tete, h('td', { colspan: 4 }, 'Pas encore relevé'));
        const l = prep.mokas.map((m) => ({ m, k: window.Prerequis.manques(m, r) })), oui = l.filter((x) => !x.k.length), proche = l.filter((x) => x.k.length).sort((a, b) => P.effort(a.k) - P.effort(b.k))[0];
        const stats = [[p.stat1, p.min1], [p.stat2, p.min2]].filter(([, v]) => v > 0).map(([k, v]) => `${P.nomStat(k)} ${v}`).join(', ');
        return h('tr', {}, tete, h('td', {}, `Niveau ${p.metier}`), h('td', {}, stats || 'Aucune'), h('td', {}, p.endurance ? S(p.endurance) : 'Aucune'), l.length > 0 && h('td', {},  oui.length === l.length ? 'Tous' : oui.length ? enumerer(oui.map((x) => x.m.nom)) : [h('b', {}, 'Personne. '), `Le plus proche, ${proche.m.nom} : ${dire(proche.k)}.`]));
      }))]);
  }
  addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== location.origin || e.data?.type !== 'moka-prerequis') return;
    releves = nettoyer(e.data.prerequis);
    if (Object.keys(releves).length) try { localStorage.setItem(CLE_R, JSON.stringify(e.data.prerequis)); } catch { /* copie facultative */ }
    afficher();
  });
  setInterval(() => { if (!$('v-metiers').hidden) afficher(); }, 5000);
  afficher();
})();
