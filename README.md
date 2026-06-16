# Mini CRM — Node.js + MySQL

A full-stack customer management system built with Express.js and MySQL, featuring session-based authentication, role-based access control, and SQL index optimization.

> Academic project — Bazy Danych / Aplikacje Webowe, Politechnika Lubelska

---

## Features

- **Auth** — register, login, logout via secure `httpOnly` session cookies
- **Customer CRUD** — create, read, update, delete customers (owner-isolated)
- **Search** — search customers by last name using `LIKE` queries
- **Admin panel** — list all users (role-based, admin only)
- **SQL Indexes** — `idx_email`, `idx_last_name`, `idx_owner_id` for query performance
- **Input validation** — username, email, password format enforced server-side

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js |
| Framework | Express.js 5 |
| Database | MySQL 8 (via `mysql2`) |
| Auth | bcrypt + crypto session tokens |
| Frontend | Vanilla JS + CSS |

---

## Project Structure

```
Kolokwium2/
├── server.js              # Express app — all API routes
├── package.json
├── .env                   # DB credentials (not committed)
├── db/
│   ├── db.js              # MySQL connection pool
│   └── init.sql           # Schema + indexes
├── middleware/
│   └── auth.js            # requireAuth / requireRole middleware
├── public/
│   ├── index.html
│   ├── styles.css
│   └── main.js            # Frontend logic
└── pliki_pomocnicze/      # Starter files provided by instructor
```

---

## API Endpoints

### Auth

| Method | Route | Description |
|---|---|---|
| POST | `/api/register` | Register new user |
| POST | `/api/login` | Login, sets session cookie |
| POST | `/api/logout` | Logout, clears session |
| GET | `/api/me` | Get current user info |

### Customers

| Method | Route | Description |
|---|---|---|
| GET | `/api/customers` | List all customers (own only) |
| POST | `/api/customers` | Add a new customer |
| GET | `/api/customers/:id` | Get one customer by ID |
| PUT | `/api/customers/:id` | Edit customer |
| DELETE | `/api/customers/:id` | Delete customer |
| GET | `/api/customers/search?last_name=X` | Search by last name |

### Admin

| Method | Route | Description |
|---|---|---|
| GET | `/api/admin/users` | List all users (admin role required) |

---

## Database Schema

```sql
users       (id, username, email, password_hash, role, created_at)
customers   (id, first_name, last_name, email, phone, owner_id, created_at)
sessions    (session_id, user_id, created_at, expires_at)
```

### Indexes

```sql
CREATE INDEX idx_email       ON customers(email);      -- fast duplicate check
CREATE INDEX idx_last_name   ON customers(last_name);  -- LIKE search
CREATE INDEX idx_owner_id    ON customers(owner_id);   -- per-user filtering
CREATE INDEX idx_user_email  ON users(email);          -- login lookup
INDEX (expires_at)  -- on sessions, for expiry cleanup
```

---

## Setup

### 1. Clone and install

```bash
git clone https://github.com/your-username/mini-crm-nodejs
cd mini-crm-nodejs
npm install
```

### 2. Configure environment

Create a `.env` file:

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=yourpassword
DB_NAME=kolokwium_web
PORT=3000
```

### 3. Initialize the database

```bash
mysql -u root -p < db/init.sql
```

### 4. Run

```bash
npm start        # production
npm run dev      # development (auto-reload)
```

App runs at `http://localhost:3000`

---

## Security Notes

- Passwords hashed with `bcrypt` (10 salt rounds)
- Sessions stored in DB with 24h expiry; `httpOnly` + `sameSite: Lax` cookies
- All customer endpoints verify session and `owner_id` before any DB operation
- Parameterized queries throughout — no SQL injection surface

---

## SQL Performance Analysis (Task 3d)

See [`RAPORT.md`](RAPORT.md) for full `EXPLAIN` output comparison before and after index creation.

| Query | Without Index | With Index | Speedup |
|---|---|---|---|
| `email = ?` | ALL / 1000 rows | const / 1 row | ~1000x |
| `last_name LIKE '%x%'` | ALL / 1000 rows | range / ~50 rows | ~20x |
