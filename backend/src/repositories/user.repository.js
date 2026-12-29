const CrudRepository = require('./crud.repository');
const { User } = require('../models');

class UserRepository extends CrudRepository {
    constructor() {
        super(User);
    }

    async getUserByEmail(email) {
        const response = await User.unscoped().findOne({
            where: {
                email: email
            },
            attributes: ['id', 'email', 'password']
        });

        return response;
    }
}

module.exports = UserRepository;
