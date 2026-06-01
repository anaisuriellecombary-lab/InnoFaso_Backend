const express = require('express');
const router = express.Router();
const ctrl = require('./stock.controller');
const auth = require('../../middleware/auth');
const roles = require('../../middleware/roles');
const validate = require('../../middleware/validate');
const Joi = require('joi');

const pieceSchema = Joi.object({
    equipement_id: Joi.string().uuid().required(),
    reference: Joi.string().max(100).required(),
    designation: Joi.string().max(300).required(),
    quantite_stock: Joi.number().integer().min(0).default(0),
    seuil_alerte: Joi.number().integer().min(0).default(5),
    unite: Joi.string().max(50).default('pièce'),
});

const mouvementSchema = Joi.object({
    piece_id: Joi.string().uuid().required(),
    type_mouvement: Joi.string().valid('ENTREE', 'SORTIE').required(),
    quantite: Joi.number().integer().min(1).required(),
    motif: Joi.string().max(500).optional(),
});

router.use(auth);

// Routes statiques avant paramétrées
router.get('/alertes-stock', ctrl.getPiecesEnAlertes);
router.post('/mouvements', roles('ADMIN', 'RESP_MAINT', 'TECHNICIEN'), validate(mouvementSchema), ctrl.enregistrerMouvement);

router.get('/', ctrl.getPieces);
router.get('/:id', ctrl.getPieceById);
router.get('/:id/mouvements', ctrl.getMouvements);
router.post('/', roles('ADMIN', 'RESP_MAINT'), validate(pieceSchema), ctrl.creerPiece);
router.put('/:id', roles('ADMIN', 'RESP_MAINT'), ctrl.updatePiece);
router.delete('/:id', roles('ADMIN'), ctrl.supprimerPiece);

module.exports = router;
