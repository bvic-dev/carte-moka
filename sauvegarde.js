'use strict';
// Ce que le joueur a créé sur le site et que rien ne peut relire dans le jeu : builds, objets « déjà eus », objectifs, réglages.
// Les copies de lecture (inventaire, quêtes…) n'y sont pas : le jeu les redonne. Fonctions pures, testées par node.
(() => {
  const objet = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), liste = (v) => (Array.isArray(v) ? v : []);
  const cle = (k) => typeof k === 'string' && /^[a-z]+:[\w-]{1,80}$/.test(k), court = (s, n) => typeof s === 'string' && s.length > 0 && s.length <= n;
  const build = (b) => b && typeof b === 'object' && court(b.id, 80) && court(b.nom, 80) && (court(b.moka, 80) || objet(b.perso).base) && JSON.stringify(b).length < 8000;
  // Pour chaque clé : comment réunir ce qu'on a (a) et ce que contient le fichier (f). Rien n'est jamais effacé ; en cas de doute, on garde ce qu'on a.
  const PERSO = {
    'carte-moka-builds': (a, f) => { const ici = liste(objet(a).builds), ids = new Set(ici.map((b) => b.id)), neufs = liste(objet(f).builds).filter((b) => build(b) && !ids.has(b.id)).slice(0, 200); return { builds: [...ici, ...neufs], actif: objet(a).actif ?? neufs[0]?.id ?? null }; },
    'carte-moka-collection': (a, f) => ({ ...Object.fromEntries(Object.entries(objet(f)).filter(([k, v]) => cle(k) && Array.isArray(v) && Number.isFinite(v[0])).map(([k, v]) => [k, [v[0], v[1] === 'main' ? 'main' : 'vu']])), ...objet(a) }),
    'carte-moka-objectifs': (a, f) => [...new Set([...liste(a), ...liste(f).filter(cle)])].slice(0, 500),
    'carte-moka-profils': (a, f) => ({ ...Object.fromEntries(Object.entries(objet(f)).filter(([k, v]) => court(k, 80) && court(v, 30))), ...objet(a) }),
  };
  const lire = (stock, k) => { try { return JSON.parse(stock.getItem(k)); } catch { return null; } };
  const exporter = (stock) => Object.fromEntries(Object.keys(PERSO).map((k) => [k, lire(stock, k)]).filter(([, v]) => v != null));
  // Rend { avant, bilan } : « avant » permet d'annuler. Une écriture refusée remet tout en place.
  function importer(stock, perso) {
    const avant = Object.fromEntries(Object.keys(PERSO).map((k) => [k, stock.getItem(k)]));
    try { for (const [k, reunir] of Object.entries(PERSO)) if (objet(perso)[k] != null) stock.setItem(k, JSON.stringify(reunir(lire(stock, k), perso[k]))); } catch (e) { annuler(stock, avant); throw e; }
    const nb = (t, f) => f(t['carte-moka-builds'], t['carte-moka-objectifs']), apres = exporter(stock), json = (s) => { try { return JSON.parse(s); } catch { return null; } };
    const compter = (b, o) => ({ builds: liste(objet(b).builds).length, objectifs: liste(o).length });
    const x = nb(apres, compter), y = compter(json(avant['carte-moka-builds']), json(avant['carte-moka-objectifs']));
    return { avant, bilan: { builds: x.builds - y.builds, objectifs: x.objectifs - y.objectifs } };
  }
  function annuler(stock, avant) { for (const [k, v] of Object.entries(avant)) if (v == null) stock.removeItem(k); else stock.setItem(k, v); }
  const api = { exporter, importer, annuler, CLES: Object.keys(PERSO) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else globalThis.Sauvegarde = api;
})();
