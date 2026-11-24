# Movie Reservation System — Requirements Specification

## 1. Project Overview
The Movie Reservation System is a backend RESTful API built to manage movie listings, cinemas, auditoriums, showtimes, seat reservations, and reporting. It supports multiple cinemas, auditoriums with configurable seating layouts, dynamic showtimes, and concurrent seat reservations with strict data integrity guarantees.

---

## 2. System Actors & Roles

### 2.1 Unauthenticated Visitor (Guest)
- View currently showing and upcoming movies.
- View cinemas, auditoriums, and scheduled showtimes.
- View seat layouts and seat availability for a specific showtime.
- Register for an account.

### 2.2 Authenticated Regular User (Customer)
- Inherits all Guest permissions.
- Reserve one or multiple available seats for an upcoming showtime.
- View personal reservation history (current and past bookings).
- Cancel an active reservation prior to the cancellation cutoff window.

### 2.3 Cinema Administrator
- **Movie Catalog Management:** Create, update, and archive movies and genres.
- **Cinema Infrastructure:** Manage cinemas, auditoriums, seat layouts, and seat types (e.g., Standard, VIP).
- **Showtime Scheduling:** Schedule showtimes with automatic overlap detection.
- **Reservation Oversight:** View and manage reservations across all users; initiate administrative cancellations.
- **Reporting & Analytics:** View occupancy rates, total ticket sales, and revenue broken down by movie, cinema, or date range.

---

## 3. Functional Requirements

### Module 1: Identity & Authentication
- **FR-1.1:** Secure registration with email, password, and profile information.
- **FR-1.2:** Secure authentication issuing JWT access tokens.
- **FR-1.3:** Role-Based Access Control (RBAC) separating `Admin` and `User` roles.

### Module 2: Cinema & Auditorium Infrastructure
- **FR-2.1:** A Cinema represents a physical venue with a name and location.
- **FR-2.2:** Each Cinema contains one or more Auditoriums (screens/halls).
- **FR-2.3:** Each Auditorium has a fixed seating capacity arranged in rows and seat numbers (e.g., Row A, Seat 1–15).
- **FR-2.4:** Seats can have categories (e.g., Standard, Premium, VIP) which influence pricing.

### Module 3: Movie & Genre Management
- **FR-3.1:** Movies have a title, description, duration (in minutes), release date, and rating.
- **FR-3.2:** A movie can belong to one or more genres (e.g., Action, Sci-Fi, Drama).

### Module 4: Showtime Scheduling
- **FR-4.1:** An administrator can schedule a movie in a specific auditorium at a start time.
- **FR-4.2:** The system automatically calculates the end time based on the movie's duration (plus a buffer for cleaning/previews).
- **FR-4.3:** **Conflict Rule:** The system must reject any showtime that overlaps with an existing showtime in the same auditorium.

### Module 5: Seat Availability & Reservations
- **FR-5.1:** Customers can view the real-time seating map for any upcoming showtime.
- **FR-5.2:** A customer can select multiple available seats in a single reservation transaction.
- **FR-5.3:** **Anti-Overbooking Rule:** A seat for a given showtime can only be reserved by one customer. Under no circumstances can two concurrent users book the same seat.
- **FR-5.4:** The total reservation price is computed dynamically based on the seat types and showtime base price.

### Module 6: Cancellation & Refunds
- **FR-6.1:** A user can cancel their reservation up to a defined cutoff threshold (e.g., 2 hours before showtime start).
- **FR-6.2:** Once cancelled, reserved seats immediately become available for other customers to book.
- **FR-6.3:** Past showtimes cannot be cancelled.

### Module 7: Reporting & Analytics (Admin Only)
- **FR-7.1:** Total ticket sales and revenue per movie.
- **FR-7.2:** Daily and weekly revenue reports.
- **FR-7.3:** Auditorium capacity and seat occupancy rates per showtime.

---

## 4. Non-Functional Requirements

- **NFR-1 (Data Integrity & Concurrency):** Database-level constraints and atomic transactions must guarantee that race conditions during simultaneous bookings do not produce duplicate reservations.
- **NFR-2 (Performance):** Seat availability queries must execute efficiently (under 100ms) even with large numbers of historical reservations.
- **NFR-3 (Security):** Passwords hashed with secure algorithms; API endpoints secured with JWT; no role elevation vulnerabilities.
- **NFR-4 (Auditability):** Cancellations must preserve history (soft state / status flag) rather than physically deleting reservation records.

---

## 5. Critical Business Rules & Edge Cases

1. **Overlapping Showtimes:** Cannot schedule Movie B in Auditorium 1 from 2:00 PM to 4:00 PM if Movie A is scheduled from 1:00 PM to 3:00 PM.
2. **Double Booking Race Condition:** User A and User B click "Book Seat E7" at the same millisecond. Only one transaction succeeds; the other transaction rolls back cleanly with a friendly error.
3. **Showtime in the Past:** Users cannot book seats for showtimes that have already commenced or ended.
4. **Seat Existence:** A reservation can only book seats that physically belong to the auditorium where the showtime is hosted.
