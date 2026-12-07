using MovieReservation.Entities;
namespace MovieReservation.Services;

public interface ITokenService
{
    string GenerateToken(User user);
}