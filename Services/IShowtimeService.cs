using MovieReservation.DTOs;

namespace MovieReservation.Services;

public interface IShowtimeService
{
    Task<ShowtimeResponseDto> CreateAsync(CreateShowtimeRequestDto request);
    Task<IEnumerable<ShowtimeResponseDto>> GetUpcomingByCinemaAsync(
        Guid cinemaId,
        DateOnly? date);
    Task<IEnumerable<MovieShowtimeResponseDto>> GetUpcomingByMovieAsync(Guid movieId);
}
