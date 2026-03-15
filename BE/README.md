# Prompt Engine Backend

This is the backend API for the Prompt Engine admin system.

## Features

- Admin user management
- User creation with access codes
- JWT token generation
- Database management with PostgreSQL

## Setup

1. Install dependencies:
```bash
npm install
```

2. Create a `.env` file in the root directory with the following variables:
```env
DB_USER=your_db_user
DB_HOST=localhost
DB_NAME=your_database_name
DB_PASSWORD=your_db_password
DB_PORT=5432
JWT_SECRET=your_jwt_secret_key
PORT=5000
```

3. Set up your PostgreSQL database and run the migration:
```bash
# For fresh database setup:
node src/config/initDb.js

# Or for existing database migration:
node src/config/migrateDb.js
```

4. Start the server:
```bash
node server.js
```

## API Endpoints

### Admin Routes (Protected - Admin only)

- `POST /api/admin/create-user` - Create a new user
- `GET /api/admin/users` - Get all users
- `PUT /api/admin/users/:id` - Update a user
- `DELETE /api/admin/users/:id` - Delete a user
- `POST /api/admin/generate-code` - Generate access code for existing user

### Auth Routes

- `POST /api/auth/login` - User login with access code
- `POST /api/auth/verify` - Verify access code

## Database Schema

### Users Table
- `id` - Primary key
- `name` - User's full name
- `email` - User's email (unique)
- `author` - Author initials
- `country` - User's country
- `access_type` - Standard, Power, Super, Admin
- `image_model` - All, Sora, ChatGPT, Gemini
- `video_model` - All, Veo2, Veo3, Pika, Runway
- `system_prompt` - Yes/No for system prompt edit access
- `gen_limit` - Daily generation limit
- `total_gens` - Total generations used
- `admin_flag` - 1 for admin, 0 for regular user
- `status` - Active/Inactive
- `user_pin` - 6-digit user PIN
- `created_by` - ID of admin who created the user
- `date_added` - Timestamp when user was created

### Access Codes Table
- `id` - Primary key
- `code` - 6-digit access code
- `user_id` - Foreign key to users table
- `is_admin_code` - Boolean for admin codes
- `is_active` - Boolean for active codes
- `created_at` - Timestamp when code was created
- `expires_at` - Timestamp when code expires (24 hours)

## Default Admin User

The system creates a default admin user:
- Email: admin@example.com
- User PIN: ADMIN123
- Access Type: Admin
- Status: Active

## Security

- All admin routes are protected with admin middleware
- JWT tokens are used for authentication
- Access codes expire after 24 hours
- Passwords are not stored (access code based authentication)

## Troubleshooting

If you encounter database errors:

1. **Fresh Start**: Drop all tables and recreate them:
   ```bash
   node src/config/initDb.js
   ```

2. **Migration**: If you have existing data, use the migration script:
   ```bash
   node src/config/migrateDb.js
   ```

3. **Manual Setup**: If you need to manually create tables, run the SQL in `src/config/schema.sql` 