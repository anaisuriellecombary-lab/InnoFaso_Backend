const service = require('./users.service');

const getAll = async (req, res, next) => {
    try {
        const result = await service.getAll(req.query);
        res.json(result);
    } catch (err) { next(err); }
};

const getById = async (req, res, next) => {
    try { res.json(await service.getById(req.params.id)); }
    catch (err) { next(err); }
};

const create = async (req, res, next) => {
    try {
        const user = await service.create(
            req.body, req.user.id, req.ip_client, req.user_agent
        );
        res.status(201).json(user);
    } catch (err) { next(err); }
};

const update = async (req, res, next) => {
    try {
        const user = await service.update(
            req.params.id, req.body, req.user.id, req.ip_client, req.user_agent
        );
        res.json(user);
    } catch (err) { next(err); }
};

const deactivate = async (req, res, next) => {
    try {
        await service.deactivate(req.params.id, req.user.id, req.ip_client, req.user_agent);
        res.json({ message: 'Utilisateur désactivé.' });
    } catch (err) { next(err); }
};

module.exports = { getAll, getById, create, update, deactivate };