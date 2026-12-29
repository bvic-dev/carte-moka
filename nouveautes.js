'use strict';
// Page « Nouveautés », et rappel discret sur l'Accueil tant qu'elle n'a pas été ouverte. Première visite : rien à signaler.
(() => {
  const CLE = 'carte-moka-nouveautes', liste = window.NOUVEAUTES || [], page = document.getElementById('nouveautes'), rappel = document.getElementById('ac-neuf');
  let vu = null;
  try { vu = Number(localStorage.getItem(CLE)) || null; } catch { /* stockage bloqué : pas de rappel */ }
  const noter = () => { try { localStorage.setItem(CLE, String(liste[0].id)); } catch { /* simple confort */ } };
  if (!liste.length) return;
  const e = (t, x = {}, ...enfants) => { const n = Object.assign(document.createElement(t), x); n.append(...enfants); return n; };
  if (rappel) {
    if (!vu) noter();
    else if (vu < liste[0].id) { rappel.replaceChildren('Nouveau sur le site : ', e('a', { href: 'nouveautes.html' }, liste[0].titre)); rappel.hidden = false; }
  }
  if (page) {
    const jour = (d) => new Date(`${d}T12:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    page.replaceChildren(...liste.map((n) => e('section', { className: 'feuille' }, e('h2', {}, n.titre), e('p', { className: 'sous-texte' }, jour(n.date), vu && n.id > vu ? e('b', { className: 'neuf-marque' }, 'Nouveau') : ''),
      e('ul', {}, ...n.points.map((x) => e('li', {}, x))),
      n.lien ? e('p', {}, e('a', { href: n.lien[1] }, n.lien[0])) : '', n.extension ? e('p', {}, `Mets aussi l’extension à jour : version ${n.extension}. `, e('a', { href: 'installer.html' }, 'Voir comment')) : '')));
    noter();
  }
})();
