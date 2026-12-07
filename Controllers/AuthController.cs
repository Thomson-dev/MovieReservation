using Microsoft.AspNetCore.Mvc;
using MovieReservation.DTOs;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase

{
    private readonly IAuthService _authService;
    public AuthController(IAuthService authService)
    {
        _authService = authService;
    }

    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterRequestDto request)
    {
        try
        {
            var user = await _authService.RegisterAsync(request);
            return Created(string.Empty, user); // 201 Created
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { message = ex.Message }); // 409 Conflict
        }

    }


    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginRequestDto request)
    {
        var response = await _authService.LoginAsync(request);

        if (response is null)
        {
            // 401 Unauthorized for invalid email or password
            return Unauthorized(new { message = "Invalid email or password." });
        }

        return Ok(response); // 200 OK with JWT Token and User profile
    }
}