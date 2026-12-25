PRAGMA foreign_keys = ON;

DROP TABLE IF EXISTS apartment_photos;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS apartments;
DROP TABLE IF EXISTS clients;

CREATE TABLE apartments (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    address         TEXT    NOT NULL UNIQUE,
    property_type   TEXT    NOT NULL DEFAULT 'apartment'
                    CHECK (property_type IN ('apartment', 'house', 'commercial')),
    rooms           INTEGER NOT NULL CHECK (rooms > 0),
    area            REAL    NOT NULL CHECK (area > 0),
    floor           INTEGER NOT NULL CHECK (floor >= 0),
    price_per_day   REAL    CHECK (price_per_day IS NULL OR price_per_day > 0),
    price_per_month REAL    CHECK (price_per_month IS NULL OR price_per_month > 0),
    price_sale      REAL    CHECK (price_sale IS NULL OR price_sale > 0),
    status          TEXT    NOT NULL DEFAULT 'available'
                    CHECK (status IN ('available', 'maintenance')),
    description     TEXT,
    olx_url         TEXT,
    created_at      TEXT    NOT NULL DEFAULT (date('now')),
    CHECK (price_per_day IS NOT NULL OR price_per_month IS NOT NULL OR price_sale IS NOT NULL)
);

CREATE TABLE clients (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name  TEXT NOT NULL,
    phone      TEXT NOT NULL,
    email      TEXT,
    passport   TEXT UNIQUE,
    notes      TEXT,
    created_at TEXT NOT NULL DEFAULT (date('now'))
);

CREATE INDEX idx_apartments_status ON apartments(status);
CREATE INDEX idx_clients_full_name ON clients(full_name);
