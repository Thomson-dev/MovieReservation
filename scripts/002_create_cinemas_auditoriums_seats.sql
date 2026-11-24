-- Migration 002: Cinemas, Auditoriums, and Seats

-- 1. Cinemas Table
CREATE TABLE IF NOT EXISTS cinemas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    city VARCHAR(100) NOT NULL,
    address VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_cinema_name_city UNIQUE (name, city)
);

-- 2. Auditoriums Table
CREATE TABLE IF NOT EXISTS auditoriums (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cinema_id UUID NOT NULL REFERENCES cinemas(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL, -- e.g. "Screen 1 - IMAX"
    total_seats INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_auditorium_cinema_name UNIQUE (cinema_id, name)
);

-- 3. Seats Table
CREATE TABLE IF NOT EXISTS seats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    auditorium_id UUID NOT NULL REFERENCES auditoriums(id) ON DELETE CASCADE,
    row_label VARCHAR(5) NOT NULL,    -- e.g. "A", "B", "C"
    seat_number INT NOT NULL,         -- e.g. 1, 2, 3
    seat_type VARCHAR(20) NOT NULL DEFAULT 'Standard' 
        CHECK (seat_type IN ('Standard', 'VIP', 'Accessible')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_seat_per_auditorium UNIQUE (auditorium_id, row_label, seat_number)
);