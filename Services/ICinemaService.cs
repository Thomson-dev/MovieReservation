using MovieReservation.DTOs;
namespace MovieReservation.Services;
public interface ICinemaService
{
    Task<IEnumerable<CinemaResponseDto>> GetAllCinemasAsync();
    Task<CinemaResponseDto?> GetCinemaByIdAsync(Guid id);
    Task<CinemaResponseDto> CreateCinemaAsync(CreateCinemaRequestDto request);
    
    Task<AuditoriumResponseDto> CreateAuditoriumAsync(
        Guid cinemaId, 
        CreateAuditoriumRequestDto request);
    // Returns null when the cinema does not exist, so the controller can answer 404.
    Task<IEnumerable<AuditoriumResponseDto>?> GetAuditoriumsForCinemaAsync(Guid cinemaId);
    Task<IEnumerable<SeatResponseDto>> GetSeatsForAuditoriumAsync(Guid auditoriumId);
}