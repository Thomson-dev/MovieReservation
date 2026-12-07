namespace MovieReservation.DTOs;

/// <summary>Describes a seat saved on a reservation.</summary>
public sealed record ReservedSeatResponseDto(
    Guid SeatId,
    string RowLabel,
    int SeatNumber,
    string SeatType,
    decimal Price);
