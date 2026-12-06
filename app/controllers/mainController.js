const crypto = require('crypto');
const fs = require('fs').promises;
const path = require('path');
const dataMapper = require('../models/datamapper');
const { createCampaignThemeCss, createCampaignCardsCss } = require('../helpers/campaignThemeCss');
const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const mainController = {
  home: (req, res) => {
    const rpgFilesList = dataMapper.rpgFilesList();

    res.render('index.ejs', { rpgFilesList, pageType: "home" });
  },
  campaignThemeCss: (req, res) => {
    const campaign = dataMapper.rpgFilesList().find(({ slug }) => slug === req.params.rpg);

    if (!campaign) {
      return res.sendStatus(404);
    }

    res.set('Cache-Control', 'no-cache');
    res.type('text/css').send(createCampaignThemeCss(campaign));
  },
  campaignCardsCss: (req, res) => {
    const rpgFilesList = dataMapper.rpgFilesList();

    res.set('Cache-Control', 'no-cache');
    res.type('text/css').send(createCampaignCardsCss(rpgFilesList));
  },
  rpgPage: async (req, res) => {
    const rpgSlug = req.params.rpg;
    const rpgData = dataMapper.getRpgData(rpgSlug);
    const rpgList = dataMapper.rpgList();

    // ordonne les parties par date décroissante (de la plus récente à la plus ancienne)
    const orderedGamesList = dataMapper.orderedGamesList(rpgData);

    const orderedData = {
      ...rpgData,
      games: orderedGamesList
    }

    res.render('rpgPage.ejs', { rpgData: orderedData, rpgList, pageType: "rpg" });
  },
  characterPage: async (req, res) => {
    const rpgSlug = req.params.rpg;
    const character = req.params.character;
    const rpgData = dataMapper.getRpgData(rpgSlug);
    const rpgList = dataMapper.rpgList();
    const charactersList = rpgData.characters;
    const characterIndex = charactersList.indexOf(character);
    const dicesList = rpgData.stats[character].dicesList.toSorted((a, b) => a - b);
    const counts = {};
    
    for (const dice of dicesList) {
      counts[dice] = counts[dice] ? counts[dice] + 1 : 1;
    }

    for (i = 1; i <= rpgData.diceSystem; i++) {
      if (!counts[i]) {
        counts[i] = 0;
      }
    }
    
    const max = Math.max(...Object.values(counts));
    const min = Math.min(...Object.values(counts));

    res.render('characterPage.ejs', { rpgData, character, rpgList, dicesList, counts, min, max, pageType: "character", charactersList, characterIndex });
  },
  newGamePage: (req, res) => {
    const rpg = req.params.rpg;
    const rpgData = dataMapper.getRpgData(rpg);
    const characters = rpgData.characters;
    const rpgList = dataMapper.rpgList();

    res.render('newGamePage.ejs', { rpg, characters, rpgData, rpgList });
  },
  addGame: async (req, res) => {
    const form = await req.body;
    const rpg = req.params.rpg;

    // format date
    const year = form.date.split("-")[0];
    const month = form.date.split("-")[1];
    const day = form.date.split("-")[2];
    const date = `${day}/${month}/${year}`;

    // get rpg character list
    const rpgData = dataMapper.getRpgData(rpg);
    const characters = rpgData.characters;

    // initialisation de l'objet "game"
    const game = {};

    characters.forEach(character => {
      game[character] = {
        dices: [],
        average: null,
        median: null,
        success: 0,
        fail: 0
      }
    });

    // génère les stats pour chaque personnage
    characters.forEach(character => {
      if (form[character]) {
        // récupère la liste des dés et la formate
        const dices = dataMapper.formatDices(form[character]);
        game[character].dices = dices;
  
        // calcule de la moyenne
        const average = dataMapper.calculateAverage(dices);
        game[character].average = average; 
  
        // calcule de la médiane
        const median = dataMapper.calculateMedian(dices);
        game[character].median = median;
  
        // calcule le nombre de réussites et d'échecs critiques
        const {success, fail} = dataMapper.getCritValues(dices, rpgData.diceSystem, rpgData.systemOrder);
        game[character].success = success;
        game[character].fail = fail;
      } else {
        // si le joueur n'a pas lancé de dés, ne rien faire (garde la valeur initiale)
      }
    });

    // ajoute la partie au fichier de sauvegarde
    const gameFile = rpgData;
    gameFile.games[date] = game;

    // met à jour les statistiques globales
    characters.forEach(character => {
      
      // si le joueur a lancé les dés, on calcule les stats
      if (game[character].dices.length > 0) {
        // met à jour la liste des dés
        const dicesList = [...gameFile.stats[character].dicesList];
        dicesList.push(...gameFile.games[date][character].dices);
        
        const sortedDices = dicesList.toSorted((a,b) => a - b);
        
        // calcule les stats globales
        const globalMedian = dataMapper.calculateMedian(dicesList);
        const globalAvg = dataMapper.calculateAverage(dicesList);
        const {success, fail} = dataMapper.getCritValues(dicesList, rpgData.diceSystem, rpgData.systemOrder);
        
        // met à jour le fichier final
        gameFile.stats[character].globalAvg = globalAvg;
        gameFile.stats[character].globalMedian = globalMedian;
        gameFile.stats[character].globalSuccess = success;
        gameFile.stats[character].globalFail = fail;
        gameFile.stats[character].dicesList = sortedDices;
      } else {
        // on garde les stats par défaut (initialisation)
      }
    })

    if (form.status === true) {
      gameFile.status = "Terminée";
    }

    dataMapper.updateGameFile(gameFile, rpg);
    dataMapper.updateHistograms();

    res.redirect(`/campagne/${rpg}`);
  },
  newCampaignPage: (req, res) => {
    res.render('newCampaignPage');
  },
  addNewRpg: async (req, res) => {
    const form = req.body;
    const image = req.file;
    const colorPattern = /^#[0-9a-f]{6}$/i;
    const colorFields = ["mainColor", "backgroundColor", "hoverColor"];

    if (colorFields.some((field) => !colorPattern.test(form[field]))) {
      return res.status(400).send("Les couleurs doivent être au format hexadécimal #RRGGBB.");
    }

    if (!image
      || image.mimetype !== 'image/png'
      || path.extname(image.originalname).toLowerCase() !== '.png'
      || !image.buffer.subarray(0, pngSignature.length).equals(pngSignature)) {
      return res.status(400).send("Veuillez importer un fichier PNG valide.");
    }

    const [red, green, blue] = form.backgroundColor
      .slice(1)
      .match(/.{2}/g)
      .map((channel) => parseInt(channel, 16));
    const backgroundBrightness = (red * 299 + green * 587 + blue * 114) / 1000;
    const charactersArray = form.characters.split(", ");
    const backgroundFileName = `${crypto.randomUUID()}.png`;
    const backgroundImagePath = path.resolve('public/images', backgroundFileName);

    // new campaign file
    let campaignData = {...form, 
      backgroundImage: `/static/images/${backgroundFileName}`,
      textColor: backgroundBrightness > 150 ? "rgb(27, 27, 27)" : "rgb(241, 249, 255)",
      titleColor: form.mainColor,
      articleBorderColor: form.mainColor,
      buttonHoverColor: form.hoverColor,
      diceSystem: parseInt(form.diceSystem, 10), 
      characters: charactersArray,
      status: "En cours",
      stats: {},
      games: {}
    };

    charactersArray.map(character => {
      campaignData.stats[character] = {
        globalMedian: 0,
        globalAvg: 0,
        globalSuccess: 0,
        globalFail: 0,
        dicesList: []
      };
    });

    await fs.writeFile(backgroundImagePath, image.buffer, { flag: 'wx' });

    try {
      await dataMapper.createGameFile(campaignData, form.slug);
    } catch (error) {
      await fs.unlink(backgroundImagePath);
      throw error;
    }

    res.redirect('/');
  },
  newCharacterPage: async (req, res) => {
    const rpg = req.params.rpg;

    const campaign = dataMapper.getRpgData(rpg).name;
    
    res.render('newCharacterPage', { rpg, campaign });
  },
  addNewCharacter: async (req, res) => {
    const { character, campaign } = await req.body;

    // récupère les données du fichier de sauvegarde
    const rpgData = dataMapper.getRpgData(campaign);
    const newRpgData = rpgData;

    // ajoute le nouveau personnage à la liste et réordonne
    newRpgData.characters.push(character);
    newRpgData.characters.sort();

    // initialize les données globales du personnage pour les parties à venir
    newRpgData.stats[character] = {
      globalMedian: 0,
      globalAvg: 0,
      globalSuccess: 0,
      globalFail: 0,
      dicesList: []
    };

    // met à jour le tableau global des stats par ordre alphabétique
    const orderedStats = {};

    newRpgData.characters.map((pj) => {
      orderedStats[pj] = newRpgData.stats[pj];
    });

    newRpgData.stats = orderedStats;

    // met à jour le fichier de sauvegarde avec les nouvelles données
    dataMapper.updateGameFile(newRpgData, campaign);

    res.redirect(`/campagne/${campaign}`);
  }
}

module.exports = mainController;