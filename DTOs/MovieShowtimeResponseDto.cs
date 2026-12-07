namespace MovieReservation.DTOs;

// One screening of a movie, with where it plays.
// Returned by GET /api/movies/{id}/showtimes for the movie detail page.
// Different from ShowtimeResponseDto: the movie is already known (it's in the URL),
// so this carries the cinema instead of the movie title/poster.
public class MovieShowtimeResponseDto
{
    public Guid Id { get; set; }
    public Guid CinemaId { get; set; }
    public string CinemaName { get; set; } = string.Empty;
    public Guid AuditoriumId { get; set; }
    public string AuditoriumName { get; set; } = string.Empty;
    public DateTime StartTime { get; set; }
    public DateTime EndTime { get; set; }
    public decimal BasePrice { get; set; }
}
