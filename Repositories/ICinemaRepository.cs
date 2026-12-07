using MovieReservation.Entities;

namespace MovieReservation.Repositories;



public interface ICinemaRepository
{
Task<IEnumerable<Cinema>> GetAllAsync();
    Task<Cinema?> GetByIdAsync(Guid id);
    Task<Cinema> CreateAsync(Cinema cinema);
    Task<Auditorium?> GetAuditoriumByIdAsync(Guid auditoriumId);

      Task<Auditorium> CreateAuditoriumWithSeatsAsync(
        Auditorium auditorium, 
        int totalRows, 
        int seatsPerRow, 
        int vipRows);
        
    Task<IEnumerable<Auditorium>> GetAuditoriumsByCinemaIdAsync(Guid cinemaId);
    Task<IEnumerable<Seat>> GetSeatsByAuditoriumIdAsync(Guid auditoriumId);
}