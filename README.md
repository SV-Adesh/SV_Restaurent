# 🍽️ Restaurant Reservation Management System

A full-stack web application for managing restaurant reservations with real-time updates, role-based access control, and comprehensive booking management.

## 🚀 Features

### Customer Features
- **Table Discovery & Reservation**
  - Browse available tables with detailed information
  - View table capacity, area, special features, and pricing
  - Real-time availability checking
  - Easy reservation booking with instant confirmation

- **Search & Filter**
  - Filter by date, time, party size, location, and price range
  - Search for specific table features (window view, quiet area, etc.)
  - Advanced filtering options for optimal table selection

- **Reservation Management**
  - View personal reservation history
  - Modify or cancel existing reservations
  - Special requests and notes
  - Real-time status updates

- **Review System**
  - Rate dining experience (5-star system)
  - Write detailed reviews with category ratings
  - View restaurant ratings and customer feedback
  - Photo upload support (optional)

### Staff Features
- **Reservation Management**
  - View all current reservations
  - Update reservation status (pending, confirmed, cancelled, completed)
  - Handle special requests and notes
  - Generate booking reports

- **Table Management**
  - Add, edit, and manage tables
  - Set table capacity, area, features, and pricing
  - Monitor table occupancy status
  - Bulk time slot creation

- **Time Slot Management**
  - Create available time slots for tables
  - Set maximum party sizes and special pricing
  - Bulk time slot creation for multiple dates
  - Conflict detection and prevention

- **User Management**
  - View customer accounts and reservation history
  - Manage user roles and account status
  - Track frequent diners and preferences

### Technical Features
- **Real-time Updates**: Socket.IO integration for live reservation changes
- **Authentication & Authorization**: JWT-based auth with role-based access control
- **Responsive Design**: Mobile-first design with Tailwind CSS
- **Search & Filter**: Advanced filtering with MongoDB aggregation
- **Data Validation**: Comprehensive input validation and error handling
- **API Security**: Protected routes with middleware authentication

## 🛠️ Technology Stack

### Backend
- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT (JSON Web Tokens)
- **Real-time**: Socket.IO
- **Validation**: Express-validator
- **Security**: bcryptjs for password hashing

### Frontend
- **Framework**: React 18
- **Styling**: Tailwind CSS
- **Routing**: React Router v6
- **State Management**: React Context API
- **HTTP Client**: Axios
- **Real-time**: Socket.IO Client
- **UI Components**: Headless UI + Heroicons
- **Forms**: React Hook Form
- **Notifications**: React Hot Toast

### Development Tools
- **Package Manager**: npm
- **Build Tool**: Create React App
- **Code Quality**: ESLint
- **Version Control**: Git

## 📋 Prerequisites

Before running this application, make sure you have the following installed:

- **Node.js** (v16 or higher)
- **npm** (v8 or higher)
- **MongoDB** (v5 or higher) - Local installation or MongoDB Atlas account

## 🚀 Quick Start

### 1. Clone the Repository
```bash
git clone <repository-url>
cd restaurant-reservation-system
```

### 2. Install Dependencies
```bash
# Install root dependencies
npm install

# Install backend dependencies
cd backend && npm install

# Install frontend dependencies
cd ../frontend && npm install

# Return to root
cd ..
```

### 3. Environment Setup

#### Backend Environment
Create a `.env` file in the `backend` directory:

```bash
cd backend
cp env.example .env
```

Edit the `.env` file with your configuration:

```env
# Server Configuration
PORT=5000
NODE_ENV=development

# MongoDB Configuration
MONGODB_URI=mongodb://localhost:27017/restaurant-reservation

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRE=24h

# Frontend URL for CORS
FRONTEND_URL=http://localhost:3000
```

#### Frontend Environment (Optional)
Create a `.env` file in the `frontend` directory if you need custom configuration:

```env
REACT_APP_API_URL=http://localhost:5000
REACT_APP_SOCKET_URL=http://localhost:5000
```

### 4. Start MongoDB
Make sure MongoDB is running on your system:

```bash
# Start MongoDB service
mongod

# Or if using MongoDB Atlas, update the MONGODB_URI in .env
```

### 5. Seed the Database
```bash
# From the root directory
npm run seed
```

This will create sample data including:
- Demo users (customer, staff, manager)
- Sample tables with different configurations
- Time slots for the next 30 days
- Sample reservations and reviews

### 6. Run the Application

#### Option 1: Run Both Frontend and Backend
```bash
# From the root directory
npm start
```

#### Option 2: Run Separately
```bash
# Terminal 1 - Backend
npm run server

# Terminal 2 - Frontend
npm run client
```

#### Option 3: Development Mode
```bash
# From the root directory
npm run dev
```

### 7. Access the Application
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000
- **API Health Check**: http://localhost:5000/api/health

## 🔑 Demo Accounts

After seeding the database, you can use these demo accounts:

### Customer Account
- **Email**: customer@example.com
- **Password**: password123
- **Features**: Browse tables, make reservations, write reviews

### Staff Account
- **Email**: staff@example.com
- **Password**: password123
- **Features**: Manage reservations, tables, time slots, users

### Manager Account
- **Email**: manager@example.com
- **Password**: password123
- **Features**: Full administrative access

## 📁 Project Structure

```
restaurant-reservation-system/
├── backend/                 # Backend API server
│   ├── models/             # MongoDB schemas and models
│   ├── routes/             # API route handlers
│   ├── middleware/         # Authentication and validation middleware
│   ├── scripts/            # Database seeding and utilities
│   ├── server.js           # Main server file
│   └── package.json        # Backend dependencies
├── frontend/               # React frontend application
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   ├── contexts/       # React context providers
│   │   ├── pages/          # Application pages
│   │   ├── App.js          # Main application component
│   │   └── index.js        # Application entry point
│   ├── public/             # Static assets
│   └── package.json        # Frontend dependencies
├── package.json            # Root package.json with scripts
└── README.md               # This file
```

## 🔌 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user profile
- `PUT /api/auth/profile` - Update user profile
- `PUT /api/auth/change-password` - Change password

### Tables
- `GET /api/tables` - Get tables with filters
- `POST /api/tables` - Create new table (staff only)
- `PUT /api/tables/:id` - Update table (staff only)
- `DELETE /api/tables/:id` - Delete table (staff only)

### Time Slots
- `GET /api/timeslots` - Get available time slots
- `POST /api/timeslots` - Create time slot (staff only)
- `POST /api/timeslots/bulk` - Bulk create time slots (staff only)
- `PUT /api/timeslots/:id` - Update time slot (staff only)
- `DELETE /api/timeslots/:id` - Delete time slot (staff only)

### Reservations
- `GET /api/reservations` - Get reservations with filters
- `POST /api/reservations` - Create new reservation
- `PUT /api/reservations/:id` - Update reservation
- `PUT /api/reservations/:id/status` - Update status (staff only)
- `DELETE /api/reservations/:id` - Cancel reservation

### Reviews
- `GET /api/reviews` - Get reviews with filters
- `POST /api/reviews` - Create new review
- `PUT /api/reviews/:id` - Update review
- `PUT /api/reviews/:id/verify` - Verify review (staff only)
- `DELETE /api/reviews/:id` - Delete review

### Users (Staff Only)
- `GET /api/users` - Get users with filters
- `GET /api/users/:id` - Get user profile
- `PUT /api/users/:id` - Update user
- `PUT /api/users/:id/role` - Update user role
- `DELETE /api/users/:id` - Delete user

## 🎯 Key Features Implementation

### Real-time Updates
- Socket.IO integration for live reservation changes
- Automatic updates when tables become available/unavailable
- Real-time notifications for staff members

### Search & Filter System
- Advanced filtering by multiple criteria
- MongoDB aggregation for efficient queries
- Pagination support for large datasets

### Role-based Access Control
- Customer role: Limited to personal reservations and reviews
- Staff role: Full access to management features
- Secure middleware for route protection

### Data Validation
- Comprehensive input validation using express-validator
- MongoDB schema validation with custom error messages
- Client-side form validation for better UX

## 🧪 Testing

### Backend Testing
```bash
cd backend
npm test
```

### Frontend Testing
```bash
cd frontend
npm test
```

### API Testing
You can test the API endpoints using tools like:
- Postman
- Insomnia
- Thunder Client (VS Code extension)

## 🚀 Deployment

### Backend Deployment
1. Set environment variables for production
2. Use PM2 or similar process manager
3. Configure reverse proxy (Nginx/Apache)
4. Set up SSL certificates

### Frontend Deployment
1. Build the production version: `npm run build`
2. Deploy to static hosting (Netlify, Vercel, AWS S3)
3. Configure environment variables
4. Update API endpoints for production

### Database Deployment
1. Use MongoDB Atlas for cloud hosting
2. Configure connection strings
3. Set up database backups
4. Configure network access

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature-name`
3. Commit your changes: `git commit -am 'Add feature'`
4. Push to the branch: `git push origin feature-name`
5. Submit a pull request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

If you encounter any issues or have questions:

1. Check the [Issues](https://github.com/your-repo/issues) page
2. Create a new issue with detailed information
3. Include error messages and steps to reproduce

## 🔮 Future Enhancements

- **Payment Integration**: Stripe/PayPal for deposits and payments
- **Email/SMS Notifications**: Automated confirmation and reminder messages
- **Waitlist Management**: Handle fully booked time slots
- **Table Layout Visualization**: Interactive floor plan
- **Mobile App**: React Native or Flutter mobile application
- **Analytics Dashboard**: Reservation trends and insights
- **Multi-language Support**: Internationalization (i18n)
- **Dark Mode**: Theme switching capability

## 📊 Performance Considerations

- Database indexing for optimal query performance
- Pagination for large datasets
- Image optimization for review photos
- Caching strategies for frequently accessed data
- CDN integration for static assets

## 🔒 Security Features

- JWT token-based authentication
- Password hashing with bcrypt
- Input validation and sanitization
- CORS configuration
- Rate limiting (can be added)
- SQL injection prevention (MongoDB)
- XSS protection

---

**Note**: This is a demo application built for interview purposes. In production, additional security measures, error handling, and testing should be implemented. 