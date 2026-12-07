namespace MovieReservation.DTOs;
public class CreateCinemaRequestDto
{
    public required string Name { get; set; }
    public required string City { get; set; }
    public required string Address { get; set; }
}