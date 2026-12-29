'use strict';
// Mesure d'audience, version publique seulement : Google Analytics, chargé uniquement après un « Accepter ». Sans réponse ou après un refus, Google n'est jamais contacté.
// Envoyé : la page ouverte et le téléchargement de l'extension. Jamais une recherche, une case de la carte, un Moka ou une donnée du jeu.
(() => {
  const ID = 'G-L24M396HZL'; // identifiant « G-… » de la propriété. Vide : rien ne se passe, pas même la question.
  const CLE = 'carte-moka-mesure', SITE = 'bvic-dev.github.io';
  if (!/^G-[A-Z0-9]+$/.test(ID) || location.hostname !== SITE) return;
  let choix = null, lance = false, derniere = '';
  try { choix = localStorage.getItem(CLE); } catch { /* stockage bloqué : la question reviendra */ }
  window.dataLayer ||= [];
  function gtag() { window.dataLayer.push(arguments); } // Google attend l'objet « arguments », pas un tableau
  // L'adresse sans la recherche, et sans la case ouverte sur la carte.
  const adresse = () => location.origin + location.pathname + (/^#[a-z]+$/.test(location.hash) ? location.hash : '');
  function page() {
    if (choix !== 'oui' || adresse() === derniere) return;
    derniere = adresse();
    gtag('set', { page_location: derniere });
    gtag('event', 'page_view', { page_location: derniere, page_title: document.title });
  }
  function demarrer() {
    window[`ga-disable-${ID}`] = false;
    if (!lance) {
      lance = true;
      gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
      gtag('js', new Date());
      // Google lit l'adresse réelle de la page et ignore celle qu'on lui donne au départ (essayé le 29/12/2026) : la recherche, déjà lue par l'écran, est retirée avant.
      if (location.search) history.replaceState(history.state, '', location.pathname + location.hash);
      derniere = adresse(); // la première page part avec ce réglage ; page() n'envoie que les suivantes
      gtag('config', ID, { page_location: derniere, allow_google_signals: false, allow_ad_personalization_signals: false });
      document.head.append(Object.assign(document.createElement('script'), { async: true, src: `https://www.googletagmanager.com/gtag/js?id=${ID}` }));
    }
    page();
  }
  function arreter() {
    window[`ga-disable-${ID}`] = true;
    for (const c of document.cookie.split(';')) { const n = c.split('=')[0].trim(); if (/^_ga/.test(n)) for (const d of ['', `;domain=${location.hostname}`, `;domain=.${location.hostname}`]) document.cookie = `${n}=;path=/;max-age=0${d}`; }
  }
  const e = (t, x, ...l) => { const n = Object.assign(document.createElement(t), x); n.append(...l); return n; };
  let boite = null;
  function repondre(v) {
    choix = v; try { localStorage.setItem(CLE, v); } catch { /* choix gardé pour cette page */ }
    boite.remove(); boite = null;
    if (v === 'oui') demarrer(); else arreter();
  }
  function demander() {
    if (boite) return;
    boite = e('section', { className: 'mesure' }, e('p', {}, 'On peut compter ta visite ? Google Analytics poserait un cookie, juste pour savoir combien de joueurs passent et quels écrans servent. Rien sur ton compte ni tes Mokas.'),
      e('div', {}, e('button', { type: 'button', className: 'btn', onclick: () => repondre('oui') }, 'Accepter'), e('button', { type: 'button', className: 'btn', onclick: () => repondre('non') }, 'Refuser')));
    boite.setAttribute('aria-label', 'Mesure des visites');
    document.body.append(boite);
  }
  if (choix === 'oui') demarrer(); else if (choix !== 'non') demander();
  addEventListener('hashchange', () => setTimeout(page, 0)); // le titre change juste après
  document.addEventListener('click', (x) => { if (choix === 'oui' && x.target.closest?.('a[href$=".zip"]')) gtag('event', 'telecharger_extension'); });
  // Changer d'avis, sur chaque page qui a un pied.
  document.getElementById('mention')?.append(' ', e('button', { type: 'button', className: 'mesure-choix', onclick: demander }, 'Mesure des visites'));
})();
