using MovieReservation.DTOs;

namespace MovieReservation.Services;

public interface IReservationService
{
    Task<ReservationResponseDto> CreateAsync(
        Guid userId,
        CreateReservationRequestDto request,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<ReservationResponseDto>> GetByUserIdAsync(
        Guid userId,
        CancellationToken cancellationToken);

    Task<ReservationAvailabilityResponseDto?> GetAvailabilityAsync(
        Guid showtimeId,
        CancellationToken cancellationToken);

    Task<ReservationCancellationResponseDto> CancelAsync(
        Guid reservationId,
        Guid userId,
        bool isAdmin,
        CancellationToken cancellationToken);
}
