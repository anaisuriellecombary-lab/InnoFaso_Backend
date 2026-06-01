const express = require('express');
const router = express.Router();
const ctrl = require('./dashboard.controller');
const auth = require('../../middleware/auth');

router.use(auth);

router.get('/', ctrl.getKPIsPrincipaux);
router.get('/maintenance', ctrl.getKPIsMaintenance);
router.get('/production', ctrl.getKPIsProduction);
router.get('/adoption', ctrl.getTauxAdoption);
router.get('/operateurs', ctrl.getActiviteOperateurs);

module.exports = router;
