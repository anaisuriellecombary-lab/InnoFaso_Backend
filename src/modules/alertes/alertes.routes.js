const express = require('express');
const router = express.Router();
const ctrl = require('./alertes.controller');
const auth = require('../../middleware/auth');
const roles = require('../../middleware/roles');

router.use(auth);

// ⚠️ Routes statiques AVANT les routes paramétrées pour éviter les conflits
router.get('/non-lues/count', ctrl.countNonLues);
router.patch('/lues/toutes', ctrl.marquerToutesLues);  // doit être avant /:id

router.get('/', ctrl.getAll);
router.get('/:id', ctrl.getById);
router.patch('/:id/lue', ctrl.marquerLue);
router.patch('/:id/traitee', roles('ADMIN', 'RESP_MAINT', 'RESP_PROD'), ctrl.marquerTraitee);
router.delete('/:id', roles('ADMIN'), ctrl.supprimer);

module.exports = router;
