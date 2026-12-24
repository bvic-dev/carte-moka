// Prérequis de récolte relevés dans le jeu le 24/12/2026, devant un gisement de chaque ressource (un seul par ressource).
// stat1 et stat2 allongent aussi la durée de travail, même quand le minimum est 0. L'extension complète si une valeur change.
window.PREREQUIS = {
  copper_ore: { metier: 1, stat1: 'strength', min1: 0, stat2: 'luck', min2: 0, endurance: 0 },
  iron_ore: { metier: 1, stat1: 'strength', min1: 10, stat2: 'luck', min2: 0, endurance: 0 },
  granit_block: { metier: 1, stat1: 'strength', min1: 10, stat2: 'luck', min2: 0, endurance: 0 },
  layered_slate: { metier: 1, stat1: 'strength', min1: 0, stat2: 'luck', min2: 0, endurance: 0 },
  tin_ore: { metier: 1, stat1: 'strength', min1: 0, stat2: 'luck', min2: 0, endurance: 0 },
  glass_sand: { metier: 1, stat1: 'strength', min1: 0, stat2: 'luck', min2: 0, endurance: 0 },
  boreal_quartz: { metier: 1, stat1: 'strength', min1: 0, stat2: 'luck', min2: 0, endurance: 0 },
  dusksteel_ore: { metier: 2, stat1: 'strength', min1: 70, stat2: 'luck', min2: 40, endurance: 60 },
  ash_log: { metier: 1, stat1: 'agility', min1: 10, stat2: 'wisdom', min2: 0, endurance: 0 },
  gnarled_yew_log: { metier: 1, stat1: 'agility', min1: 0, stat2: 'wisdom', min2: 0, endurance: 0 },
  frost_pine_log: { metier: 1, stat1: 'agility', min1: 0, stat2: 'wisdom', min2: 0, endurance: 0 },
  acacia_log: { metier: 1, stat1: 'agility', min1: 0, stat2: 'wisdom', min2: 0, endurance: 0 },
  magic_ash_leaf: { metier: 2, stat1: 'agility', min1: 70, stat2: 'wisdom', min2: 40, endurance: 60 },
  carrot: { metier: 1, stat1: 'health_point', min1: 0, stat2: 'wisdom', min2: 0, endurance: 0 },
  flax_fiber: { metier: 1, stat1: 'health_point', min1: 0, stat2: 'wisdom', min2: 0, endurance: 0 },
  agave_fiber: { metier: 1, stat1: 'health_point', min1: 0, stat2: 'wisdom', min2: 0, endurance: 0 },
  windgrass: { metier: 1, stat1: 'health_point', min1: 0, stat2: 'wisdom', min2: 0, endurance: 0 },
};
