# ÉLÉGANCE — Luxury Cloth Store

A full-stack luxury fashion e-commerce application with customer shopping, secure authentication, product variants, online payments, order management, invoices, reviews, wishlists, and an administrative product dashboard.

## Project Status

The application is under active development and is being prepared for public deployment.

## Features

### Customer Experience

- Browse published products
- Browse women, men, kids, collections, and new-arrival pages
- Filter and search products
- View product images and variant information
- Select colours and sizes
- Add products to cart
- Maintain a wishlist
- Secure registration and login
- Manage account profile and saved addresses
- Complete checkout
- Razorpay payment integration
- View order history and order details
- Track orders
- Download customer invoices
- Submit and view product reviews

### Admin Dashboard

- Secure role-based admin routes
- View and manage products
- Create products with images and variants
- Edit product information
- Manage prices and inventory
- Publish, draft, archive, and restore products
- View and manage customer orders
- View order details and audit history
- Access administrative invoices
- Manage reviews
- Protected product-upload key
- Cloudinary image storage
- Bulk product importer with dry-run validation

## Technology Stack

### Frontend

- React
- Vite
- React Router
- Zustand
- Tailwind CSS
- Axios
- Lucide React

### Backend

- Node.js
- Express
- MongoDB
- Mongoose
- JSON Web Tokens
- bcryptjs
- Multer
- Cloudinary
- Razorpay

## Project Structure

```text
luxury-cloth-store/
├── client/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── store/
│   │   └── utils/
│   ├── .env.example
│   └── package.json
├── server/
│   ├── scripts/
│   ├── src/
│   │   ├── config/
│   │   ├── constants/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   └── utils/
│   ├── .env.example
│   └── package.json
├── .gitignore
└── README.md
```

## Local Installation

### Requirements

Install the following before starting:

- Node.js
- npm
- MongoDB Atlas account
- Cloudinary account
- Razorpay account
- Git

### Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd luxury-cloth-store
```

### Install Frontend Dependencies

```bash
cd client
npm install
```

Create `client/.env` from `client/.env.example`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

The frontend runs at:

```text
http://localhost:5173
```

### Install Backend Dependencies

Open another terminal:

```bash
cd server
npm install
```

Create `server/.env` using `server/.env.example`, and provide your own private environment values.

Start the backend:

```bash
npm run dev
```

The backend runs at:

```text
http://localhost:5000
```

Check backend health:

```text
http://localhost:5000/api/health
```

## Available Scripts

### Frontend

```bash
npm run dev
npm run build
npm run lint
npm run preview
```

### Backend

```bash
npm run dev
npm start
npm run seed:categories
npm run import:products
npm run import:products:apply
```

Always run the bulk-product dry run before applying an import:

```bash
npm run import:products
```

Only apply after every product passes validation:

```bash
npm run import:products:apply
```

## Environment Security

Never commit any real `.env` file.

The following values must remain private:

- MongoDB connection string
- JWT secret
- Admin upload key
- Cloudinary API secret
- Razorpay key secret
- Razorpay webhook secret

Only `.env.example` files containing placeholder values are included in this repository.

## Password Requirements

Passwords must contain:

- At least 8 characters
- At least one lowercase letter
- At least one uppercase letter
- At least one number
- At least one special character

## Demo Access

Public demo credentials will be added after a restricted demo role is implemented.

Full administrative credentials are not published because unrestricted admin access could modify products, inventory, orders, reviews, payments, and refunds.

## Deployment

Deployment links will be added after production deployment:

- Frontend — Vercel: https://luxury-cloth-store-gclb.vercel.app/
- Frontend — Netlify: https://elegance-luxury-store.netlify.app/
- Backend API: https://luxury-cloth-store.vercel.app/api/

## Author

**Gulam Rasool**

- GitHub: [Gulamrasool786](https://github.com/Gulamrasool786)
- Portfolio: [gulamrasool.netlify.app](https://gulamrasool.netlify.app/)

## License

This project is provided for portfolio and educational purposes.
