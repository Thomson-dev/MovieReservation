namespace MovieReservation.DTOs;

public class MovieResponseDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public int DurationMinutes { get; set; }
    public DateOnly ReleaseDate { get; set; }
    public string PosterUrl { get; set; } = string.Empty;
    public string? BackdropUrl { get; set; }
    public string? TrailerUrl { get; set; }
    public string Rating { get; set; } = "PG-13";
    public List<string> Genres { get; set; } = new();
    public DateTime CreatedAt { get; set; }
}