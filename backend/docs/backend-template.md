# Airline Project patterns for Rudrakavach

Use one Express entry point, one Sequelize connection pool and one database. Organize each feature across the existing layer folders under src.

| Reference | Pattern to use here |
| --- | --- |
| Auth | UserRepository, request validation, token verification and role checks. Keep one role per account. The User model hashes passwords before creation. Only the login service reads credentials through getUserByEmail. checkAuth assigns the verified profile to req.user. Role middleware reads req.user.role and controllers use req.user.id. |
| Search | Build validated filters in services and Sequelize queries in repositories. Apply this to doctor specialization and availability. |
| Booking | Services own transaction boundaries. Pass the same transaction through each participating repository. |
| Notification | Keep integrations separate from booking logic. Email and queue workers are outside the assignment. |
| Frontend | Preserve the success, message, data and error response fields on v1 endpoints. |

## Adding a feature

1. Define the model and associations, then add a migration. Keep migration values independent of changing application enums.
2. Extend CrudRepository in repositories/<feature>.repository.js. Put custom queries here.
3. In services/<feature>.service.js instantiate repositories and export named business functions. Use AppError for expected failures.
4. In middleware/<feature>.middleware.js validate requests and permissions. Derive ownership from the authenticated account. Scope appointment queries by owner.
5. Follow the Airline controllers. Wrap service calls in try/catch, spread successResponse or errorResponse into each response, and use error.statusCode with a 500 fallback. Validation and authentication middleware respond directly on failure.
6. Register routes in routes/v1/<feature>.route.js and mount them in routes/v1/index.js. Export named modules through each layer's index.js.
7. Test successful requests, invalid input, unauthorized access and relevant database races.

## Booking transaction contract

The availability repository owns the schedule write transaction, following the Search Service inventory update pattern. Schedule edits lock the doctor row via DoctorRepository.getByUserId(userId, transaction). Bookings must lock the same row via DoctorRepository.lockDoctor before reading working hours. Check the requested time against the same slot generator used for browsing. Read occupied slots and write the booking with the transaction. Translate a duplicate doctor slot into HTTP 409. Cancel by updating status so history survives.

AppointmentService.createAppointment opens a SERIALIZABLE transaction and uses the same generateAvailableSlots helper as slot lookup. It commits after the insert and rolls back on failure. The MySQL unique_doctor_slot index covers doctorId, appointmentDate, startTime and activeSlot. MySQL sets activeSlot to NULL for cancelled appointments, so patients can book the released hour while earlier records remain available.
