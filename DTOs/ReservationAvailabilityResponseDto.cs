namespace MovieReservation.DTOs;

/// <summary>Shows the current confirmed seats and details for a showtime.</summary>
public sealed record ReservationAvailabilityResponseDto(
    Guid ShowtimeId,
    Guid AuditoriumId,
    string MovieTitle,
    string CinemaName,
    string AuditoriumName,
    DateTimeOffset StartTime,
    decimal BasePrice,
    // Keyed by seat type ("Standard", "VIP", "Accessible"); computed by SeatPricing.
    IReadOnlyDictionary<string, decimal> SeatTypePrices,
    IReadOnlyList<Guid> ConfirmedSeatIds);
