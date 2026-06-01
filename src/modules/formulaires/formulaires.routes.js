const express = require('express');
const router = express.Router();
const ctrl = require('./formulaires.controller');
const auth = require('../../middleware/auth');
const roles = require('../../middleware/roles');
const validate = require('../../middleware/validate');
const Joi = require('joi');

const champSchema = Joi.object({
    nom_champ: Joi.string().max(300).required(),
    type_champ: Joi.string().valid('TEXTE', 'NOMBRE', 'DATE', 'HEURE', 'BOOLEEN', 'LISTE', 'SIGNATURE', 'CALCULE', 'PHOTO').required(),
    section: Joi.string().max(200).optional(),
    obligatoire: Joi.boolean().default(false),
    ordre: Joi.number().integer().default(0),
    unite: Joi.string().max(50).optional(),
    options_liste: Joi.array().items(Joi.string()).optional(),
    formule: Joi.string().optional(),
    champ_source_id: Joi.string().uuid().optional(),
});

router.use(auth);

// Lister et lire les formulaires — tous les rôles
router.get('/', ctrl.getAll);
router.get('/:id', ctrl.getById);
router.get('/:id/champs', ctrl.getChamps);

// Créer/modifier les définitions — admin seulement
router.post('/:id/champs', roles('ADMIN'), validate(champSchema), ctrl.addChamp);
router.put('/champs/:champId', roles('ADMIN'), validate(champSchema.fork(Object.keys(champSchema.describe().keys), f => f.optional())), ctrl.updateChamp);
router.delete('/champs/:champId', roles('ADMIN'), ctrl.deleteChamp);

module.exports = router;