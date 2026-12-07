namespace MovieReservation.Entities;

public class Seat
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid AuditoriumId { get; set; }
    public string RowLabel { get; set; } = string.Empty;
    public int SeatNumber { get; set; }
    public string SeatType { get; set; } = "Standard";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}