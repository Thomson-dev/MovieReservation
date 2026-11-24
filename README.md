# 🎬 CineSeat — High-Performance Movie Reservation & Scheduling Engine


## 🚀 Key Architectural & Engineering Highlights

- **Pure ADO.NET (Zero ORM Overhead):**
  - Full control over SQL execution plans, index utilization, and query pipelining using `NpgsqlDataSource` and `NpgsqlCommand`.
  - Zero reflection overhead and guaranteed protection against SQL Injection using strictly parameterized queries (`@parameter`).
- **PostgreSQL Aggregation Optimization (`array_agg` & `COALESCE`):**
  - Solved the classic **N+1 query trap** in Many-to-Many relationships (Movies & Genres) by aggregating tags directly inside PostgreSQL using `COALESCE(array_agg(g.name) FILTER (WHERE g.name IS NOT NULL), '{}')` over a `LEFT JOIN`.
- **Atomic Batch Seeding via ACID Transactions (`NpgsqlTransaction`):**
  - Creating an auditorium atomically generates rows and columns of physical seats (A1–A10, B1–B10) inside a single database transaction with automatic rollback on error.
- **Showtime Temporal Conflict Engine:**
  - Prevents auditorium double-booking using interval overlap detection logic (`start_time < @end_time AND end_time > @start_time`) backed by a composite B-Tree index `(auditorium_id, start_time, end_time)`.
- **Security & Role-Based Access Control (RBAC):**
  - Cryptographic password hashing using ASP.NET Core Identity's `IPasswordHasher<T>` (PBKDF2 with HMAC-SHA512 and unique per-user salt).
  - Stateless authentication using digitally signed **JWT Bearer Tokens** carrying custom claims (`role`, `sub`, `email`).
- **Domain Constraint Enforcement:**
  - Database schema constraints (`CHECK (duration_minutes > 0)`, `CHECK (end_time > start_time)`, `UNIQUE(cinema_id, name)`) paired with DTO validation attributes to ensure zero invalid state reaches persistence.

---

## 🛠️ Tech Stack

| Component | Technology |
| :--- | :--- |
| **Backend Framework** | ASP.NET Core Web API (.NET 9 / 10) |
| **Language** | C# (Modern idioms, file-scoped namespaces, raw string literals) |
| **Database** | PostgreSQL 16+ |
| **Data Access** | Pure Raw ADO.NET via `Npgsql` (10.0+) |
| **Authentication** | JWT Bearer Authentication (`Microsoft.AspNetCore.Authentication.JwtBearer`) |
| **Security** | PBKDF2 Password Hashing (`Microsoft.AspNetCore.Identity`) |
| **Frontend** | React / Vite (CineSeat UI) |

---

## 🗄️ Database Schema & Migrations

All migrations are tracked as raw, deterministic SQL scripts inside the `scripts/` directory:

1. **`001_create_users_table.sql`**: Users table with unique email index and role restrictions (`Admin`, `Customer`).
2. **`002_create_cinemas_auditoriums_seats.sql`**: Physical infrastructure tables (`cinemas`, `auditoriums`, `seats`) with compound uniqueness on `(auditorium_id, row, number)`.
3. **`003_create_movies_and_showtimes.sql`**: Movies, normalized Genres, junction table `movie_genres`, and the `showtimes` scheduling engine with composite B-Tree index `idx_showtimes_auditorium_time`.

---

## 📡 API Endpoints

### 🔐 1. Authentication (`/api/auth`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new user (`Customer` by default, or `Admin`) |
| `POST` | `/api/auth/login` | Public | Authenticate credentials and receive a signed JWT Bearer Token |

### 🏛️ 2. Cinema & Infrastructure (`/api/cinemas`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/cinemas` | Public | List all cinema branches |
| `GET` | `/api/cinemas/{id}` | Public | Get single cinema details by ID |
| `POST` | `/api/cinemas` | Admin | Create a new cinema venue |
| `POST` | `/api/cinemas/{id}/auditoriums` | Admin | Create an auditorium and automatically batch-generate physical seats |
| `GET` | `/api/cinemas/auditoriums/{id}/seats` | Public | Get seat layout map for an auditorium |

### 🎬 3. Movies Catalog (`/api/movies`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/movies` | Public | List movies; supports `?search=title` and `?genre=Action` |
| `GET` | `/api/movies/{id}` | Public | Get full movie details with genres |
| `POST` | `/api/movies` | Admin | Create movie and link genres using an ACID transaction |

### ⏰ 4. Showtimes & Scheduling (`/api/showtimes`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/showtimes` | Admin | Schedules a showtime (with automatic 15-min cleaning buffer & collision detection) |
| `GET` | `/api/showtimes/cinema/{cinemaId}` | Public | Get upcoming showtimes for a cinema (optional `?date=YYYY-MM-DD`) |

---

## 🏃 Getting Started Locally

### Prerequisites
- [.NET 9 / 10 SDK](https://dotnet.microsoft.com/)
- [PostgreSQL](https://www.postgresql.org/)

### 1. Database Setup
```bash
# Connect to PostgreSQL and create the database
psql -U postgres -c "CREATE DATABASE movie_reservation_db;"

# Apply migration scripts in order
psql -U postgres -d movie_reservation_db -f scripts/001_create_users_table.sql
psql -U postgres -d movie_reservation_db -f scripts/002_create_cinemas_auditoriums_seats.sql
psql -U postgres -d movie_reservation_db -f scripts/003_create_movies_and_showtimes.sql
```

### 2. Configure `appsettings.json`
```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Host=localhost;Port=5432;Database=movie_reservation_db;Username=postgres;Password=your_password;"
  },
  "Jwt": {
    "Key": "your_super_secret_64_character_minimum_security_key_here!",
    "Issuer": "CineSeatApi",
    "Audience": "CineSeatApp"
  }
}
```

### 3. Run the Application
```bash
dotnet restore
dotnet run
```
API runs on `http://localhost:5001`.

---

## 🗺️ Next Milestones
- [ ] **Module 5: Concurrency-Safe Seat Reservation Engine**
  - Pessimistic row-level locking (`SELECT ... FOR UPDATE`) to prevent race conditions during ticket rushes.
  - Compound database unique constraint `(showtime_id, seat_id)` to prevent double-booking.
  - Automatic expiration and rollback of unpaid pending reservations.