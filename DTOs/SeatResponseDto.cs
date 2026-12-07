namespace MovieReservation.DTOs;
public class SeatResponseDto
{
    public Guid Id { get; set; }
    public string RowLabel { get; set; } = string.Empty;
    public int SeatNumber { get; set; }
    public string SeatType { get; set; } = "Standard";
}