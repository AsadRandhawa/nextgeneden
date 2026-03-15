# Authentication System Setup Guide

## ✅ Completed Features

### Authentication System
- ✅ Custom access code validation (6-digit alphanumeric + symbols)
- ✅ JWT-based session management with 30-minute auto-logout
- ✅ Rate limiting (3 attempts in 5 minutes per IP)
- ✅ Role-based access control (Admin, Super, Standard)
- ✅ Session persistence with server-side state management

### Core UI Framework
- ✅ Complete design system implementation
- ✅ Responsive layouts for all screen sizes
- ✅ Dark mode interface (especially for Review section)
- ✅ Navigation structure (IMAGE/VIDEO/REVIEW tabs)
- ✅ Reusable component library (buttons, modals, dropdowns, video players)
- ✅ Error handling and loading states

### Database Foundation
- ✅ PostgreSQL schema implementation
- ✅ User management tables with role permissions
- ✅ System prompt versioning structure
- ✅ Session and voting data architecture

## 🚀 Setup Instructions

### 1. Install Dependencies
```bash
npm install
npm install express-rate-limit
```

### 2. Environment Variables
Create a `.env` file with:
```env
PORT=5000
JWT_SECRET=your_jwt_secret_here
ADMIN_ACCESS_CODE=your_admin_code_here
DATABASE_URL=postgresql://username:password@localhost:5432/database_name

# API Keys for Video Generation
WAVESPEED_API_KEY=your_wavespeed_api_key_here
FAL_API_KEY=your_fal_api_key_here
# or
FAL_AI_KEY=your_fal_api_key_here
```

### 3. Database Setup
```bash
# Run database migration
npm run migrate

# Optional: Clean up expired sessions
npm run cleanup
```

### 4. Start the Server
```bash
# Development mode
npm run dev

# Production mode
npm start
```

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/verify` - Verify access code (rate limited)
- `GET /api/auth/me` - Get current user info
- `POST /api/auth/logout` - Logout user

### Admin (Protected)
- `GET /api/admin/users` - Get all users
- `POST /api/admin/create-user` - Create new user
- `PUT /api/admin/users/:id` - Update user
- `DELETE /api/admin/users/:id` - Delete user
- `POST /api/admin/generate-code` - Generate access code

## 🛡️ Security Features

### Rate Limiting
- Login attempts: 3 per 5 minutes per IP
- API requests: 100 per 15 minutes per IP

### Session Management
- JWT tokens with 30-minute expiration
- Server-side session tracking
- Automatic session cleanup
- Activity-based timeout reset

### Access Control
- Role-based permissions (Admin, Super, Standard)
- Protected routes with authentication middleware
- Admin-only endpoints

## 📊 Database Schema

### Tables
- `users` - User management and profiles
- `access_codes` - 6-digit access codes with expiration
- `sessions` - Server-side session tracking
- `system_prompts` - Versioned system prompts
- `voting_data` - User voting and feedback
- `rate_limit_logs` - Rate limiting tracking

## 🔄 Frontend Integration

### Protected Routes
- `/tabs` - Main application (requires authentication)
- `/admin` - Admin panel (requires admin role)
- `/admin-panel` - Alternative admin panel (requires admin role)

### Authentication Flow
1. User enters 6-digit access code
2. Backend validates code and creates session
3. JWT token returned to frontend
4. Frontend stores token and redirects to protected route
5. 30-minute auto-logout with activity monitoring

## 🧪 Testing

### Test Access Codes
- Admin: Use the `ADMIN_ACCESS_CODE` from environment variables
- Regular users: Create through admin panel or database

### Rate Limiting Test
- Try logging in with wrong credentials 4 times
- Should be blocked for 5 minutes

### Session Timeout Test
- Login and wait 30 minutes without activity
- Should be automatically logged out

## 🚨 Troubleshooting

### Common Issues
1. **Database connection failed**: Check DATABASE_URL in .env
2. **Rate limiting too strict**: Adjust limits in `rateLimiter.js`
3. **Session timeout too short**: Modify timeout in `AuthContext.jsx`
4. **CORS errors**: Check CORS configuration in `server.js`

### Logs
- Check server logs for authentication errors
- Monitor rate limiting logs in database
- Review session cleanup logs

## 📈 Monitoring

### Key Metrics
- Failed login attempts
- Rate limiting blocks
- Session creation/deletion
- User activity patterns

### Health Checks
- `GET /api/health` - Server status
- Database connection status
- Session cleanup status
