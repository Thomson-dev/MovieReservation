using MovieReservation.Entities;
namespace MovieReservation.Repositories;
public interface IUserRepository
{
   Task<bool> EmailExistsAsync(string email);
   Task<User?> GetByEmailAsync(string email);
   Task<User?> CreateAsync(User user);
   

}