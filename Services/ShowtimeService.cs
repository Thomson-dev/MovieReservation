using MovieReservation.DTOs;
using MovieReservation.Entities;
using MovieReservation.Repositories;

namespace MovieReservation.Services;

public class ShowtimeService : IShowtimeService
{
    private const int CleaningBufferMinutes = 20;

    // How far ahead the movie page lists screenings (it shows a 7-day strip).
    private const int UpcomingWindowDays = 7;

    private readonly IShowtimeRepository _showtimeRepository;
    private readonly IMovieRepository _movieRepository;
    private readonly ICinemaRepository _cinemaRepository;

    public ShowtimeService(
        IShowtimeRepository showtimeRepository,
        IMovieRepository movieRepository,
        ICinemaRepository cinemaRepository)
    {
        _showtimeRepository = showtimeRepository;
        _movieRepository = movieRepository;
        _cinemaRepository = cinemaRepository;
    }

    public async Task<ShowtimeResponseDto> CreateAsync(CreateShowtimeRequestDto request)
    {
        if (request.MovieId == Guid.Empty)
        {
            throw new ArgumentException("A valid movie ID is required.");
        }

        if (request.AuditoriumId == Guid.Empty)
        {
            throw new ArgumentException("A valid auditorium ID is required.");
        }

        if (request.BasePrice < 0)
        {
            throw new ArgumentException("Base price cannot be negative.");
        }

        if (request.StartTime == default)
        {
            throw new ArgumentException("A valid start time is required.");
        }

        if (request.StartTime <= DateTime.UtcNow)
        {
            throw new ArgumentException("A showtime cannot be scheduled in the past.");
        }

        var movie = await _movieRepository.GetByIdAsync(request.MovieId);
        if (movie is null)
        {
            throw new KeyNotFoundException($"Movie with ID '{request.MovieId}' was not found.");
        }

        var auditorium = await _cinemaRepository.GetAuditoriumByIdAsync(request.AuditoriumId);
        if (auditorium is null)
        {
            throw new KeyNotFoundException(
                $"Auditorium with ID '{request.AuditoriumId}' was not found.");
        }

        var endTime = request.StartTime.AddMinutes(
            movie.DurationMinutes + CleaningBufferMinutes);

        var showtime = new Showtime
        {
            MovieId = movie.Id,
            AuditoriumId = auditorium.Id,
            StartTime = request.StartTime,
            EndTime = endTime,
            BasePrice = request.BasePrice
        };

        var created = await _showtimeRepository.CreateAsync(showtime);

        return new ShowtimeResponseDto
        {
            Id = created.Id,
            MovieId = created.MovieId,
            MovieTitle = movie.Title,
            PosterUrl = movie.PosterUrl,
            AuditoriumId = created.AuditoriumId,
            AuditoriumName = auditorium.Name,
            StartTime = created.StartTime,
            EndTime = created.EndTime,
            BasePrice = created.BasePrice
        };
    }

    public Task<IEnumerable<ShowtimeResponseDto>> GetUpcomingByCinemaAsync(
        Guid cinemaId,
        DateOnly? date)
    {
        if (cinemaId == Guid.Empty)
        {
            throw new ArgumentException("A valid cinema ID is required.");
        }

        return _showtimeRepository.GetUpcomingByCinemaAsync(cinemaId, date);
    }

    public async Task<IEnumerable<MovieShowtimeResponseDto>> GetUpcomingByMovieAsync(Guid movieId)
    {
        // The query returns 0 rows both for "no screenings this week" and "no such movie".
        // Check the movie first so the controller can answer 404 for the second case
        // and 200 with an empty list for the first.
        var movie = await _movieRepository.GetByIdAsync(movieId);
        if (movie is null)
        {
            throw new KeyNotFoundException($"Movie with ID '{movieId}' was not found.");
        }

        return await _showtimeRepository.GetUpcomingByMovieAsync(movieId, UpcomingWindowDays);
    }
}
