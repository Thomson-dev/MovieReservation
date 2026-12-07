using MovieReservation.DTOs;

namespace MovieReservation.Services;

public interface IMovieService
{
    Task<IEnumerable<MovieResponseDto>> GetAllMoviesAsync(string? genre, string? search);
    Task<MovieResponseDto?> GetMovieByIdAsync(Guid id);
    Task<MovieResponseDto> CreateMovieAsync(CreateMovieRequestDto request);
}