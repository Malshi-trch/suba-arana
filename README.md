# Suba-Arana – Localized Homestay & Guest House Advertising and Direct Booking Network

## 1. Project Overview

**Suba-Arana** is a web-based platform designed to connect travelers with local homestay and guest house owners in Sri Lanka.

The platform allows guests to discover accommodation options, view property details, and make booking requests directly. Property owners can advertise and manage their properties, while administrators manage users, property approvals, and platform activities.

The main objective of this project is to promote local tourism and provide a convenient digital platform for accommodation discovery and direct booking.

## 2. Main Objectives

- Promote Sri Lankan homestays and guest houses.
- Connect travelers directly with local property owners.
- Provide an easy-to-use accommodation search platform.
- Allow property owners to advertise and manage their properties.
- Provide a centralized administration system.
- Simplify the accommodation booking process.

## 3. Main Features

### Guest Features
- Guest registration and login.
- Browse available accommodation properties.
- Search and filter properties.
- View property details, images, prices, and amenities.
- Send booking requests.
- View and manage booking history.
- Access the guest dashboard.

### Host Features
- Host registration and login.
- Add new accommodation properties.
- Upload property images.
- Edit and manage listed properties.
- View guest booking requests.
- Confirm or decline booking requests.
- View reservation and earnings information.
- Access the host dashboard.

### Admin Features
- Secure administrator login.
- View registered users.
- View submitted properties.
- Approve or reject property listings.
- Manage property listing statuses.
- Monitor platform activities.
- Access the admin dashboard.

## 4. Technologies Used

### Frontend
- React.js
- Vite
- Tailwind CSS / CSS
- JavaScript
- Axios
- React Router
- Lucide React Icons

### Backend
- Node.js
- Express.js
- REST API
- JSON Web Token (JWT)
- Multer (Image Upload)

### Database
- MongoDB
- Mongoose

### Development Tools
- Visual Studio Code
- Git
- GitHub
- Postman


## 5. Installation and Setup

### Prerequisites

Install the following software before running the project:

- Node.js and npm
- MongoDB (local MongoDB installation or MongoDB Atlas account)
- Visual Studio Code
- Git

### Step 1 – Clone the Repository

```bash
git clone https://github.com/Malshi-trch/suba-arana.git
```

Navigate into the project folder:

```bash
cd suba-arana
```

### Step 2 – Configure the Backend

Open a terminal:

```bash
cd backend
npm install
```

Create a `.env` file inside the `backend` folder.

Add the following environment variables:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_secret_key
CLIENT_ORIGIN=http://localhost:5173
```

Replace the MongoDB connection string and JWT secret with your own values.

**Important:** Never upload your `.env` file or secret credentials to GitHub.

### Step 3 – Start the Backend Server

Inside the backend folder, run:

```bash
npm start
```

For development with automatic restarting, use:

```bash
npm run dev
```

The backend server should run at:

```text
http://localhost:5000
```

### Step 4 – Configure and Start the Frontend

Open a second terminal:

```bash
cd frontend
npm install
```

Start the frontend development server:

```bash
npm run dev
```

Open the application in your browser:

```text
http://localhost:5173
```

### Step 5 – Build the Frontend

To create a production build:

```bash
npm run build
```
