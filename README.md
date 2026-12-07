# CineSeat — Movie Reservation & Scheduling System

A full-stack monorepo for managing cinemas, auditoriums, movies, showtime scheduling, and concurrency-safe seat reservations, built with **ASP.NET Core (.NET 10)**, **PostgreSQL (Npgsql)**, and **React + TypeScript + Vite**.

---

## Architecture & Engineering Highlights

- **Direct Data Access with `Npgsql` (No ORM Overhead):**
  - Parameterized SQL queries over `NpgsqlDataSource` and `NpgsqlCommand`, giving explicit control over transactions, row-level locks, and execution plans.
- **Concurrency-Safe Seat Reservations:**
  - Enforces anti-overbooking at the database level using a PostgreSQL partial unique index (`uq_confirmed_seat_per_showtime` on `(showtime_id, seat_id) WHERE status = 'Confirmed'`), combined with `FOR SHARE` / `FOR UPDATE` row locking inside ACID transactions.
  - Translates PostgreSQL `23505` unique-violation errors into clean `409 Conflict` API responses.
- **Audit-Preserving Cancellations:**
  - Cancellations never delete rows: updating `reservations.status` to `'Cancelled'` cascades to `reserved_seats.status` via a composite foreign key (`ON UPDATE CASCADE`), immediately freeing seats for re-booking while preserving history.
  - Enforces a 2-hour pre-showtime cancellation cutoff using PostgreSQL server time.
- **Showtime Temporal Conflict Detection:**
  - Prevents overlapping showtimes in the same auditorium (`start_time < @end_time AND end_time > @start_time`) backed by a composite B-Tree index `(auditorium_id, start_time, end_time)`.
- **N+1 Query Prevention:**
  - Aggregates many-to-many movie genres directly in PostgreSQL (`array_agg` + `COALESCE`) and hydrates reservation-with-seats queries in a single `JOIN`.
- **Authentication & RBAC:**
  - PBKDF2 password hashing via ASP.NET Core Identity's `IPasswordHasher<User>` and stateless **JWT Bearer** authentication with `User` and `Admin` roles.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Backend** | ASP.NET Core Web API (.NET 10), C# |
| **Database** | PostgreSQL, raw SQL migrations (`scripts/`) |
| **Data Access** | `Npgsql` (10.0+) |
| **Auth** | JWT Bearer (`Microsoft.AspNetCore.Authentication.JwtBearer`), `IPasswordHasher<T>` |
| **API Docs** | OpenAPI (`Microsoft.AspNetCore.OpenApi`) & Scalar |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, React Router |

---

## Repository Structure

```text
MovieReservation/
├── Controllers/                        # REST API endpoints
├── DTOs/                               # Request & response records
├── Entities/                           # Domain models
├── Repositories./                      # Npgsql data access & SQL queries
├── Services/                           # Validation, business rules & domain exceptions
├── scripts/                            # Ordered PostgreSQL schema migrations (001–004)
├── docs/                               # Requirements specification
├── Frontend/
│   └── movie-reservation-frontend/     # React + TypeScript + Vite SPA
├── Program.cs                          # DI, JWT auth & middleware pipeline
└── MyFirstApi.csproj                   # .NET 10 Web API project
```

---

## Database Schema & Migrations

Ordered SQL migration scripts live in `scripts/`:

1. `scripts/001_create_users_table.sql` — `users` table with unique email index and role constraint (`Admin`, `User`).
2. `scripts/002_create_cinemas_auditoriums_seats.sql` — `cinemas`, `auditoriums`, and `seats` with unique `(auditorium_id, row_label, seat_number)`.
3. `scripts/003_create_movies_and_showtimes.sql` — `movies`, `genres`, `movie_genres`, and `showtimes` with `idx_showtimes_auditorium_time`.
4. `scripts/004_create_reservations.sql` — `reservations` and `reserved_seats` with composite `ON UPDATE CASCADE` foreign key and partial unique index `uq_confirmed_seat_per_showtime`.

---

## API Endpoints

### Authentication (`/api/auth`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new user account |
| `POST` | `/api/auth/login` | Public | Authenticate and receive a JWT Bearer token |

### Cinemas & Auditoriums (`/api/cinemas`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/cinemas` | Public | List all cinemas |
| `GET` | `/api/cinemas/{id}` | Public | Get cinema details |
| `POST` | `/api/cinemas` | Admin | Create a new cinema |
| `GET` | `/api/cinemas/{id}/auditoriums` | Public | List auditoriums for a cinema |
| `POST` | `/api/cinemas/{id}/auditoriums` | Admin | Create an auditorium and batch-generate seats |
| `GET` | `/api/cinemas/auditoriums/{auditoriumId}/seats` | Public | Get the physical seat layout for an auditorium |

### Movies (`/api/movies`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/movies` | Public | List movies (supports `?search=` and `?genre=`) |
| `GET` | `/api/movies/{id}` | Public | Get movie details with genres |
| `GET` | `/api/movies/{id}/showtimes` | Public | Get upcoming showtimes for a movie |
| `POST` | `/api/movies` | Admin | Create a movie and link genres |

### Showtimes (`/api/showtimes`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/showtimes` | Admin | Schedule a showtime with overlap detection |
| `GET` | `/api/showtimes/cinema/{cinemaId}` | Public | Get upcoming showtimes for a cinema (optional `?date=YYYY-MM-DD`) |

### Reservations (`/api/reservations`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/reservations/showtimes/{showtimeId}/availability` | Public | Get confirmed/taken seat IDs for a showtime |
| `GET` | `/api/reservations` | User | Get the authenticated customer's reservation history |
| `POST` | `/api/reservations` | User | Reserve 1–10 seats for an upcoming showtime |
| `POST` | `/api/reservations/{reservationId}/cancel` | User, Admin | Cancel a reservation (enforces 2-hour cutoff for customers) |

---

## Getting Started Locally

### Prerequisites
- [.NET 10 SDK](https://dotnet.microsoft.com/)
- [PostgreSQL 16+](https://www.postgresql.org/)
- [Node.js 20+](https://nodejs.org/) (for the frontend)

### 1. Database Setup
```bash
psql -U postgres -c "CREATE DATABASE movie_reservation_db;"

psql -U postgres -d movie_reservation_db -f scripts/001_create_users_table.sql
psql -U postgres -d movie_reservation_db -f scripts/002_create_cinemas_auditoriums_seats.sql
psql -U postgres -d movie_reservation_db -f scripts/003_create_movies_and_showtimes.sql
psql -U postgres -d movie_reservation_db -f scripts/004_create_reservations.sql
```

### 2. Configure Backend Secrets
Set your connection string and JWT settings via environment variables, `dotnet user-secrets`, or local `appsettings.Development.json` (do not commit real secrets):

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Host=localhost;Port=5432;Database=movie_reservation_db;Username=postgres;Password=your_password;"
  },
  "Jwt": {
    "Key": "replace_with_a_64_character_minimum_secret_key",
    "Issuer": "CineSeatApi",
    "Audience": "CineSeatApp"
  }
}
```

### 3. Run the Backend
```bash
dotnet restore
dotnet run
```
The API listens on `https://localhost:7001` (and `http://localhost:5001` depending on `Properties/launchSettings.json`).

### 4. Run the Frontend
```bash
cd Frontend/movie-reservation-frontend
npm install
npm run dev
```
The Vite dev server runs on `http://localhost:5173` and proxies `/api` requests to the backend.

---

## Roadmap

- [x] **Modules 1–4:** Auth & RBAC, Cinemas/Auditoriums/Seats, Movies & Genres, Showtime Scheduling
- [x] **Modules 5–6:** Concurrency-safe Seat Reservations & Time-Windowed Cancellations
- [ ] **Module 7:** Admin Reporting & Analytics (revenue per movie, daily/weekly revenue, auditorium occupancy)
- [ ] **Testing:** xUnit integration tests (including concurrent booking & overlap conflict tests)
