namespace MovieReservation.DTOs;
public class AuditoriumResponseDto
{
    public Guid Id { get; set; }
    public Guid CinemaId { get; set; }
    public string Name { get; set; } = string.Empty;
    public int TotalSeats { get; set; }
    public int VipSeats { get; set; }
    public DateTime CreatedAt { get; set; }
}