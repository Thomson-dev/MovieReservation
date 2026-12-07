using MovieReservation.Entities;
using MovieReservation.Repositories;
using Npgsql;

public class UserRespository : IUserRepository
{
    private readonly NpgsqlDataSource _dataSource;
    public UserRespository(NpgsqlDataSource dataSource)
    {
        _dataSource = dataSource;
    }





    public async Task<User?> GetByAsync(Guid id)
    {
        const string sql = """ SELECT id,first_name, last_name, email, password_hash, role, is_active, created_at, updated_at  FROM users WHERE id =@id  LIMIT 1""";

        await using var cmd = _dataSource.CreateCommand(sql);
        cmd.Parameters.AddWithValue("id", id);

        await using var reader = await cmd.ExecuteReaderAsync();

         if (await reader.ReadAsync())
        {
            return MapUser(reader);
        }
        return null;
    }

    public async Task<User?> GetByEmailAsync(string email)
    {
        const string sql = """
            SELECT id, first_name, last_name, email, password_hash, role,
                   is_active, created_at, updated_at
            FROM users
            WHERE LOWER(email) = LOWER(@email)
            LIMIT 1
            """;

        await using var cmd = _dataSource.CreateCommand(sql);
        cmd.Parameters.AddWithValue("email", email);

        await using var reader = await cmd.ExecuteReaderAsync();
        return await reader.ReadAsync() ? MapUser(reader) : null;
    }

    public async Task<bool> EmailExistsAsync(string email)
    {
        const string sql = "SELECT EXISTS(SELECT 1 FROM users WHERE LOWER(email) = LOWER(@email));";
        await using var cmd = _dataSource.CreateCommand(sql);
        cmd.Parameters.AddWithValue("email", email);
        var result = await cmd.ExecuteScalarAsync();
        return result is bool exists && exists;
    }




    public async Task<User?> CreateAsync(User user)
    {
        const string sql = """
            INSERT INTO users (id, first_name, last_name, email, password_hash, role, is_active, created_at, updated_at)
            VALUES (@id, @first_name, @last_name, @email, @password_hash, @role, @is_active, @created_at, @updated_at)
            RETURNING id, first_name, last_name, email, password_hash, role, is_active, created_at, updated_at;
            """;
        await using var cmd = _dataSource.CreateCommand(sql);
        cmd.Parameters.AddWithValue("id", user.Id);
        cmd.Parameters.AddWithValue("first_name", user.FirstName);
        cmd.Parameters.AddWithValue("last_name", user.LastName);
        cmd.Parameters.AddWithValue("email", user.Email);
        cmd.Parameters.AddWithValue("password_hash", user.PasswordHash);
        cmd.Parameters.AddWithValue("role", user.Role);
        cmd.Parameters.AddWithValue("is_active", user.IsActive);
        cmd.Parameters.AddWithValue("created_at", user.CreatedAt);
        cmd.Parameters.AddWithValue("updated_at", user.UpdatedAt);

        await using var reader = await cmd.ExecuteReaderAsync();
        if (await reader.ReadAsync())
        {
            return MapUser(reader);
        }
        throw new InvalidOperationException("Failed to insert user.");
    }
    private static User MapUser(NpgsqlDataReader reader)
    {
        return new User
        {
            Id = reader.GetGuid(reader.GetOrdinal("id")),
            FirstName = reader.GetString(reader.GetOrdinal("first_name")),
            LastName = reader.GetString(reader.GetOrdinal("last_name")),
            Email = reader.GetString(reader.GetOrdinal("email")),
            PasswordHash = reader.GetString(reader.GetOrdinal("password_hash")),
            Role = reader.GetString(reader.GetOrdinal("role")),
            IsActive = reader.GetBoolean(reader.GetOrdinal("is_active")),
            CreatedAt = reader.GetDateTime(reader.GetOrdinal("created_at")),
            UpdatedAt = reader.GetDateTime(reader.GetOrdinal("updated_at"))
        };
    }

}