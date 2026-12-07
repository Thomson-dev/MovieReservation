using MovieReservation.DTOs;
using MovieReservation.Entities;
using MovieReservation.Services;
using Npgsql;

namespace MovieReservation.Repositories;

public sealed class ReservationRepository(NpgsqlDataSource dataSource) : IReservationRepository
{
    private const int CancellationCutoffHours = 2;

    public async Task<Reservation> CreateAsync(
        Guid userId,
        CreateReservationRequestDto request,
        CancellationToken cancellationToken)
    {
        await using var connection = await dataSource.OpenConnectionAsync(cancellationToken);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);

        const string showtimeSql = """
            SELECT s.auditorium_id, s.start_time, s.base_price, s.start_time > NOW() AS is_future,
                   m.title AS movie_title, c.name AS cinema_name, a.name AS auditorium_name
            FROM showtimes s
            JOIN movies m ON m.id = s.movie_id
            JOIN auditoriums a ON a.id = s.auditorium_id
            JOIN cinemas c ON c.id = a.cinema_id
            WHERE s.id = @showtime_id
            FOR SHARE OF s;
            """;

        Guid auditoriumId;
        DateTimeOffset startTime;
        decimal basePrice;
        bool isFuture;
        string movieTitle;
        string cinemaName;
        string auditoriumName;
        await using (var command = new NpgsqlCommand(showtimeSql, connection, transaction))
        {
            command.Parameters.AddWithValue("showtime_id", request.ShowtimeId);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            if (!await reader.ReadAsync(cancellationToken))
            {
                throw new KeyNotFoundException("The selected showtime was not found.");
            }

            auditoriumId = reader.GetGuid(reader.GetOrdinal("auditorium_id"));
            startTime = reader.GetFieldValue<DateTimeOffset>(reader.GetOrdinal("start_time"));
            basePrice = reader.GetDecimal(reader.GetOrdinal("base_price"));
            isFuture = reader.GetBoolean(reader.GetOrdinal("is_future"));
            movieTitle = reader.GetString(reader.GetOrdinal("movie_title"));
            cinemaName = reader.GetString(reader.GetOrdinal("cinema_name"));
            auditoriumName = reader.GetString(reader.GetOrdinal("auditorium_name"));
        }

        if (!isFuture)
        {
            throw new ShowtimeAlreadyStartedException();
        }

        const string seatsSql = """
            SELECT id, row_label, seat_number, seat_type
            FROM seats
            WHERE auditorium_id = @auditorium_id
              AND id = ANY(@seat_ids)
            ORDER BY row_label, seat_number;
            """;

        var seats = new List<ReservedSeatResponseDto>(request.SeatIds.Count);
        await using (var command = new NpgsqlCommand(seatsSql, connection, transaction))
        {
            command.Parameters.AddWithValue("auditorium_id", auditoriumId);
            command.Parameters.AddWithValue("seat_ids", request.SeatIds.ToArray());
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            while (await reader.ReadAsync(cancellationToken))
            {
                var seatType = reader.GetString(reader.GetOrdinal("seat_type"));
                seats.Add(new ReservedSeatResponseDto(
                    reader.GetGuid(reader.GetOrdinal("id")),
                    reader.GetString(reader.GetOrdinal("row_label")),
                    reader.GetInt32(reader.GetOrdinal("seat_number")),
                    seatType,
                    SeatPricing.PriceFor(seatType, basePrice)));
            }
        }

        if (seats.Count != request.SeatIds.Count)
        {
            throw new ArgumentException("One or more selected seats do not belong to this showtime's auditorium.");
        }

        var reservationId = Guid.NewGuid();
        var totalPrice = seats.Sum(seat => seat.Price);
        const string reservationSql = """
            INSERT INTO reservations (id, user_id, showtime_id, status, total_price)
            SELECT @id, @user_id, s.id, 'Confirmed', @total_price
            FROM showtimes s
            WHERE s.id = @showtime_id AND s.start_time > NOW()
            RETURNING created_at;
            """;

        DateTimeOffset createdAt;
        await using (var command = new NpgsqlCommand(reservationSql, connection, transaction))
        {
            command.Parameters.AddWithValue("id", reservationId);
            command.Parameters.AddWithValue("user_id", userId);
            command.Parameters.AddWithValue("showtime_id", request.ShowtimeId);
            command.Parameters.AddWithValue("total_price", totalPrice);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            if (!await reader.ReadAsync(cancellationToken))
            {
                throw new ShowtimeAlreadyStartedException();
            }

            createdAt = reader.GetFieldValue<DateTimeOffset>(reader.GetOrdinal("created_at"));
        }

        const string reservedSeatsSql = """
            INSERT INTO reserved_seats (reservation_id, showtime_id, status, seat_id, price)
            SELECT @reservation_id, @showtime_id, 'Confirmed', requested.seat_id, requested.price
            FROM unnest(@seat_ids, @prices) AS requested(seat_id, price);
            """;

        try
        {
            await using var command = new NpgsqlCommand(reservedSeatsSql, connection, transaction);
            command.Parameters.AddWithValue("reservation_id", reservationId);
            command.Parameters.AddWithValue("showtime_id", request.ShowtimeId);
            // Two arrays in the same order: seat i costs prices[i]. Each row stores its own price,
            // so later changes to base_price or the multipliers never rewrite past revenue.
            command.Parameters.AddWithValue("seat_ids", seats.Select(seat => seat.SeatId).ToArray());
            command.Parameters.AddWithValue("prices", seats.Select(seat => seat.Price).ToArray());
            await command.ExecuteNonQueryAsync(cancellationToken);
        }
        catch (PostgresException exception) when (
            exception.SqlState == PostgresErrorCodes.UniqueViolation
            && exception.ConstraintName == "uq_confirmed_seat_per_showtime")
        {
            throw new SeatAlreadyReservedException();
        }

        await transaction.CommitAsync(cancellationToken);

        return new Reservation
        {
            Id = reservationId,
            UserId = userId,
            ShowtimeId = request.ShowtimeId,
            Status = "Confirmed",
            TotalPrice = totalPrice,
            CreatedAt = createdAt,
            MovieTitle = movieTitle,
            CinemaName = cinemaName,
            AuditoriumName = auditoriumName,
            ShowtimeStartTime = startTime,
            Seats = seats.Select(seat => new ReservedSeat
            {
                ReservationId = reservationId,
                ShowtimeId = request.ShowtimeId,
                SeatId = seat.SeatId,
                Status = "Confirmed",
                RowLabel = seat.RowLabel,
                SeatNumber = seat.SeatNumber,
                SeatType = seat.SeatType,
                Price = seat.Price
            }).ToList()
        };
    }

    public async Task<IReadOnlyList<Reservation>> GetByUserIdAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT r.id, r.user_id, r.showtime_id, r.status, r.total_price, r.created_at, r.cancelled_at,
                   s.start_time, m.title AS movie_title, c.name AS cinema_name, a.name AS auditorium_name,
                   rs.id AS reserved_seat_id, rs.seat_id, rs.status AS seat_status, rs.price,
                   st.row_label, st.seat_number, st.seat_type
            FROM reservations r
            JOIN showtimes s ON s.id = r.showtime_id
            JOIN movies m ON m.id = s.movie_id
            JOIN auditoriums a ON a.id = s.auditorium_id
            JOIN cinemas c ON c.id = a.cinema_id
            LEFT JOIN reserved_seats rs ON rs.reservation_id = r.id
            LEFT JOIN seats st ON st.id = rs.seat_id
            WHERE r.user_id = @user_id
            ORDER BY r.created_at DESC, st.row_label, st.seat_number;
            """;

        await using var command = dataSource.CreateCommand(sql);
        command.Parameters.AddWithValue("user_id", userId);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);

        var reservations = new Dictionary<Guid, Reservation>();
        while (await reader.ReadAsync(cancellationToken))
        {
            var reservationId = reader.GetGuid(reader.GetOrdinal("id"));
            if (!reservations.TryGetValue(reservationId, out var reservation))
            {
                reservation = new Reservation
                {
                    Id = reservationId,
                    UserId = reader.GetGuid(reader.GetOrdinal("user_id")),
                    ShowtimeId = reader.GetGuid(reader.GetOrdinal("showtime_id")),
                    Status = reader.GetString(reader.GetOrdinal("status")),
                    TotalPrice = reader.GetDecimal(reader.GetOrdinal("total_price")),
                    CreatedAt = reader.GetFieldValue<DateTimeOffset>(reader.GetOrdinal("created_at")),
                    CancelledAt = reader.IsDBNull(reader.GetOrdinal("cancelled_at"))
                        ? null
                        : reader.GetFieldValue<DateTimeOffset>(reader.GetOrdinal("cancelled_at")),
                    ShowtimeStartTime = reader.GetFieldValue<DateTimeOffset>(reader.GetOrdinal("start_time")),
                    MovieTitle = reader.GetString(reader.GetOrdinal("movie_title")),
                    CinemaName = reader.GetString(reader.GetOrdinal("cinema_name")),
                    AuditoriumName = reader.GetString(reader.GetOrdinal("auditorium_name"))
                };
                reservations.Add(reservationId, reservation);
            }

            if (!reader.IsDBNull(reader.GetOrdinal("reserved_seat_id")))
            {
                reservation.Seats.Add(new ReservedSeat
                {
                    Id = reader.GetGuid(reader.GetOrdinal("reserved_seat_id")),
                    ReservationId = reservationId,
                    ShowtimeId = reservation.ShowtimeId,
                    SeatId = reader.GetGuid(reader.GetOrdinal("seat_id")),
                    Status = reader.GetString(reader.GetOrdinal("seat_status")),
                    Price = reader.GetDecimal(reader.GetOrdinal("price")),
                    RowLabel = reader.GetString(reader.GetOrdinal("row_label")),
                    SeatNumber = reader.GetInt32(reader.GetOrdinal("seat_number")),
                    SeatType = reader.GetString(reader.GetOrdinal("seat_type"))
                });
            }
        }

        return reservations.Values.ToArray();
    }

    public async Task<ReservationAvailabilityResponseDto?> GetAvailabilityAsync(
        Guid showtimeId,
        CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT s.id AS showtime_id, s.auditorium_id, m.title AS movie_title,
                   c.name AS cinema_name, a.name AS auditorium_name,
                   s.start_time, s.base_price,
                   COALESCE(
                       ARRAY(
                           SELECT rs.seat_id
                           FROM reserved_seats rs
                           WHERE rs.showtime_id = s.id AND rs.status = 'Confirmed'
                       ),
                       ARRAY[]::uuid[]
                   ) AS confirmed_seat_ids
            FROM showtimes s
            JOIN movies m ON m.id = s.movie_id
            JOIN auditoriums a ON a.id = s.auditorium_id
            JOIN cinemas c ON c.id = a.cinema_id
            WHERE s.id = @showtime_id;
            """;

        await using var command = dataSource.CreateCommand(sql);
        command.Parameters.AddWithValue("showtime_id", showtimeId);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
        {
            return null;
        }

        var basePrice = reader.GetDecimal(reader.GetOrdinal("base_price"));
        return new ReservationAvailabilityResponseDto(
            reader.GetGuid(reader.GetOrdinal("showtime_id")),
            reader.GetGuid(reader.GetOrdinal("auditorium_id")),
            reader.GetString(reader.GetOrdinal("movie_title")),
            reader.GetString(reader.GetOrdinal("cinema_name")),
            reader.GetString(reader.GetOrdinal("auditorium_name")),
            reader.GetFieldValue<DateTimeOffset>(reader.GetOrdinal("start_time")),
            basePrice,
            SeatPricing.PricesFor(basePrice),
            reader.GetFieldValue<Guid[]>(reader.GetOrdinal("confirmed_seat_ids")));
    }

    public async Task<ReservationCancellationResponseDto> CancelAsync(
        Guid reservationId,
        Guid userId,
        bool isAdmin,
        CancellationToken cancellationToken)
    {
        await using var connection = await dataSource.OpenConnectionAsync(cancellationToken);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);

        const string reservationSql = """
            SELECT r.user_id, r.status, s.id AS showtime_id
            FROM reservations r
            JOIN showtimes s ON s.id = r.showtime_id
            WHERE r.id = @reservation_id
            FOR UPDATE OF r;
            """;

        Guid ownerId;
        string status;
        Guid showtimeId;
        await using (var command = new NpgsqlCommand(reservationSql, connection, transaction))
        {
            command.Parameters.AddWithValue("reservation_id", reservationId);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            if (!await reader.ReadAsync(cancellationToken))
            {
                throw new KeyNotFoundException("The reservation was not found.");
            }

            ownerId = reader.GetGuid(reader.GetOrdinal("user_id"));
            status = reader.GetString(reader.GetOrdinal("status"));
            showtimeId = reader.GetGuid(reader.GetOrdinal("showtime_id"));
        }

        if (!isAdmin && ownerId != userId)
        {
            throw new ReservationAccessDeniedException();
        }

        if (status == "Cancelled")
        {
            throw new ReservationCancellationException("This reservation has already been cancelled.");
        }

        const string cancelSql = """
            UPDATE reservations r
            SET status = 'Cancelled', cancelled_at = statement_timestamp()
            FROM showtimes s
            WHERE r.id = @reservation_id
              AND s.id = r.showtime_id
              AND r.status = 'Confirmed'
              AND s.start_time > statement_timestamp() + make_interval(hours => @cutoff_hours)
            RETURNING r.cancelled_at;
            """;

        DateTimeOffset? cancelledAt = null;
        await using (var command = new NpgsqlCommand(cancelSql, connection, transaction))
        {
            command.Parameters.AddWithValue("reservation_id", reservationId);
            command.Parameters.AddWithValue("cutoff_hours", CancellationCutoffHours);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            if (await reader.ReadAsync(cancellationToken))
            {
                cancelledAt = reader.GetFieldValue<DateTimeOffset>(reader.GetOrdinal("cancelled_at"));
            }
        }

        if (cancelledAt is null)
        {
            const string cutoffSql = """
                SELECT s.start_time <= cutoff_clock.instant AS showtime_started,
                       s.start_time <= cutoff_clock.instant + make_interval(hours => @cutoff_hours) AS cutoff_reached
                FROM showtimes s
                CROSS JOIN (SELECT clock_timestamp() AS instant) AS cutoff_clock
                WHERE s.id = @showtime_id;
                """;

            await using var command = new NpgsqlCommand(cutoffSql, connection, transaction);
            command.Parameters.AddWithValue("showtime_id", showtimeId);
            command.Parameters.AddWithValue("cutoff_hours", CancellationCutoffHours);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            if (!await reader.ReadAsync(cancellationToken))
            {
                throw new InvalidOperationException("The reservation's showtime could not be found.");
            }

            var showtimeStarted = reader.GetBoolean(reader.GetOrdinal("showtime_started"));
            var cutoffReached = reader.GetBoolean(reader.GetOrdinal("cutoff_reached"));
            if (showtimeStarted)
            {
                throw new ReservationCancellationException("A reservation cannot be cancelled after the showtime has started.");
            }

            if (cutoffReached)
            {
                throw new ReservationCancellationException(
                    $"Reservations can only be cancelled more than {CancellationCutoffHours} hours before the showtime.");
            }

            throw new InvalidOperationException("The reservation could not be cancelled.");
        }

        await transaction.CommitAsync(cancellationToken);
        return new ReservationCancellationResponseDto(reservationId, "Cancelled", cancelledAt.Value);
    }
}
