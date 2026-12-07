using System.ComponentModel.DataAnnotations;

namespace MovieReservation.DTOs;

/// <summary>Contains the showtime and seats requested for a reservation.</summary>
public sealed record CreateReservationRequestDto
{
    [Required]
    public required Guid ShowtimeId { get; init; }

    [Required, MinLength(1), MaxLength(10)]
    public required List<Guid> SeatIds { get; init; }
}
