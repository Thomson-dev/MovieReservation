using MovieReservation.DTOs;
using MovieReservation.Entities;

namespace MovieReservation.Repositories;

public interface IReservationRepository
{
    Task<Reservation> CreateAsync(
        Guid userId,
        CreateReservationRequestDto request,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<Reservation>> GetByUserIdAsync(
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
