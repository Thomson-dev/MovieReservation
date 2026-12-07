namespace MovieReservation.DTOs;
public class CinemaResponseDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public int AuditoriumCount { get; set; }
    public int TotalSeats { get; set; }
}