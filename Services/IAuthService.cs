using Microsoft.AspNetCore.Identity.Data;
using MovieReservation.DTOs;

public  interface IAuthService
{
    Task<UserResponseDto> RegisterAsync(RegisterRequestDto request);
    Task<UserResponseDto?> ValidateUserCredentialsAsync(LoginRequestDto request);
    Task<AuthResponseDto?> LoginAsync(LoginRequestDto request);
}