using MovieReservation.DTOs;
using MovieReservation.Entities;
using MovieReservation.Repositories;

namespace MovieReservation.Services;

public class MovieService : IMovieService
{
    private readonly IMovieRepository _movieRepository;

    public MovieService(IMovieRepository movieRepository)
    {
        _movieRepository = movieRepository;
    }

    public async Task<IEnumerable<MovieResponseDto>> GetAllMoviesAsync(string? genre, string? search)
    {
        var movies = await _movieRepository.GetAllAsync(genre, search);
        return movies.Select(MapToDto);
    }

    public async Task<MovieResponseDto?> GetMovieByIdAsync(Guid id)
    {
        var movie = await _movieRepository.GetByIdAsync(id);
        return movie is null ? null : MapToDto(movie);
    }

    public async Task<MovieResponseDto> CreateMovieAsync(CreateMovieRequestDto request)
    {
        // Trim, drop blanks, and remove duplicates ignoring case ("Action", " action " -> "Action"),
        // so the list we save is exactly the list we return.
        var genres = request.Genres
            .Select(g => g.Trim())
            .Where(g => g.Length > 0)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        if (genres.Count == 0)
            throw new ArgumentException("Pick at least one genre.");
        if (genres.Any(g => g.Length > 50)) // genres.name is VARCHAR(50)
            throw new ArgumentException("Genre names must be 50 characters or fewer.");

        var movie = new Movie
        {
            Title = request.Title.Trim(),
            Description = request.Description.Trim(),
            DurationMinutes = request.DurationMinutes,
            ReleaseDate = request.ReleaseDate!.Value, // [Required] guarantees a value here
            PosterUrl = request.PosterUrl.Trim(),
            // Treat "" like "not provided" so the column stays NULL.
            BackdropUrl = string.IsNullOrWhiteSpace(request.BackdropUrl) ? null : request.BackdropUrl.Trim(),
            TrailerUrl = string.IsNullOrWhiteSpace(request.TrailerUrl) ? null : request.TrailerUrl.Trim(),
            Rating = request.Rating.Trim()
        };

        var created = await _movieRepository.CreateAsync(movie, genres);
        return MapToDto(created);
    }

    private static MovieResponseDto MapToDto(Movie m)
    {
        return new MovieResponseDto
        {
            Id = m.Id,
            Title = m.Title,
            Description = m.Description,
            DurationMinutes = m.DurationMinutes,
            ReleaseDate = m.ReleaseDate,
            PosterUrl = m.PosterUrl,
            BackdropUrl = m.BackdropUrl,
            TrailerUrl = m.TrailerUrl,
            Rating = m.Rating,
            Genres = m.Genres,
            CreatedAt = m.CreatedAt
        };
    }
}