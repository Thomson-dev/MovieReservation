-- Migration 004: Reservations and Seat Booking Engine
--
-- One checkout = one row in reservations + one row per seat in reserved_seats.
-- Cancelling never deletes anything (NFR-4): status changes to 'Cancelled' and the
-- seats become bookable again (FR-6.2) because uniqueness only applies to confirmed seats.

-- 1. Reservations Table
CREATE TABLE IF NOT EXISTS reservations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- RESTRICT, not CASCADE: deleting a user or showtime must not silently erase
    -- booking history and revenue. Users are deactivated (users.is_active) instead.
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    showtime_id UUID NOT NULL REFERENCES showtimes(id) ON DELETE RESTRICT,

    status VARCHAR(20) NOT NULL DEFAULT 'Confirmed'
        CHECK (status IN ('Confirmed', 'Cancelled')),

    -- Snapshot written once at booking time, from the same numbers as reserved_seats.price.
    total_price NUMERIC(10, 2) NOT NULL CHECK (total_price >= 0),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    cancelled_at TIMESTAMPTZ, -- NULL while confirmed

    -- A cancelled reservation always has a cancellation time, and a confirmed one never does.
    CONSTRAINT chk_cancelled_at_matches_status
        CHECK ((status = 'Cancelled') = (cancelled_at IS NOT NULL)),

    -- Not needed for uniqueness (id is already unique). It exists only so that
    -- reserved_seats can point at these three columns together (see fk_reserved_seats_reservation).
    CONSTRAINT uq_reservation_id_showtime_status UNIQUE (id, showtime_id, status)
);

-- 2. Reserved Seats
CREATE TABLE IF NOT EXISTS reserved_seats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id UUID NOT NULL,
    showtime_id UUID NOT NULL,
    status VARCHAR(20) NOT NULL, -- copy of reservations.status, kept in sync by the FK below
    seat_id UUID NOT NULL REFERENCES seats(id) ON DELETE RESTRICT,

    -- What this seat cost at booking time (base price + seat-type extra).
    -- Later price changes on the showtime must not rewrite history.
    price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- One FK, three jobs:
    --  * the seat row belongs to a real reservation
    --  * its showtime_id must equal the reservation's showtime_id (they can't disagree)
    --  * ON UPDATE CASCADE: when the reservation's status changes to 'Cancelled',
    --    PostgreSQL updates the status on every seat row automatically
    CONSTRAINT fk_reserved_seats_reservation
        FOREIGN KEY (reservation_id, showtime_id, status)
        REFERENCES reservations (id, showtime_id, status)
        ON UPDATE CASCADE ON DELETE RESTRICT,

    -- The same seat can't appear twice in one reservation.
    CONSTRAINT uq_reservation_seat UNIQUE (reservation_id, seat_id)
);

-- 3. Anti-overbooking (FR-5.3): a seat can be CONFIRMED at most once per showtime.
-- Partial unique index: cancelled rows are ignored, so a cancelled seat can be booked again.
CREATE UNIQUE INDEX IF NOT EXISTS uq_confirmed_seat_per_showtime
    ON reserved_seats (showtime_id, seat_id)
    WHERE status = 'Confirmed';

-- 4. Indexes for fast queries
-- "My reservations" (history page).
CREATE INDEX IF NOT EXISTS idx_reservations_user ON reservations (user_id);
-- Reports per showtime, and the RESTRICT check when a showtime is deleted.
CREATE INDEX IF NOT EXISTS idx_reservations_showtime ON reservations (showtime_id);
-- "Seats in reservation R1": covered by uq_reservation_seat, which starts with reservation_id.
-- "Taken seats for showtime X": covered by uq_confirmed_seat_per_showtime.
