namespace MovieReservation.Services;

public sealed class ShowtimeAlreadyStartedException()
    : Exception("Reservations are only available before a showtime starts.")
{
}
