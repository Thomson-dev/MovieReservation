using MovieReservation.Entities;
using Npgsql;
using NpgsqlTypes;

namespace MovieReservation.Repositories;

public class MovieRepository : IMovieRepository
{
    private readonly NpgsqlDataSource _dataSource;

    public MovieRepository(NpgsqlDataSource dataSource)
    {
        _dataSource = dataSource;
    }

    public async Task<IEnumerable<Movie>> GetAllAsync(string? genre, string? search)
    {
        const string sql = """
            SELECT m.id, m.title, m.description, m.duration_minutes, m.release_date,
                   m.poster_url, m.backdrop_url, m.trailer_url, m.rating, m.created_at, m.updated_at,
                   COALESCE(array_agg(g.name) FILTER (WHERE g.name IS NOT NULL), '{}') AS genres
            FROM movies m
            LEFT JOIN movie_genres mg ON m.id = mg.movie_id
            LEFT JOIN genres g ON mg.genre_id = g.id
            WHERE (@search IS NULL OR LOWER(m.title) LIKE '%' || LOWER(@search) || '%')
            GROUP BY m.id
            HAVING (@genre IS NULL OR @genre = ANY(COALESCE(array_agg(g.name), '{}')))
            ORDER BY m.release_date DESC;
            """;

        await using var cmd = _dataSource.CreateCommand(sql);
        // Give the type explicitly: a bare DBNull has no type, and PostgreSQL can't infer one
        // from "@search IS NULL" (error 42P08 "could not determine data type of parameter").
        cmd.Parameters.Add(new NpgsqlParameter("search", NpgsqlDbType.Text) { Value = (object?)search ?? DBNull.Value });
        cmd.Parameters.Add(new NpgsqlParameter("genre", NpgsqlDbType.Text) { Value = (object?)genre ?? DBNull.Value });

        var movies = new List<Movie>();
        await using var reader = await cmd.ExecuteReaderAsync();

        while (await reader.ReadAsync())
        {
            movies.Add(new Movie
            {
                Id = reader.GetGuid(reader.GetOrdinal("id")),
                Title = reader.GetString(reader.GetOrdinal("title")),
                Description = reader.GetString(reader.GetOrdinal("description")),
                DurationMinutes = reader.GetInt32(reader.GetOrdinal("duration_minutes")),
                ReleaseDate = DateOnly.FromDateTime(reader.GetDateTime(reader.GetOrdinal("release_date"))),
                PosterUrl = reader.GetString(reader.GetOrdinal("poster_url")),
                BackdropUrl = reader.IsDBNull(reader.GetOrdinal("backdrop_url")) ? null : reader.GetString(reader.GetOrdinal("backdrop_url")),
                TrailerUrl = reader.IsDBNull(reader.GetOrdinal("trailer_url")) ? null : reader.GetString(reader.GetOrdinal("trailer_url")),
                Rating = reader.GetString(reader.GetOrdinal("rating")),
                Genres = ((string[])reader.GetValue(reader.GetOrdinal("genres"))).ToList(),
                CreatedAt = reader.GetDateTime(reader.GetOrdinal("created_at")),
                UpdatedAt = reader.GetDateTime(reader.GetOrdinal("updated_at"))
            });
        }

        return movies;
    }

    public async Task<Movie?> GetByIdAsync(Guid id)
    {
        const string sql = """
            SELECT m.id, m.title, m.description, m.duration_minutes, m.release_date,
                   m.poster_url, m.backdrop_url, m.trailer_url, m.rating, m.created_at, m.updated_at,
                   COALESCE(array_agg(g.name) FILTER (WHERE g.name IS NOT NULL), '{}') AS genres
            FROM movies m
            LEFT JOIN movie_genres mg ON m.id = mg.movie_id
            LEFT JOIN genres g ON mg.genre_id = g.id
            WHERE m.id = @id
            GROUP BY m.id;
            """;

        await using var cmd = _dataSource.CreateCommand(sql);
        cmd.Parameters.AddWithValue("id", id);

        await using var reader = await cmd.ExecuteReaderAsync();
        if (await reader.ReadAsync())
        {
            return new Movie
            {
                Id = reader.GetGuid(reader.GetOrdinal("id")),
                Title = reader.GetString(reader.GetOrdinal("title")),
                Description = reader.GetString(reader.GetOrdinal("description")),
                DurationMinutes = reader.GetInt32(reader.GetOrdinal("duration_minutes")),
                ReleaseDate = DateOnly.FromDateTime(reader.GetDateTime(reader.GetOrdinal("release_date"))),
                PosterUrl = reader.GetString(reader.GetOrdinal("poster_url")),
                BackdropUrl = reader.IsDBNull(reader.GetOrdinal("backdrop_url")) ? null : reader.GetString(reader.GetOrdinal("backdrop_url")),
                TrailerUrl = reader.IsDBNull(reader.GetOrdinal("trailer_url")) ? null : reader.GetString(reader.GetOrdinal("trailer_url")),
                Rating = reader.GetString(reader.GetOrdinal("rating")),
                Genres = ((string[])reader.GetValue(reader.GetOrdinal("genres"))).ToList(),
                CreatedAt = reader.GetDateTime(reader.GetOrdinal("created_at")),
                UpdatedAt = reader.GetDateTime(reader.GetOrdinal("updated_at"))
            };
        }

        return null;
    }

    public async Task<Movie> CreateAsync(Movie movie, List<string> genreNames)
    {
        await using var conn = await _dataSource.OpenConnectionAsync();
        await using var tx = await conn.BeginTransactionAsync();

        try
        {
            const string insertMovieSql = """
                INSERT INTO movies (title, description, duration_minutes, release_date, poster_url, backdrop_url, trailer_url, rating)
                VALUES (@title, @description, @duration_minutes, @release_date, @poster_url, @backdrop_url, @trailer_url, @rating)
                RETURNING id, created_at, updated_at;
                """;

            await using (var cmd = new NpgsqlCommand(insertMovieSql, conn, tx))
            {
                cmd.Parameters.AddWithValue("title", movie.Title);
                cmd.Parameters.AddWithValue("description", movie.Description);
                cmd.Parameters.AddWithValue("duration_minutes", movie.DurationMinutes);
                cmd.Parameters.AddWithValue("release_date", movie.ReleaseDate);
                cmd.Parameters.AddWithValue("poster_url", movie.PosterUrl);
                cmd.Parameters.AddWithValue("backdrop_url", (object?)movie.BackdropUrl ?? DBNull.Value);
                cmd.Parameters.AddWithValue("trailer_url", (object?)movie.TrailerUrl ?? DBNull.Value);
                cmd.Parameters.AddWithValue("rating", movie.Rating);

                await using var reader = await cmd.ExecuteReaderAsync();
                await reader.ReadAsync();
                movie.Id = reader.GetGuid(0);
                movie.CreatedAt = reader.GetDateTime(1);
                movie.UpdatedAt = reader.GetDateTime(2);
            }

            foreach (var genreName in genreNames)
            {
                var cleanName = genreName.Trim();
                if (string.IsNullOrWhiteSpace(cleanName)) continue;

                const string upsertGenreSql = """
                    INSERT INTO genres (name)
                    VALUES (@name)
                    ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
                    RETURNING id;
                    """;

                Guid genreId;
                await using (var cmd = new NpgsqlCommand(upsertGenreSql, conn, tx))
                {
                    cmd.Parameters.AddWithValue("name", cleanName);
                    genreId = (Guid)(await cmd.ExecuteScalarAsync())!;
                }

                const string linkSql = """
                    INSERT INTO movie_genres (movie_id, genre_id)
                    VALUES (@movie_id, @genre_id)
                    ON CONFLICT DO NOTHING;
                    """;

                await using (var cmd = new NpgsqlCommand(linkSql, conn, tx))
                {
                    cmd.Parameters.AddWithValue("movie_id", movie.Id);
                    cmd.Parameters.AddWithValue("genre_id", genreId);
                    await cmd.ExecuteNonQueryAsync();
                }
            }

            await tx.CommitAsync();
            movie.Genres = genreNames;
            return movie;
        }
        catch
        {
            await tx.RollbackAsync();
            throw;
        }
    }
}