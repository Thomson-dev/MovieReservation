using MyFirstApi.Entities;
namespace MyFirstApi.Services;

public interface ITokenService
{
    string GenerateToken(User user);
}