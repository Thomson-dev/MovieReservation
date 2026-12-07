using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MovieReservation.DTOs;
using MovieReservation.Services;

namespace MovieReservation.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CinemasController : ControllerBase
{
    private readonly ICinemaService _cinemaService;

    public CinemasController(ICinemaService cinemaService)
    {
        _cinemaService = cinemaService;
    }

    // 1. GET: /api/cinemas (Public)
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var cinemas = await _cinemaService.GetAllCinemasAsync();
        return Ok(cinemas); // 200 OK
    }

    // 2. GET: /api/cinemas/{id} (Public)
    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(Guid id)
    {
        var cinema = await _cinemaService.GetCinemaByIdAsync(id);
        if (cinema is null)
        {
            return NotFound(new { message = $"Cinema with ID '{id}' was not found." }); // 404 Not Found
        }

        return Ok(cinema); // 200 OK
    }

    // 3. POST: /api/cinemas (Admin Only 🔒)
    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<IActionResult> Create(CreateCinemaRequestDto request)
    {
        var created = await _cinemaService.CreateCinemaAsync(request);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created); // 201 Created
    }

    // GET: /api/cinemas/{id}/auditoriums (Public: list a venue's screens)
    [HttpGet("{id:guid}/auditoriums")]
    public async Task<IActionResult> GetAuditoriums(Guid id)
    {
        var auditoriums = await _cinemaService.GetAuditoriumsForCinemaAsync(id);
        if (auditoriums is null)
        {
            return NotFound(new { message = $"Cinema with ID '{id}' was not found." }); // 404 Not Found
        }

        return Ok(auditoriums); // 200 OK
    }

    // 4. POST: /api/cinemas/{id}/auditoriums (Admin Only 🔒: Auto-generates seats)
    [Authorize(Roles = "Admin")]
    [HttpPost("{id:guid}/auditoriums")]
    [ProducesResponseType(typeof(AuditoriumResponseDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> CreateAuditorium(Guid id, CreateAuditoriumRequestDto request)
    {
        try
        {
            var auditorium = await _cinemaService.CreateAuditoriumAsync(id, request);
            return StatusCode(201, auditorium); // 201 Created
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message }); // 404 Not Found
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message }); // 400 Bad Request
        }
        catch (AuditoriumAlreadyExistsException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    // 5. GET: /api/cinemas/auditoriums/{auditoriumId}/seats (Public: view seat layout)
    [HttpGet("auditoriums/{auditoriumId:guid}/seats")]
    public async Task<IActionResult> GetSeats(Guid auditoriumId)
    {
        var seats = await _cinemaService.GetSeatsForAuditoriumAsync(auditoriumId);
        return Ok(seats); // 200 OK
    }
}