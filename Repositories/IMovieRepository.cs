using MovieReservation.Entities;
namespace MovieReservation.Repositories;
public interface IMovieRepository
{
    Task<IEnumerable<Movie>> GetAllAsync(string? genre, string? search);
    Task<Movie?> GetByIdAsync(Guid id);
    Task<Movie> CreateAsync(Movie movie, List<string> genreNames);
}