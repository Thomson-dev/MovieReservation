using MovieReservation.DTOs;
using MovieReservation.Repositories;

namespace MovieReservation.Services;

public sealed class ReservationService(IReservationRepository reservationRepository) : IReservationService
{
    public async Task<ReservationResponseDto> CreateAsync(
        Guid userId,
        CreateReservationRequestDto request,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("A valid customer ID is required.");
        }

        if (request.ShowtimeId == Guid.Empty)
        {
            throw new ArgumentException("A valid showtime ID is required.");
        }

        if (request.SeatIds is null || request.SeatIds.Count is < 1 or > 10)
        {
            throw new ArgumentException("Select between 1 and 10 seats.");
        }

        if (request.SeatIds.Any(id => id == Guid.Empty))
        {
            throw new ArgumentException("Every selected seat must have a valid ID.");
        }

        if (request.SeatIds.Distinct().Count() != request.SeatIds.Count)
        {
            throw new ArgumentException("A seat cannot be selected more than once.");
        }

        var reservation = await reservationRepository.CreateAsync(userId, request, cancellationToken);
        return ToResponse(reservation);
    }

    public async Task<IReadOnlyList<ReservationResponseDto>> GetByUserIdAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        var reservations = await reservationRepository.GetByUserIdAsync(userId, cancellationToken);
        return reservations.Select(ToResponse).ToArray();
    }

    public Task<ReservationAvailabilityResponseDto?> GetAvailabilityAsync(
        Guid showtimeId,
        CancellationToken cancellationToken) =>
        reservationRepository.GetAvailabilityAsync(showtimeId, cancellationToken);

    public Task<ReservationCancellationResponseDto> CancelAsync(
        Guid reservationId,
        Guid userId,
        bool isAdmin,
        CancellationToken cancellationToken)
    {
        if (reservationId == Guid.Empty || userId == Guid.Empty)
        {
            throw new ArgumentException("Valid reservation and customer IDs are required.");
        }

        return reservationRepository.CancelAsync(reservationId, userId, isAdmin, cancellationToken);
    }

    private static ReservationResponseDto ToResponse(Entities.Reservation reservation) =>
        new(
            reservation.Id,
            reservation.ShowtimeId,
            reservation.MovieTitle,
            reservation.CinemaName,
            reservation.AuditoriumName,
            reservation.ShowtimeStartTime,
            reservation.Status,
            reservation.TotalPrice,
            reservation.CreatedAt,
            reservation.CancelledAt,
            reservation.Seats
                .Select(seat => new ReservedSeatResponseDto(
                    seat.SeatId,
                    seat.RowLabel,
                    seat.SeatNumber,
                    seat.SeatType,
                    seat.Price))
                .ToArray());
}
