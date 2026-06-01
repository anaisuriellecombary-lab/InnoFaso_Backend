const service = require('./formulaires.service');

const getAll = async (req, res, next) => {
    try { res.json(await service.getAll(req.query)); } catch (err) { next(err); }
};
const getById = async (req, res, next) => {
    try { res.json(await service.getById(req.params.id)); } catch (err) { next(err); }
};
const getChamps = async (req, res, next) => {
    try { res.json(await service.getChampsBySection(req.params.id)); } catch (err) { next(err); }
};
const addChamp = async (req, res, next) => {
    try { res.status(201).json(await service.addChamp(req.params.id, req.body)); } catch (err) { next(err); }
};
const updateChamp = async (req, res, next) => {
    try { res.json(await service.updateChamp(req.params.champId, req.body)); } catch (err) { next(err); }
};
const deleteChamp = async (req, res, next) => {
    try {
        await service.deleteChamp(req.params.champId);
        res.json({ message: 'Champ supprimé.' });
    } catch (err) { next(err); }
};

module.exports = { getAll, getById, getChamps, addChamp, updateChamp, deleteChamp };