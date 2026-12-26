const MOIS = [
  'JANVIER', 'FÉVRIER', 'MARS', 'AVRIL', 'MAI', 'JUIN',
  'JUILLET', 'AOÛT', 'SEPTEMBRE', 'OCTOBRE', 'NOVEMBRE', 'DÉCEMBRE'
];

// Nombre de jours de chaque mois en 2027
const JOURS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

// Jour de la semaine du 1er de chaque mois (0 = lundi ... 6 = dimanche)
const DECALAGE = [4, 0, 0, 3, 5, 1, 3, 6, 2, 4, 0, 2];

// Exercices proposés, dans l'ordre d'affichage
// "rep" = nombre de répétitions
// "temps" = minutes et secondes
// "distance" = kilomètres, puis minutes et secondes
// "abrev" = initiale affichée dans la case du jour (doit être unique)
const EXERCICES = [
  { nom: 'POMPES', type: 'rep', abrev: 'P' },
  { nom: 'ABDOS', type: 'rep', abrev: 'A' },
  { nom: 'SQUATS', type: 'rep', abrev: 'S' },
  { nom: 'GAINAGE', type: 'temps', abrev: 'G' },
  { nom: 'CHAISE', type: 'temps', abrev: 'CH' },
  { nom: 'COURSE', type: 'distance', abrev: 'CO' },
  { nom: 'VÉLO', type: 'distance', abrev: 'V' }
];

// Nombre de lignes d'exercices dans la fenêtre du jour
const NB_LIGNES = 10;

// Préfixe des clés enregistrées dans le navigateur, par jour
const PREFIXE = 'sport-exos-';

const ongletsMois = document.getElementById('onglets-mois');
const conteneur = document.getElementById('months');
const fenetre = document.getElementById('fenetre');
const titreJour = document.getElementById('titre-jour');
const niveauJour = document.getElementById('niveau-jour');
const listeExos = document.getElementById('liste-exos');
const boutonFermer = document.getElementById('fermer');
const boutonEnregistrer = document.getElementById('enregistrer');
const boutonComparer = document.getElementById('mode-comparaison');
const boutonEffacer = document.getElementById('effacer-selection');
const contenuProgression = document.getElementById('contenu-progression');

// Le jour ouvert dans la fenêtre (ex. "2027-01-01")
let jourOuvert = null;

// Les exercices déjà enregistrés pour le jour ouvert
let saisiesCourantes = [];

// Mode comparaison : quand il est actif, un clic sur un jour le sélectionne
let modeComparaison = false;

// Les jours sélectionnés pour la comparaison (ex. ["2027-01-01", "2027-03-05"])
let selection = [];

// Les cases de jours, rangées par clé, pour pouvoir les mettre à jour
const cellulesParCle = {};

// Les panneaux de mois et leurs onglets, pour n'afficher qu'un mois à la fois
const panneaux = [];

// Affiche le mois choisi et cache les autres
function afficherMois(index) {
  panneaux.forEach((p, i) => {
    const actif = i === index;
    p.panneau.hidden = !actif;
    p.onglet.classList.toggle('actif', actif);
    p.onglet.setAttribute('aria-pressed', actif ? 'true' : 'false');
  });
}

function caseVide() {
  const div = document.createElement('div');
  div.className = 'cell vide';
  return div;
}

// Lit les exercices enregistrés pour un jour
function lireExos(cle) {
  try {
    return JSON.parse(localStorage.getItem(PREFIXE + cle)) || [];
  } catch (erreur) {
    return [];
  }
}

// Liste de tous les jours qui ont au moins un exercice noté, triés par date
function tousLesJoursNotes() {
  const cles = [];
  for (let i = 0; i < localStorage.length; i++) {
    const cleComplete = localStorage.key(i);
    if (cleComplete && cleComplete.startsWith(PREFIXE)) {
      const cle = cleComplete.slice(PREFIXE.length);
      if (lireExos(cle).length > 0) {
        cles.push(cle);
      }
    }
  }
  return cles.sort();
}

// Donne la valeur de chaque exercice pour un jour :
// répétitions, secondes pour le temps, ou kilomètres pour la distance
function valeursDuJour(cle) {
  const resultat = {};
  lireExos(cle).forEach((saisie) => {
    const exo = EXERCICES.find((e) => e.nom === saisie.exo);
    if (!exo) return;

    let valeur;
    if (exo.type === 'rep') {
      valeur = parseInt(saisie.rep, 10) || 0;
    } else if (exo.type === 'distance') {
      valeur = parseFloat(saisie.km) || 0;
    } else {
      valeur = (parseInt(saisie.min, 10) || 0) * 60 + (parseInt(saisie.sec, 10) || 0);
    }

    // Si le même exercice est noté deux fois le même jour, on additionne
    resultat[exo.nom] = (resultat[exo.nom] || 0) + valeur;
  });
  return resultat;
}

// Transforme une valeur en texte lisible
function formaterValeur(nomExo, valeur) {
  const exo = EXERCICES.find((e) => e.nom === nomExo);

  if (exo && exo.type === 'temps') {
    const min = Math.floor(valeur / 60);
    const sec = Math.round(valeur % 60);
    return min + ' MIN ' + String(sec).padStart(2, '0') + ' SEC';
  }

  if (exo && exo.type === 'distance') {
    return Math.round(valeur * 100) / 100 + ' KM';
  }

  return Math.round(valeur * 10) / 10 + ' RÉP.';
}

// Version courte, pour la case du jour : "20", "1'30" ou "5.2km"
function formaterCourt(nomExo, valeur) {
  const exo = EXERCICES.find((e) => e.nom === nomExo);

  if (exo && exo.type === 'temps') {
    const min = Math.floor(valeur / 60);
    const sec = Math.round(valeur % 60);
    return min + "'" + String(sec).padStart(2, '0');
  }

  if (exo && exo.type === 'distance') {
    return Math.round(valeur * 100) / 100 + 'km';
  }

  return String(Math.round(valeur * 10) / 10);
}

// Les jours à comparer : la sélection si elle contient au moins deux jours, sinon tous les jours notés
function joursAComparer() {
  if (selection.length >= 2) {
    return { cles: selection.slice().sort(), source: 'Sur les jours sélectionnés' };
  }
  return { cles: tousLesJoursNotes(), source: 'Sur tous les jours notés' };
}

// Calcule, pour chaque exercice : meilleur, plus bas, total et moyenne
function calculerStats(cles) {
  const parExo = {};

  cles.forEach((cle) => {
    const valeurs = valeursDuJour(cle);
    Object.keys(valeurs).forEach((nomExo) => {
      if (!parExo[nomExo]) parExo[nomExo] = [];
      parExo[nomExo].push(valeurs[nomExo]);
    });
  });

  const stats = [];
  Object.keys(parExo).forEach((nomExo) => {
    const valeurs = parExo[nomExo];
    const total = valeurs.reduce((somme, v) => somme + v, 0);

    stats.push({
      nom: nomExo,
      meilleur: Math.max(...valeurs),
      plusBas: Math.min(...valeurs),
      total: total,
      moyenne: total / valeurs.length
    });
  });

  return stats;
}

// Écrit le résumé d'un exercice : meilleur score en premier, puis le plus bas, le total et la moyenne
function bloc(stat) {
  return `
    <div class="stat-bloc">
      <div class="stat-titre">${stat.nom}</div>
      <p>Meilleur : ${formaterValeur(stat.nom, stat.meilleur)}</p>
      <p>Plus bas : ${formaterValeur(stat.nom, stat.plusBas)}</p>
      <p>Total : ${formaterValeur(stat.nom, stat.total)}</p>
      <p>Moyenne : ${formaterValeur(stat.nom, stat.moyenne)}</p>
    </div>`;
}

// Met à jour l'onglet PROGRESSION : tous les exercices, qu'ils montent, baissent ou restent identiques
function rafraichirStats() {
  const { cles, source } = joursAComparer();

  if (cles.length === 0) {
    contenuProgression.innerHTML = '<p>Pas encore de jour noté. Enregistre un jour pour voir les statistiques.</p>';
    return;
  }

  const stats = calculerStats(cles);
  const entete = `<p class="resume">${source} (${cles.length} jour${cles.length > 1 ? 's' : ''})</p>`;

  contenuProgression.innerHTML = entete + (stats.length
    ? stats.map(bloc).join('')
    : '<p>Aucun exercice noté sur ces jours.</p>');
}

// Valeur du même exercice la dernière fois qu'il a été fait avant ce jour (null si jamais)
function valeurPrecedente(nomExo, cle) {
  const jours = tousLesJoursNotes().filter((k) => k < cle).reverse();
  for (const k of jours) {
    const valeurs = valeursDuJour(k);
    if (valeurs[nomExo] !== undefined) {
      return valeurs[nomExo];
    }
  }
  return null;
}

// Flèche verte si plus que la fois précédente, rouge si moins, trait orange si pareil, rien si c'est la première fois
function indicateurProgression(nomExo, valeur, cle) {
  const precedente = valeurPrecedente(nomExo, cle);
  if (precedente === null) return '';

  if (valeur > precedente) {
    return '<b style="color:#22c55e;margin-left:4px;">↑</b>';
  }
  if (valeur < precedente) {
    return '<b style="color:#ef4444;margin-left:4px;">↓</b>';
  }
  return '<b style="color:#f97316;margin-left:4px;">—</b>';
}

// Met à jour le contenu d'une case de jour :
// numéro, étiquettes en haut (initiale, total du jour, flèche de progression), et la coche si un exercice est noté
function rafraichirCellule(cellule) {
  const cle = cellule.dataset.cle;
  const valeurs = valeursDuJour(cle);
  const nomsExos = Object.keys(valeurs);

  let html = `<span>${cellule.dataset.jour}</span>`;

  if (nomsExos.length > 0) {
    const etiquettes = nomsExos.map((nomExo) => {
      const exo = EXERCICES.find((e) => e.nom === nomExo);
      const fleche = indicateurProgression(nomExo, valeurs[nomExo], cle);
      return `<span>${exo.abrev} ${formaterCourt(nomExo, valeurs[nomExo])}${fleche}</span>`;
    }).join('');

    html += `<div style="position:absolute;left:8px;right:30px;top:40px;display:flex;flex-wrap:wrap;gap:2px 10px;font-family:Orbitron,sans-serif;font-size:13px;letter-spacing:.5px;color:#7dd3fc;">${etiquettes}</div>`;
    html += `<div style="position:absolute;right:8px;top:6px;font-size:20px;font-weight:bold;color:#22c55e;">✓</div>`;
  }

  cellule.innerHTML = html;
}

// Met à jour toutes les cases : une modification change aussi les flèches des jours suivants
function rafraichirToutesLesCases() {
  Object.values(cellulesParCle).forEach((cellule) => rafraichirCellule(cellule));
}

// Affiche les champs de saisie selon le type de l'exercice choisi
function champsPourExercice(exo, saisie) {
  if (exo.type === 'rep') {
    return `
      <input type="number" min="0" class="entree" data-champ="rep" value="${saisie.rep || ''}">
      <span class="unite">RÉP.</span>`;
  }

  if (exo.type === 'distance') {
    return `
      <input type="number" min="0" step="0.01" class="entree" data-champ="km" value="${saisie.km || ''}">
      <span class="unite">KM</span>
      <input type="number" min="0" class="entree" data-champ="min" value="${saisie.min || ''}">
      <span class="unite">MIN</span>
      <input type="number" min="0" max="59" class="entree" data-champ="sec" value="${saisie.sec || ''}">
      <span class="unite">SEC</span>`;
  }

  return `
    <input type="number" min="0" class="entree" data-champ="min" value="${saisie.min || ''}">
    <span class="unite">MIN</span>
    <input type="number" min="0" max="59" class="entree" data-champ="sec" value="${saisie.sec || ''}">
    <span class="unite">SEC</span>`;
}

// Affiche les lignes d'exercices dans la fenêtre
function afficherLignes() {
  listeExos.innerHTML = '';

  for (let n = 0; n < NB_LIGNES; n++) {
    const saisie = saisiesCourantes[n] || {};

    const ligne = document.createElement('div');
    ligne.className = 'ligne';

    const choix = document.createElement('select');
    choix.className = 'choix';
    choix.innerHTML =
      '<option value="">— Choisir —</option>' +
      EXERCICES.map((e) => `<option value="${e.nom}"${e.nom === saisie.exo ? ' selected' : ''}>${e.nom}</option>`).join('');

    const zone = document.createElement('div');
    zone.className = 'valeur';

    ligne.appendChild(choix);
    ligne.appendChild(zone);
    listeExos.appendChild(ligne);

    // Affiche le bon champ selon l'exercice choisi
    const afficherValeur = () => {
      const exo = EXERCICES.find((e) => e.nom === choix.value);
      zone.innerHTML = '';
      if (!exo) return;
      zone.innerHTML = champsPourExercice(exo, saisie);
    };

    choix.addEventListener('change', () => {
      // Nouvel exercice : on repart de valeurs vides
      Object.keys(saisie).forEach((cle) => delete saisie[cle]);
      saisie.exo = choix.value;
      afficherValeur();
    });

    afficherValeur();
  }
}

// Lit ce qui est écrit dans les lignes de la fenêtre
function lireLignes() {
  const resultat = [];

  listeExos.querySelectorAll('.ligne').forEach((ligne) => {
    const exo = ligne.querySelector('.choix').value;
    if (!exo) return;

    const entree = { exo: exo };
    ligne.querySelectorAll('.entree').forEach((champ) => {
      entree[champ.dataset.champ] = champ.value;
    });
    resultat.push(entree);
  });

  return resultat;
}

function ouvrirJour(cle, nomMois, jour, indexNiveau) {
  jourOuvert = cle;
  titreJour.textContent = jour + ' ' + nomMois;
  niveauJour.textContent = 'NIV. ' + String(indexNiveau + 1).padStart(2, '0');
  saisiesCourantes = lireExos(cle);
  afficherLignes();
  fenetre.showModal();
}

// Clic sur un jour : soit on sélectionne pour comparer, soit on ouvre la fenêtre
function cliquerJour(cle, nomMois, jour, indexNiveau) {
  if (modeComparaison) {
    const position = selection.indexOf(cle);
    if (position === -1) {
      selection.push(cle);
      cellulesParCle[cle].classList.add('selection');
    } else {
      selection.splice(position, 1);
      cellulesParCle[cle].classList.remove('selection');
    }
    rafraichirStats();
  } else {
    ouvrirJour(cle, nomMois, jour, indexNiveau);
  }
}

boutonComparer.addEventListener('click', () => {
  modeComparaison = !modeComparaison;
  boutonComparer.classList.toggle('actif', modeComparaison);
  boutonComparer.textContent = modeComparaison ? 'MODE COMPARAISON : ACTIF' : 'COMPARER LES JOURS';
});

boutonEffacer.addEventListener('click', () => {
  selection.forEach((cle) => {
    if (cellulesParCle[cle]) cellulesParCle[cle].classList.remove('selection');
  });
  selection = [];
  rafraichirStats();
});

boutonFermer.addEventListener('click', () => {
  fenetre.close();
});

boutonEnregistrer.addEventListener('click', () => {
  if (jourOuvert) {
    const saisies = lireLignes();
    localStorage.setItem(PREFIXE + jourOuvert, JSON.stringify(saisies));

    // Les étiquettes, flèches et coches se mettent à jour toutes seules
    rafraichirToutesLesCases();

    // Les statistiques changent avec le nouvel enregistrement
    rafraichirStats();
  }
  fenetre.close();
});

// Construit un onglet par mois et un panneau par mois (tous créés, un seul affiché)
MOIS.forEach((nom, i) => {
  const onglet = document.createElement('button');
  onglet.type = 'button';
  onglet.className = 'onglet-mois';
  onglet.textContent = nom;
  onglet.setAttribute('aria-pressed', 'false');
  onglet.addEventListener('click', () => afficherMois(i));
  ongletsMois.appendChild(onglet);

  const mois = document.createElement('div');
  mois.className = 'month';

  mois.innerHTML = `
    <div class="mname">
      <span>${nom}</span>
      <small>NIV. ${String(i + 1).padStart(2, '0')}</small>
    </div>
    <div class="wd">
      <span>L</span><span>M</span><span>M</span><span>J</span><span>V</span><span>S</span><span>D</span>
    </div>
  `;

  const grille = document.createElement('div');
  grille.className = 'grid';

  // Cases vides avant le 1er du mois
  for (let k = 0; k < DECALAGE[i]; k++) {
    grille.appendChild(caseVide());
  }

  // Une case cliquable par jour
  for (let jour = 1; jour <= JOURS[i]; jour++) {
    const indexJour = (DECALAGE[i] + jour - 1) % 7;
    const weekend = indexJour >= 5;

    // Clé unique du jour, par exemple "2027-01-01"
    const cle = '2027-' + String(i + 1).padStart(2, '0') + '-' + String(jour).padStart(2, '0');

    const cellule = document.createElement('div');
    cellule.className = weekend ? 'cell we' : 'cell';
    cellule.style.position = 'relative';
    cellule.dataset.cle = cle;
    cellule.dataset.jour = String(jour);

    cellule.addEventListener('click', () => {
      cliquerJour(cle, nom, jour, i);
    });

    cellulesParCle[cle] = cellule;
    grille.appendChild(cellule);
  }

  // Cases vides après la fin du mois, pour compléter la dernière ligne
  while (grille.children.length % 7 !== 0) {
    grille.appendChild(caseVide());
  }

  mois.appendChild(grille);
  conteneur.appendChild(mois);

  panneaux.push({ onglet: onglet, panneau: mois });
});

// Affiche toutes les cases avec leurs données enregistrées
rafraichirToutesLesCases();

// Janvier est ouvert au départ
afficherMois(0);

rafraichirStats();