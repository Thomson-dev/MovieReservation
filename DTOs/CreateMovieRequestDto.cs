using System.ComponentModel.DataAnnotations;

namespace MovieReservation.DTOs;

// Limits mirror scripts/003_create_movies_and_showtimes.sql, so bad input gets a 400
// here instead of a 500 from a PostgreSQL constraint. The database stays the final guard.
public class CreateMovieRequestDto
{
    [Required, MaxLength(200)]
    public required string Title { get; set; }

    [Required, MaxLength(2000)]
    public required string Description { get; set; }

    // Missing or 0 fails here; the DB CHECK (duration_minutes > 0) is the backup.
    [Range(1, 600)]
    public int DurationMinutes { get; set; }

    // Nullable + [Required] so a missing date is rejected instead of silently
    // becoming DateOnly's default, 0001-01-01.
    [Required]
    public DateOnly? ReleaseDate { get; set; }

    [Required, Url]
    public required string PosterUrl { get; set; }

    [Url]
    public string? BackdropUrl { get; set; }

    [Url]
    public string? TrailerUrl { get; set; }

    [Required, AllowedValues("G", "PG", "PG-13", "R", "NC-17")]
    public string Rating { get; set; } = "PG-13";

    [MinLength(1, ErrorMessage = "Pick at least one genre.")]
    public List<string> Genres { get; set; } = new();
}
