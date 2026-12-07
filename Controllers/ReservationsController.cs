using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MovieReservation.DTOs;
using MovieReservation.Services;

namespace MovieReservation.Controllers;

[ApiController]
[Route("api/reservations")]
public sealed class ReservationsController(IReservationService reservationService) : ControllerBase
{
    [HttpGet("showtimes/{showtimeId:guid}/availability")]
    [ProducesResponseType(typeof(ReservationAvailabilityResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetAvailability(
        Guid showtimeId,
        CancellationToken cancellationToken)
    {
        var availability = await reservationService.GetAvailabilityAsync(showtimeId, cancellationToken);
        return availability is null ? NotFound(new { message = "The selected showtime was not found." }) : Ok(availability);
    }

    [Authorize(Roles = "User")]
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<ReservationResponseDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetMine(CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
        {
            return Unauthorized();
        }

        return Ok(await reservationService.GetByUserIdAsync(userId, cancellationToken));
    }

    [Authorize(Roles = "User")]
    [HttpPost]
    [ProducesResponseType(typeof(ReservationResponseDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Create(
        CreateReservationRequestDto request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
        {
            return Unauthorized();
        }

        try
        {
            var reservation = await reservationService.CreateAsync(userId, request, cancellationToken);
            return CreatedAtAction(nameof(GetMine), reservation);
        }
        catch (KeyNotFoundException exception)
        {
            return NotFound(new { message = exception.Message });
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new { message = exception.Message });
        }
        catch (SeatAlreadyReservedException exception)
        {
            return Conflict(new { message = exception.Message });
        }
        catch (ShowtimeAlreadyStartedException exception)
        {
            return Conflict(new { message = exception.Message });
        }
    }

    [Authorize(Roles = "User,Admin")]
    [HttpPost("{reservationId:guid}/cancel")]
    [ProducesResponseType(typeof(ReservationCancellationResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Cancel(
        Guid reservationId,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
        {
            return Unauthorized();
        }

        try
        {
            var cancellation = await reservationService.CancelAsync(
                reservationId,
                userId,
                User.IsInRole("Admin"),
                cancellationToken);
            return Ok(cancellation);
        }
        catch (KeyNotFoundException exception)
        {
            return NotFound(new { message = exception.Message });
        }
        catch (ReservationAccessDeniedException)
        {
            return Forbid();
        }
        catch (ReservationCancellationException exception)
        {
            return Conflict(new { message = exception.Message });
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new { message = exception.Message });
        }
    }

    private bool TryGetUserId(out Guid userId) =>
        Guid.TryParse(User.FindFirstValue(JwtRegisteredClaimNames.Sub), out userId);
}
