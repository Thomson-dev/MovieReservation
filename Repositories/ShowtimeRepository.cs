using MovieReservation.DTOs;
using MovieReservation.Entities;
using Npgsql;

namespace MovieReservation.Repositories;

public class ShowtimeRepository : IShowtimeRepository
{
    private readonly NpgsqlDataSource _dataSource;

    public ShowtimeRepository(NpgsqlDataSource dataSource)
    {
        _dataSource = dataSource;
    }

    public async Task<bool> HasConflictAsync(Guid auditoriumId, DateTime startTime, DateTime endTime)
    {
        const string sql = """
            SELECT EXISTS (
                SELECT 1 FROM showtimes
                WHERE auditorium_id = @auditorium_id
                  AND start_time < @end_time
                  AND end_time > @start_time
            );
            """;

        await using var cmd = _dataSource.CreateCommand(sql);
        cmd.Parameters.AddWithValue("auditorium_id", auditoriumId);
        cmd.Parameters.AddWithValue("start_time", startTime);
        cmd.Parameters.AddWithValue("end_time", endTime);

        var result = await cmd.ExecuteScalarAsync();
        return result is bool hasConflict && hasConflict;
    }

    public async Task<Showtime> CreateAsync(Showtime showtime)
    {
        await using var connection = await _dataSource.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync(
            System.Data.IsolationLevel.Serializable);

        try
        {
            // Serialize scheduling for the same auditorium. The second request waits for
            // the first transaction and then rechecks the conflict inside this transaction.
            await using (var lockCommand = new NpgsqlCommand(
                "SELECT pg_advisory_xact_lock(hashtextextended(@auditorium_id::text, 0));",
                connection,
                transaction))
            {
                lockCommand.Parameters.AddWithValue("auditorium_id", showtime.AuditoriumId);
                await lockCommand.ExecuteScalarAsync();
            }

            await using (var conflictCommand = new NpgsqlCommand("""
                SELECT EXISTS (
                    SELECT 1 FROM showtimes
                    WHERE auditorium_id = @auditorium_id
                      AND start_time < @end_time
                      AND end_time > @start_time
                );
                """, connection, transaction))
            {
                conflictCommand.Parameters.AddWithValue("auditorium_id", showtime.AuditoriumId);
                conflictCommand.Parameters.AddWithValue("start_time", showtime.StartTime);
                conflictCommand.Parameters.AddWithValue("end_time", showtime.EndTime);

                if ((bool)(await conflictCommand.ExecuteScalarAsync())!)
                {
                    throw new InvalidOperationException(
                        "The auditorium already has a screening that overlaps this time.");
                }
            }

            const string sql = """
                INSERT INTO showtimes (id, movie_id, auditorium_id, start_time, end_time, base_price, created_at)
                VALUES (@id, @movie_id, @auditorium_id, @start_time, @end_time, @base_price, @created_at)
                RETURNING id, movie_id, auditorium_id, start_time, end_time, base_price, created_at;
                """;

            await using var command = new NpgsqlCommand(sql, connection, transaction);
            command.Parameters.AddWithValue("id", showtime.Id);
            command.Parameters.AddWithValue("movie_id", showtime.MovieId);
            command.Parameters.AddWithValue("auditorium_id", showtime.AuditoriumId);
            command.Parameters.AddWithValue("start_time", showtime.StartTime);
            command.Parameters.AddWithValue("end_time", showtime.EndTime);
            command.Parameters.AddWithValue("base_price", showtime.BasePrice);
            command.Parameters.AddWithValue("created_at", showtime.CreatedAt);

            // A connection can run only one thing at a time. The reader must be closed
            // (end of this block) before CommitAsync, or Npgsql throws
            // "A command is already in progress" and the whole insert is rolled back.
            Showtime created;
            await using (var reader = await command.ExecuteReaderAsync())
            {
                await reader.ReadAsync();

                created = new Showtime
                {
                    Id = reader.GetGuid(reader.GetOrdinal("id")),
                    MovieId = reader.GetGuid(reader.GetOrdinal("movie_id")),
                    AuditoriumId = reader.GetGuid(reader.GetOrdinal("auditorium_id")),
                    StartTime = reader.GetDateTime(reader.GetOrdinal("start_time")),
                    EndTime = reader.GetDateTime(reader.GetOrdinal("end_time")),
                    BasePrice = reader.GetDecimal(reader.GetOrdinal("base_price")),
                    CreatedAt = reader.GetDateTime(reader.GetOrdinal("created_at"))
                };
            }

            await transaction.CommitAsync();
            return created;
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    public async Task<IEnumerable<ShowtimeResponseDto>> GetUpcomingByCinemaAsync(Guid cinemaId, DateOnly? date)
    {
        const string sql = """
            SELECT s.id, s.movie_id, m.title AS movie_title, m.poster_url,
                   s.auditorium_id, a.name AS auditorium_name,
                   s.start_time, s.end_time, s.base_price
            FROM showtimes s
            JOIN movies m ON s.movie_id = m.id
            JOIN auditoriums a ON s.auditorium_id = a.id
            WHERE a.cinema_id = @cinema_id
              AND (
                  (@date IS NULL AND s.start_time >= NOW())
                  OR
                  (@date IS NOT NULL AND s.start_time::date = @date)
              )
            ORDER BY s.start_time ASC;
            """;

        await using var cmd = _dataSource.CreateCommand(sql);
        cmd.Parameters.AddWithValue("cinema_id", cinemaId);
        cmd.Parameters.AddWithValue("date", (object?)date ?? DBNull.Value);

        var showtimes = new List<ShowtimeResponseDto>();
        await using var reader = await cmd.ExecuteReaderAsync();

        while (await reader.ReadAsync())
        {
            showtimes.Add(new ShowtimeResponseDto
            {
                Id = reader.GetGuid(reader.GetOrdinal("id")),
                MovieId = reader.GetGuid(reader.GetOrdinal("movie_id")),
                MovieTitle = reader.GetString(reader.GetOrdinal("movie_title")),
                PosterUrl = reader.GetString(reader.GetOrdinal("poster_url")),
                AuditoriumId = reader.GetGuid(reader.GetOrdinal("auditorium_id")),
                AuditoriumName = reader.GetString(reader.GetOrdinal("auditorium_name")),
                StartTime = reader.GetDateTime(reader.GetOrdinal("start_time")),
                EndTime = reader.GetDateTime(reader.GetOrdinal("end_time")),
                BasePrice = reader.GetDecimal(reader.GetOrdinal("base_price"))
            });
        }

        return showtimes;
    }

    // Upcoming screenings of one movie, at every cinema, earliest first.
    // showtimes has no cinema_id, so we walk showtime -> auditorium -> cinema with two JOINs.
    // Plain JOIN (not LEFT JOIN): both foreign keys are NOT NULL, so the rows always exist.
    public async Task<IEnumerable<MovieShowtimeResponseDto>> GetUpcomingByMovieAsync(Guid movieId, int days)
    {
        const string sql = """
            SELECT s.id,
                   c.id   AS cinema_id,
                   c.name AS cinema_name,
                   a.id   AS auditorium_id,
                   a.name AS auditorium_name,
                   s.start_time, s.end_time, s.base_price
            FROM showtimes s
            JOIN auditoriums a ON a.id = s.auditorium_id
            JOIN cinemas c     ON c.id = a.cinema_id
            WHERE s.movie_id = @movie_id
              AND s.start_time > NOW()
              AND s.start_time < NOW() + make_interval(days => @days)
            ORDER BY s.start_time;
            """;

        await using var cmd = _dataSource.CreateCommand(sql);
        cmd.Parameters.AddWithValue("movie_id", movieId);
        cmd.Parameters.AddWithValue("days", days);

        var showtimes = new List<MovieShowtimeResponseDto>();
        await using var reader = await cmd.ExecuteReaderAsync();

        while (await reader.ReadAsync())
        {
            showtimes.Add(new MovieShowtimeResponseDto
            {
                Id = reader.GetGuid(reader.GetOrdinal("id")),
                CinemaId = reader.GetGuid(reader.GetOrdinal("cinema_id")),
                CinemaName = reader.GetString(reader.GetOrdinal("cinema_name")),
                AuditoriumId = reader.GetGuid(reader.GetOrdinal("auditorium_id")),
                AuditoriumName = reader.GetString(reader.GetOrdinal("auditorium_name")),
                StartTime = reader.GetDateTime(reader.GetOrdinal("start_time")),
                EndTime = reader.GetDateTime(reader.GetOrdinal("end_time")),
                BasePrice = reader.GetDecimal(reader.GetOrdinal("base_price"))
            });
        }

        return showtimes;
    }

    public async Task<Showtime?> GetByIdAsync(Guid id)
    {
        const string sql = """
            SELECT id, movie_id, auditorium_id, start_time, end_time, base_price, created_at
            FROM showtimes
            WHERE id = @id;
            """;

        await using var cmd = _dataSource.CreateCommand(sql);
        cmd.Parameters.AddWithValue("id", id);

        await using var reader = await cmd.ExecuteReaderAsync();
        if (await reader.ReadAsync())
        {
            return new Showtime
            {
                Id = reader.GetGuid(reader.GetOrdinal("id")),
                MovieId = reader.GetGuid(reader.GetOrdinal("movie_id")),
                AuditoriumId = reader.GetGuid(reader.GetOrdinal("auditorium_id")),
                StartTime = reader.GetDateTime(reader.GetOrdinal("start_time")),
                EndTime = reader.GetDateTime(reader.GetOrdinal("end_time")),
                BasePrice = reader.GetDecimal(reader.GetOrdinal("base_price")),
                CreatedAt = reader.GetDateTime(reader.GetOrdinal("created_at"))
            };
        }

        return null;
    }
}