const express = require('express');
const router = express.Router();
const ctrl = require('./planning.controller');
const auth = require('../../middleware/auth');
const roles = require('../../middleware/roles');
const validate = require('../../middleware/validate');
const Joi = require('joi');

const createSchema = Joi.object({
    formulaire_type_id: Joi.string().uuid().required(),
    equipement_id: Joi.string().uuid().required(),
    technicien_id: Joi.string().uuid().required(),
    date_prevue: Joi.string().isoDate().required(),
    commentaire: Joi.string().max(500).optional(),
});

const statutSchema = Joi.object({
    statut: Joi.string().valid('PLANIFIE', 'EN_COURS', 'REALISE', 'EN_RETARD').required(),
    date_realisee: Joi.string().isoDate().optional(),
    commentaire: Joi.string().max(500).optional(),
});

router.use(auth);

router.get('/calendrier', ctrl.getCalendrier);
router.get('/', ctrl.getAll);
router.get('/:id', ctrl.getById);

router.post('/',
    roles('ADMIN', 'RESP_MAINT'),
    validate(createSchema),
    ctrl.create
);

router.put('/:id',
    roles('ADMIN', 'RESP_MAINT'),
    ctrl.update
);

router.patch('/:id/statut',
    roles('ADMIN', 'RESP_MAINT', 'TECHNICIEN'),
    validate(statutSchema),
    ctrl.updateStatut
);

router.delete('/:id',
    roles('ADMIN'),
    ctrl.supprimer
);

module.exports = router;