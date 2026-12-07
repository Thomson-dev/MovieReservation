namespace MovieReservation.Services;

public sealed class ReservationAccessDeniedException()
    : Exception("You cannot cancel a reservation owned by another customer.")
{
}
