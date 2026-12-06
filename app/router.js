const { Router } = require('express');
const multer = require('multer');
const path = require('path');
const mainController = require('./controllers/mainController');
const router = Router();
const uploadCampaignImage = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
    fields: 20,
    parts: 21
  },
  fileFilter: (req, file, callback) => {
    const isPng = file.mimetype === 'image/png'
      && path.extname(file.originalname).toLowerCase() === '.png';
    callback(null, isPng);
  }
}).single('backgroundImage');

router.get('/', mainController.home);
router.get('/themes/campaign-cards.css', mainController.campaignCardsCss);
router.get('/campagne/:rpg/theme.css', mainController.campaignThemeCss);
router.get('/campagne/:rpg', mainController.rpgPage);
router.get('/campagne/:rpg/details/:character', mainController.characterPage);

// modifications routes
router.get('/nouvelle-campagne', mainController.newCampaignPage);
router.get('/campagne/:rpg/nouvelle-partie', mainController.newGamePage);
router.get('/campagne/:rpg/nouveau-personnage', mainController.newCharacterPage);

router.post('/add-game/:rpg', mainController.addGame);
router.post('/nouvelle-campagne', (req, res, next) => {
  uploadCampaignImage(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      const message = error.code === 'LIMIT_FILE_SIZE'
        ? 'Le fichier PNG ne doit pas dépasser 10 Mo.'
        : 'Le formulaire de campagne est invalide.';
      return res.status(400).send(message);
    }
    if (error) return next(error);
    next();
  });
}, mainController.addNewRpg);
router.post('/nouveau-personnage', mainController.addNewCharacter);

module.exports = router;