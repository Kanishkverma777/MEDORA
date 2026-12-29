const AppError = require('../utils/errors/app.error');

module.exports = class CrudRepository {
    constructor(model) {
        this.model = model;
    }

    create(data, options = {}) {
        return this.model.create(data, options);
    }

    getAll(options = {}) {
        return this.model.findAll(options);
    }

    async get(id, options = {}) {
        const record = await this.model.findByPk(id, options);
        if (!record) throw new AppError('Resource not found', 404);
        return record;
    }

    async update(id, data, options = {}) {
        const record = await this.get(id, options);
        return record.update(data, options);
    }

    async destroy(id, options = {}) {
        const record = await this.get(id, options);
        return record.destroy(options);
    }
};
