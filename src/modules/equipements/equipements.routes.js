const express = require('express');
const router = express.Router();
const ctrl = require('./equipements.controller');
const auth = require('../../middleware/auth');
const roles = require('../../middleware/roles');
const validate = require('../../middleware/validate');
const Joi = require('joi');

const createSchema = Joi.object({
    code_ref: Joi.string().max(50).required(),
    nom: Joi.string().max(200).required(),
    ligne_production: Joi.string().max(100).optional(),
    localisation: Joi.string().max(200).optional(),
    type_equipement: Joi.string().max(100).optional(),
    etat: Joi.string().valid('OPERATIONNEL', 'EN_PANNE', 'EN_MAINTENANCE').default('OPERATIONNEL'),
    date_installation: Joi.string().isoDate().optional(),
    prochaine_maintenance: Joi.string().isoDate().optional(),
});

router.use(auth);

router.get('/', ctrl.getAll);
router.get('/:id', ctrl.getById);
router.get('/:id/historique', ctrl.getHistorique);
router.post('/', roles('ADMIN', 'RESP_MAINT'), validate(createSchema), ctrl.create);
router.put('/:id', roles('ADMIN', 'RESP_MAINT'), validate(createSchema.fork(Object.keys(createSchema.describe().keys), f => f.optional())), ctrl.update);
router.patch('/:id/etat', roles('ADMIN', 'RESP_MAINT', 'TECHNICIEN'), ctrl.updateEtat);

module.exports = router;