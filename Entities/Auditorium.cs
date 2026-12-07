namespace MovieReservation.Entities;
public class Auditorium
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid CinemaId { get; set; }
    public string Name { get; set; } = string.Empty;
    public int TotalSeats { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Calculated from the seats table, not stored in the auditoriums table.
    public int VipSeats { get; set; }
}