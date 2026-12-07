using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MovieReservation.DTOs;
using MovieReservation.Services;

namespace MovieReservation.Controllers;

[ApiController]
[Route("api/[controller]")]
public class MoviesController : ControllerBase
{
    private readonly IMovieService _movieService;
    private readonly IShowtimeService _showtimeService;

    public MoviesController(IMovieService movieService, IShowtimeService showtimeService)
    {
        _movieService = movieService;
        _showtimeService = showtimeService;
    }

    // GET: /api/movies?genre=Action&search=incep (Public)
    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] string? genre, [FromQuery] string? search)
    {
        var movies = await _movieService.GetAllMoviesAsync(genre, search);
        return Ok(movies); // 200 OK
    }

    // GET: /api/movies/{id} (Public)
    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(Guid id)
    {
        var movie = await _movieService.GetMovieByIdAsync(id);
        if (movie is null)
        {
            return NotFound(new { message = $"Movie with ID '{id}' was not found." }); // 404 Not Found
        }

        return Ok(movie); // 200 OK
    }

    // GET: /api/movies/{id}/showtimes (Public)
    // Upcoming screenings of this movie at every cinema, next 7 days, earliest first.
    // A movie with nothing scheduled gets 200 and [] — only an unknown movie is a 404.
    [HttpGet("{id:guid}/showtimes")]
    public async Task<IActionResult> GetShowtimes(Guid id)
    {
        try
        {
            var showtimes = await _showtimeService.GetUpcomingByMovieAsync(id);
            return Ok(showtimes); // 200 OK
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message }); // 404 Not Found
        }
    }

    // POST: /api/movies (Admin Only 🔒)
    // Invalid bodies never reach this method: [ApiController] checks the DTO's
    // validation attributes first and returns 400 with per-field errors.
    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<IActionResult> Create(CreateMovieRequestDto request)
    {
        try
        {
            var created = await _movieService.CreateMovieAsync(request);
            return CreatedAtAction(nameof(GetById), new { id = created.Id }, created); // 201 Created
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message }); // 400 Bad Request (business rule failed)
        }
    }
}
