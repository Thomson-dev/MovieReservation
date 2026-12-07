namespace MovieReservation.Entities;

public sealed class ReservedSeat
{
    public Guid Id { get; set; }
    public Guid ReservationId { get; set; }
    public Guid ShowtimeId { get; set; }
    public Guid SeatId { get; set; }
    public string Status { get; set; } = string.Empty;
    public string RowLabel { get; set; } = string.Empty;
    public int SeatNumber { get; set; }
    public string SeatType { get; set; } = string.Empty;
    public decimal Price { get; set; }
}
