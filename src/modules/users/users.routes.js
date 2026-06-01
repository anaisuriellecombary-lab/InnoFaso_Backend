const express = require('express');
const router = express.Router();
const ctrl = require('./users.controller');
const auth = require('../../middleware/auth');
const roles = require('../../middleware/roles');
const validate = require('../../middleware/validate');
const Joi = require('joi');

const createSchema = Joi.object({
    nom: Joi.string().min(2).max(100).required(),
    prenom: Joi.string().min(2).max(100).required(),
    email: Joi.string().email().required(),
    mot_de_passe: Joi.string().min(8).required(),
    role_id: Joi.string().uuid().required(),
});

const updateSchema = Joi.object({
    nom: Joi.string().min(2).max(100),
    prenom: Joi.string().min(2).max(100),
    email: Joi.string().email(),
    role_id: Joi.string().uuid(),
    actif: Joi.boolean(),
});

// Toutes les routes utilisateurs nécessitent d'être connecté
router.use(auth);

router.get('/', roles('ADMIN'), ctrl.getAll);
router.get('/:id', roles('ADMIN'), ctrl.getById);
router.post('/', roles('ADMIN'), validate(createSchema), ctrl.create);
router.put('/:id', roles('ADMIN'), validate(updateSchema), ctrl.update);
router.delete('/:id', roles('ADMIN'), ctrl.deactivate); // Soft delete

module.exports = router;