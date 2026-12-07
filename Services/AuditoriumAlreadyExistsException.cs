namespace MovieReservation.Services;

public sealed class AuditoriumAlreadyExistsException()
    : Exception("An auditorium with this name already exists in this cinema.")
{
}
