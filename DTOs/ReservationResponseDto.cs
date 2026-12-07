namespace MovieReservation.DTOs;

/// <summary>Describes a customer's reservation and its booked seats.</summary>
public sealed record ReservationResponseDto(
    Guid Id,
    Guid ShowtimeId,
    string MovieTitle,
    string CinemaName,
    string AuditoriumName,
    DateTimeOffset ShowtimeStartTime,
    string Status,
    decimal TotalPrice,
    DateTimeOffset CreatedAt,
    DateTimeOffset? CancelledAt,
    IReadOnlyList<ReservedSeatResponseDto> Seats);
