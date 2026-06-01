const service = require('./soumissions.service');

const getAll = async (req, res, next) => {
    try { res.json(await service.getAll(req.query)); } catch (err) { next(err); }
};

const getById = async (req, res, next) => {
    try { res.json(await service.getById(req.params.id)); } catch (err) { next(err); }
};

const create = async (req, res, next) => {
    try {

        const result = await service.create(req.body, req.user.id, req.ip_client, req.user_agent);
        res.status(201).json(result);
    } catch (err) {
        next(err);
    }
};

const updateStatut = async (req, res, next) => {
    try {
        await service.updateStatut(
            req.params.id, req.body.statut,
            req.user.id, req.user.role,  // passage du rôle pour la vérification correcte
            req.ip_client, req.user_agent
        );
        res.json({ message: 'Statut mis à jour.' });
    } catch (err) { next(err); }
};

const uploadPieceJointe = async (req, res, next) => {
    try {
        if (!req.file) return res.status(400).json({ message: 'Aucun fichier reçu.' });
        const pj = await service.addPieceJointe(req.params.id, req.file);
        res.status(201).json(pj);
    } catch (err) { next(err); }
};

const deletePieceJointe = async (req, res, next) => {
    try {
        await service.deletePieceJointe(req.params.pjId);
        res.json({ message: 'Pièce jointe supprimée.' });
    } catch (err) { next(err); }
};

const sync = async (req, res, next) => {
    try {
        const results = await service.sync(req.body.soumissions, req.user.id, req.ip_client, req.user_agent);
        res.json({ results });
    } catch (err) { next(err); }
};

module.exports = { getAll, getById, create, updateStatut, uploadPieceJointe, deletePieceJointe, sync };
