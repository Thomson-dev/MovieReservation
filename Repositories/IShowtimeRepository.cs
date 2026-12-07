using MovieReservation.DTOs;
using MovieReservation.Entities;

namespace MovieReservation.Repositories;

public interface IShowtimeRepository
{
    Task<bool> HasConflictAsync(Guid auditoriumId, DateTime startTime, DateTime endTime);
    Task<Showtime> CreateAsync(Showtime showtime);
    Task<IEnumerable<ShowtimeResponseDto>> GetUpcomingByCinemaAsync(Guid cinemaId, DateOnly? date);
    Task<IEnumerable<MovieShowtimeResponseDto>> GetUpcomingByMovieAsync(Guid movieId, int days);
    Task<Showtime?> GetByIdAsync(Guid id);
}