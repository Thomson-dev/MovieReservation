namespace MovieReservation.DTOs;

/// <summary>Confirms that a reservation was cancelled.</summary>
public sealed record ReservationCancellationResponseDto(
    Guid Id,
    string Status,
    DateTimeOffset CancelledAt);
