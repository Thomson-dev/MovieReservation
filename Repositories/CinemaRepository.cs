

using Microsoft.CodeAnalysis.Elfie.Diagnostics;
using MovieReservation.Entities;
using MovieReservation.Repositories;
using MovieReservation.Services;
using Npgsql;

public class CinemaRepository : ICinemaRepository
{
    private readonly NpgsqlDataSource _dataSource;
    public CinemaRepository(NpgsqlDataSource dataSource)
    {
        _dataSource = dataSource;
    }



    public async Task<IEnumerable<Cinema>> GetAllAsync()
    {
        const string sql = """
            -- LEFT JOIN keeps cinemas that have no auditoriums yet (their counts become 0).
            -- COUNT/SUM return bigint in PostgreSQL, so cast to int to match the C# properties.
            SELECT c.id, c.name, c.city, c.address, c.created_at, c.updated_at,
                   COUNT(a.id)::int                     AS auditorium_count,
                   COALESCE(SUM(a.total_seats), 0)::int AS total_seats
            FROM cinemas c
            LEFT JOIN auditoriums a ON a.cinema_id = c.id
            GROUP BY c.id
            ORDER BY c.city, c.name;
            """;
        await using var cmd = _dataSource.CreateCommand(sql);
        await using var reader = await cmd.ExecuteReaderAsync();
        var cinemas = new List<Cinema>();
        while (await reader.ReadAsync())
        {
            cinemas.Add(MapCinema(reader));
        }
        return cinemas;
    }



    public async Task<Auditorium> CreateAuditoriumWithSeatsAsync(Auditorium auditorium,
        int totalRows,
        int seatsPerRow,
        int vipRows)
    {
        var totalSeats = totalRows * seatsPerRow;
        auditorium.TotalSeats = totalSeats;
        auditorium.VipSeats = vipRows * seatsPerRow;

        await using var connection = await _dataSource.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();

        try
        {
            // 1. Insert Auditorium
            const string insertAuditoriumSql = """
                INSERT INTO auditoriums (id, cinema_id, name, total_seats, created_at, updated_at)
                VALUES (@id, @cinema_id, @name, @total_seats, @created_at, @updated_at)
                RETURNING id, cinema_id, name, total_seats, created_at, updated_at;
                """;

            await using (var cmd = new NpgsqlCommand(insertAuditoriumSql, connection, transaction))
            {
                cmd.Parameters.AddWithValue("id", auditorium.Id);
                cmd.Parameters.AddWithValue("cinema_id", auditorium.CinemaId);
                cmd.Parameters.AddWithValue("name", auditorium.Name);
                cmd.Parameters.AddWithValue("total_seats", auditorium.TotalSeats);
                cmd.Parameters.AddWithValue("created_at", auditorium.CreatedAt);
                cmd.Parameters.AddWithValue("updated_at", auditorium.UpdatedAt);

                await cmd.ExecuteNonQueryAsync();
            }


            // 2. Batch generate and insert all Seats in the same transaction
            for (int r = 0; r < totalRows; r++)
            {
                var rowLetter = ((char)('A' + r)).ToString();
                var seatType = (r >= totalRows - vipRows) ? "VIP" : "Standard";
                for (int s = 1; s <= seatsPerRow; s++)
                {
                    const string insertSeatSql = """
                        INSERT INTO seats (id, auditorium_id, row_label, seat_number, seat_type, created_at)
                        VALUES (@id, @auditorium_id, @row_label, @seat_number, @seat_type, @created_at);
                        """;
                    await using var seatCmd = new NpgsqlCommand(insertSeatSql, connection, transaction);
                    seatCmd.Parameters.AddWithValue("id", Guid.NewGuid());
                    seatCmd.Parameters.AddWithValue("auditorium_id", auditorium.Id);
                    seatCmd.Parameters.AddWithValue("row_label", rowLetter);
                    seatCmd.Parameters.AddWithValue("seat_number", s);
                    seatCmd.Parameters.AddWithValue("seat_type", seatType);
                    seatCmd.Parameters.AddWithValue("created_at", DateTime.UtcNow);
                    await seatCmd.ExecuteNonQueryAsync();
                }
            }

            await transaction.CommitAsync();
            return auditorium;
        }
        catch (PostgresException exception) when (
            exception.SqlState == PostgresErrorCodes.UniqueViolation
            && exception.ConstraintName == "uq_auditorium_cinema_name")
        {
            await transaction.RollbackAsync();
            throw new AuditoriumAlreadyExistsException();
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }


    }



    public async Task<IEnumerable<Auditorium>> GetAuditoriumsByCinemaIdAsync(Guid cinemaId)
    {
        const string sql = """
            -- COUNT(...) FILTER counts only the rows that match, here VIP seats.
            SELECT a.id, a.cinema_id, a.name, a.total_seats, a.created_at, a.updated_at,
                   COUNT(s.id) FILTER (WHERE s.seat_type = 'VIP')::int AS vip_seats
            FROM auditoriums a
            LEFT JOIN seats s ON s.auditorium_id = a.id
            WHERE a.cinema_id = @cinema_id
            GROUP BY a.id
            ORDER BY a.created_at, a.name;
            """;
        await using var cmd = _dataSource.CreateCommand(sql);
        cmd.Parameters.AddWithValue("cinema_id", cinemaId);
        await using var reader = await cmd.ExecuteReaderAsync();
        var auditoriums = new List<Auditorium>();
        while (await reader.ReadAsync())
        {
            auditoriums.Add(new Auditorium
            {
                Id = reader.GetGuid(reader.GetOrdinal("id")),
                CinemaId = reader.GetGuid(reader.GetOrdinal("cinema_id")),
                Name = reader.GetString(reader.GetOrdinal("name")),
                TotalSeats = reader.GetInt32(reader.GetOrdinal("total_seats")),
                CreatedAt = reader.GetDateTime(reader.GetOrdinal("created_at")),
                UpdatedAt = reader.GetDateTime(reader.GetOrdinal("updated_at")),
                VipSeats = reader.GetInt32(reader.GetOrdinal("vip_seats"))
            });
        }
        return auditoriums;
    }


    public async Task<IEnumerable<Seat>> GetSeatsByAuditoriumIdAsync(Guid auditoriumId)
    {
        const string sql = """
        SELECT id, auditorium_id, row_label, seat_number, seat_type, created_at
        FROM seats
        WHERE auditorium_id = @auditorium_id
        ORDER BY row_label, seat_number;
        """;
        await using var cmd = _dataSource.CreateCommand(sql);
        cmd.Parameters.AddWithValue("auditorium_id", auditoriumId);
        await using var reader = await cmd.ExecuteReaderAsync();
        var seats = new List<Seat>();
        while (await reader.ReadAsync())
        {
            seats.Add(new Seat
            {
                Id = reader.GetGuid(reader.GetOrdinal("id")),
                AuditoriumId = reader.GetGuid(reader.GetOrdinal("auditorium_id")),
                RowLabel = reader.GetString(reader.GetOrdinal("row_label")),
                SeatNumber = reader.GetInt32(reader.GetOrdinal("seat_number")),
                SeatType = reader.GetString(reader.GetOrdinal("seat_type")),
                CreatedAt = reader.GetDateTime(reader.GetOrdinal("created_at"))
            });
        }
        return seats;
    }

    public async Task<Auditorium?> GetAuditoriumByIdAsync(Guid auditoriumId)
    {
        const string sql = """
            SELECT a.id, a.cinema_id, a.name, a.total_seats, a.created_at, a.updated_at,
                   COUNT(s.id) FILTER (WHERE s.seat_type = 'VIP')::int AS vip_seats
            FROM auditoriums a
            LEFT JOIN seats s ON s.auditorium_id = a.id
            WHERE a.id = @auditorium_id
            GROUP BY a.id;
            """;

        await using var cmd = _dataSource.CreateCommand(sql);
        cmd.Parameters.AddWithValue("auditorium_id", auditoriumId);
        await using var reader = await cmd.ExecuteReaderAsync();
        if (!await reader.ReadAsync())
        {
            return null;
        }

        return new Auditorium
        {
            Id = reader.GetGuid(reader.GetOrdinal("id")),
            CinemaId = reader.GetGuid(reader.GetOrdinal("cinema_id")),
            Name = reader.GetString(reader.GetOrdinal("name")),
            TotalSeats = reader.GetInt32(reader.GetOrdinal("total_seats")),
            CreatedAt = reader.GetDateTime(reader.GetOrdinal("created_at")),
            UpdatedAt = reader.GetDateTime(reader.GetOrdinal("updated_at")),
            VipSeats = reader.GetInt32(reader.GetOrdinal("vip_seats"))
        };
    }




    public async Task<Cinema?> GetByIdAsync(Guid id)
    {
        const string sql = """
            SELECT c.id, c.name, c.city, c.address, c.created_at, c.updated_at,
                   COUNT(a.id)::int                     AS auditorium_count,
                   COALESCE(SUM(a.total_seats), 0)::int AS total_seats
            FROM cinemas c
            LEFT JOIN auditoriums a ON a.cinema_id = c.id
            WHERE c.id = @id
            GROUP BY c.id;
            """;
        await using var cmd = _dataSource.CreateCommand(sql);
        cmd.Parameters.AddWithValue("id", id);
        await using var reader = await cmd.ExecuteReaderAsync();
        return await reader.ReadAsync() ? MapCinema(reader) : null;
    }



    public async Task<Cinema> CreateAsync(Cinema cinema)
    {
        const string sql = """
            INSERT INTO cinemas (id, name, city, address, created_at, updated_at)
            VALUES (@id, @name, @city, @address, @created_at, @updated_at)
            RETURNING id, name, city, address, created_at, updated_at,
                      0 AS auditorium_count, 0 AS total_seats; -- a brand-new cinema has no auditoriums
            """;
        await using var cmd = _dataSource.CreateCommand(sql);
        cmd.Parameters.AddWithValue("id", cinema.Id);
        cmd.Parameters.AddWithValue("name", cinema.Name);
        cmd.Parameters.AddWithValue("city", cinema.City);
        cmd.Parameters.AddWithValue("address", cinema.Address);
        cmd.Parameters.AddWithValue("created_at", cinema.CreatedAt);
        cmd.Parameters.AddWithValue("updated_at", cinema.UpdatedAt);
        await using var reader = await cmd.ExecuteReaderAsync();
        if (await reader.ReadAsync())
        {
            return MapCinema(reader);
        }
        throw new InvalidOperationException("Failed to insert cinema.");
    }



    private static Cinema MapCinema(NpgsqlDataReader reader)
    {
        return new Cinema
        {
            Id = reader.GetGuid(reader.GetOrdinal("id")),
            Name = reader.GetString(reader.GetOrdinal("name")),
            City = reader.GetString(reader.GetOrdinal("city")),
            Address = reader.GetString(reader.GetOrdinal("address")),
            CreatedAt = reader.GetDateTime(reader.GetOrdinal("created_at")),
            UpdatedAt = reader.GetDateTime(reader.GetOrdinal("updated_at")),
            AuditoriumCount = reader.GetInt32(reader.GetOrdinal("auditorium_count")),
            TotalSeats = reader.GetInt32(reader.GetOrdinal("total_seats"))
        };
    }
}

