namespace MovieReservation.Services;

public sealed class SeatAlreadyReservedException : Exception
{
    public SeatAlreadyReservedException()
        : base("One or more selected seats have already been reserved.")
    {
    }
}
