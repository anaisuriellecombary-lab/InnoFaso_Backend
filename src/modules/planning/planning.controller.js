const service = require('./planning.service');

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
    } catch (err) { next(err); }
};

const update = async (req, res, next) => {
    try {
        const result = await service.update(req.params.id, req.body, req.user.id, req.ip_client, req.user_agent);
        res.json(result);
    } catch (err) { next(err); }
};

const updateStatut = async (req, res, next) => {
    try {
        await service.updateStatut(req.params.id, req.body, req.user.id, req.ip_client, req.user_agent);
        res.json({ message: 'Statut du planning mis à jour.' });
    } catch (err) { next(err); }
};

const supprimer = async (req, res, next) => {
    try {
        await service.supprimer(req.params.id);
        res.json({ message: 'Planning supprimé.' });
    } catch (err) { next(err); }
};

const getCalendrier = async (req, res, next) => {
    try {
        const { date_debut, date_fin } = req.query;
        if (!date_debut || !date_fin) {
            return res.status(400).json({ message: 'date_debut et date_fin sont requis.' });
        }
        const rows = await service.getCalendrier(date_debut, date_fin);
        res.json(rows);
    } catch (err) { next(err); }
};

module.exports = { getAll, getById, create, update, updateStatut, supprimer, getCalendrier };
