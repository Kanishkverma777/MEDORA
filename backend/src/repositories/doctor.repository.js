const CrudRepository = require('./crud.repository');
const { Doctor, User, Specialization } = require('../models');

class DoctorRepository extends CrudRepository {
    constructor() {
        super(Doctor);
    }

    async getAllDoctors(specialization) {
        const response = await Doctor.findAll({
            attributes: ['id', 'experience'],
            where: { isActive: true },
            include: [
                { model: User, attributes: ['name'], required: true },
                {
                    model: Specialization,
                    attributes: ['id', 'name'],
                    required: true,
                    where: specialization ? { name: specialization } : {}
                }
            ],
            order: [['id', 'ASC']]
        });

        return response;
    }

    async getDoctor(id) {
        const response = await Doctor.findOne({
            attributes: ['id', 'experience'],
            where: { id, isActive: true },
            include: [
                { model: User, attributes: ['name'], required: true },
                { model: Specialization, attributes: ['id', 'name'], required: true }
            ]
        });

        return response;
    }

    async getByUserId(userId, transaction) {
        return Doctor.findOne({
            where: { userId },
            transaction,
            lock: transaction?.LOCK.UPDATE
        });
    }

    // Booking and schedule changes must lock the same doctor first.
    lockDoctor(id, transaction) {
        return this.get(id, { transaction, lock: transaction.LOCK.UPDATE });
    }
}

module.exports = DoctorRepository;
