using MovieReservation.DTOs;
using MovieReservation.Entities;
using MovieReservation.Repositories;

namespace MovieReservation.Services;

public class CinemaService : ICinemaService
{
    private readonly ICinemaRepository _cinemaRepository;

    public CinemaService(ICinemaRepository cinemaRepository)
    {
        _cinemaRepository = cinemaRepository;
    }

    public async Task<IEnumerable<CinemaResponseDto>> GetAllCinemasAsync()
    {
        var cinemas = await _cinemaRepository.GetAllAsync();
        return cinemas.Select(MapToCinemaDto);
    }

    public async Task<CinemaResponseDto?> GetCinemaByIdAsync(Guid id)
    {
        var cinema = await _cinemaRepository.GetByIdAsync(id);
        return cinema is null ? null : MapToCinemaDto(cinema);
    }

    public async Task<CinemaResponseDto> CreateCinemaAsync(CreateCinemaRequestDto request)
    {
        var cinema = new Cinema
        {
            Name = request.Name.Trim(),
            City = request.City.Trim(),
            Address = request.Address.Trim()
        };

        var created = await _cinemaRepository.CreateAsync(cinema);
        return MapToCinemaDto(created);
    }

    public async Task<AuditoriumResponseDto> CreateAuditoriumAsync(
        Guid cinemaId, 
        CreateAuditoriumRequestDto request)
    {
        // 1. Business Rule: Cinema must exist
        var cinema = await _cinemaRepository.GetByIdAsync(cinemaId);
        if (cinema is null)
        {
            throw new KeyNotFoundException($"Cinema with ID '{cinemaId}' was not found.");
        }

        // 2. Business Rule: Seating dimension validation
        if (request.TotalRows <= 0 || request.TotalRows > 26)
        {
            throw new ArgumentException("Total rows must be between 1 and 26 (A-Z).");
        }

        if (request.SeatsPerRow <= 0 || request.SeatsPerRow > 50)
        {
            throw new ArgumentException("Seats per row must be between 1 and 50.");
        }

        if (request.VipRows < 0 || request.VipRows > request.TotalRows)
        {
            throw new ArgumentException("VIP rows cannot exceed total rows.");
        }

        // 3. Create Auditorium and generate seats via Repository
        var auditorium = new Auditorium
        {
            CinemaId = cinemaId,
            Name = request.Name.Trim()
        };

        var created = await _cinemaRepository.CreateAuditoriumWithSeatsAsync(
            auditorium, 
            request.TotalRows, 
            request.SeatsPerRow, 
            request.VipRows);

        return MapToAuditoriumDto(created);
    }

    public async Task<IEnumerable<AuditoriumResponseDto>?> GetAuditoriumsForCinemaAsync(Guid cinemaId)
    {
        // An empty list would mean "this cinema has no screens". A cinema that doesn't exist
        // is a different answer, so check first and let the controller return 404.
        var cinema = await _cinemaRepository.GetByIdAsync(cinemaId);
        if (cinema is null)
        {
            return null;
        }

        var auditoriums = await _cinemaRepository.GetAuditoriumsByCinemaIdAsync(cinemaId);
        return auditoriums.Select(MapToAuditoriumDto);
    }

    public async Task<IEnumerable<SeatResponseDto>> GetSeatsForAuditoriumAsync(Guid auditoriumId)
    {
        var seats = await _cinemaRepository.GetSeatsByAuditoriumIdAsync(auditoriumId);
        return seats.Select(s => new SeatResponseDto
        {
            Id = s.Id,
            RowLabel = s.RowLabel,
            SeatNumber = s.SeatNumber,
            SeatType = s.SeatType
        });
    }

    private static CinemaResponseDto MapToCinemaDto(Cinema cinema)
    {
        return new CinemaResponseDto
        {
            Id = cinema.Id,
            Name = cinema.Name,
            City = cinema.City,
            Address = cinema.Address,
            CreatedAt = cinema.CreatedAt,
            AuditoriumCount = cinema.AuditoriumCount,
            TotalSeats = cinema.TotalSeats
        };
    }

    private static AuditoriumResponseDto MapToAuditoriumDto(Auditorium auditorium)
    {
        return new AuditoriumResponseDto
        {
            Id = auditorium.Id,
            CinemaId = auditorium.CinemaId,
            Name = auditorium.Name,
            TotalSeats = auditorium.TotalSeats,
            VipSeats = auditorium.VipSeats,
            CreatedAt = auditorium.CreatedAt
        };
    }
}