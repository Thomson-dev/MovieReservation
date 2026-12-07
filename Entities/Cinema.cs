namespace MovieReservation.Entities;
public class Cinema
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Calculated by queries from the auditoriums table, not stored in the cinemas table.
    public int AuditoriumCount { get; set; }
    public int TotalSeats { get; set; }
}